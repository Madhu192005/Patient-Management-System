import os
import tempfile

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from main import Base, app, get_db


@pytest.fixture()
def client():
    with tempfile.NamedTemporaryFile(suffix=".db", delete=False) as tmp:
        test_db_path = tmp.name

    test_engine = create_engine(
        f"sqlite:///{test_db_path}", connect_args={"check_same_thread": False}
    )
    TestingSessionLocal = sessionmaker(
        autocommit=False, autoflush=False, bind=test_engine
    )
    Base.metadata.create_all(bind=test_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
    test_engine.dispose()
    if os.path.exists(test_db_path):
        os.remove(test_db_path)


VALID_PATIENT = {
    "name": "Arun Kumar",
    "age": 25,
    "gender": "Male",
    "ward": "General",
    "department": "Cardiology",
    "doctor": "Dr. Rajesh",
    "admission_date": "2026-12-15",
    "status": "Admitted",
}


def test_root_and_empty_stats(client):
    res = client.get("/")
    assert res.status_code == 200
    assert "running" in res.json()["message"].lower()

    stats = client.get("/patients/stats")
    assert stats.status_code == 200
    assert stats.json() == {"total": 0, "admitted": 0, "discharged": 0, "icu": 0}


def test_create_and_list_patients(client):
    res = client.post("/patients", json=VALID_PATIENT)
    assert res.status_code == 201
    data = res.json()
    assert data["id"] == 1
    assert data["name"] == "Arun Kumar"

    res2 = client.post(
        "/patients",
        json={
            **VALID_PATIENT,
            "name": "Madhu Sudhanan Nair",
            "age": 0,
            "ward": "ICU",
            "department": "Orthopedics",
            "doctor": "Dr. Priya",
        },
    )
    assert res2.status_code == 201

    res3 = client.post(
        "/patients",
        json={
            **VALID_PATIENT,
            "name": "Priya",
            "age": 120,
            "gender": "Female",
            "ward": "Private",
            "department": "Pediatrics",
            "doctor": "Dr. Kumar",
        },
    )
    assert res3.status_code == 201

    listed = client.get("/patients")
    assert listed.status_code == 200
    assert len(listed.json()) == 3


@pytest.mark.parametrize(
    "bad_override",
    [
        {"name": ""},
        {"name": "   "},
        {"name": "Arun123"},
        {"name": "Arun@Kumar"},
        {"age": -5},
        {"age": 150},
        {"age": 25.5},
        {"age": "abc"},
        {"gender": "Unknown"},
        {"ward": "Emergency"},
        {"department": "Neurology"},
        {"doctor": "Dr. Fake"},
        {"admission_date": "2027-01-01"},
        {"admission_date": "2026-13-45"},
    ],
)
def test_validation_rejects_invalid_payloads(client, bad_override):
    res = client.post("/patients", json={**VALID_PATIENT, **bad_override})
    assert res.status_code == 422


def test_search_and_filters(client):
    client.post("/patients", json=VALID_PATIENT)
    client.post(
        "/patients",
        json={
            **VALID_PATIENT,
            "name": "Priya",
            "gender": "Female",
            "ward": "ICU",
            "department": "Pediatrics",
            "doctor": "Dr. Priya",
        },
    )

    assert len(client.get("/patients?search=arun").json()) == 1
    assert len(client.get("/patients?search=Nonexistent").json()) == 0
    assert len(client.get("/patients?ward=ICU").json()) == 1
    assert len(client.get("/patients?department=Cardiology").json()) == 1
    assert len(client.get("/patients?doctor=Dr. Priya").json()) == 1
    assert (
        len(
            client.get(
                "/patients?search=arun&ward=General&department=Cardiology&doctor=Dr. Rajesh"
            ).json()
        )
        == 1
    )


def test_update_discharge_delete_and_stats(client):
    p1 = client.post("/patients", json={**VALID_PATIENT, "ward": "ICU"}).json()
    p2 = client.post(
        "/patients",
        json={
            **VALID_PATIENT,
            "name": "Priya",
            "gender": "Female",
            "ward": "General",
        },
    ).json()

    # Update
    up = client.put(f"/patients/{p1['id']}", json={**VALID_PATIENT, "ward": "ICU", "age": 26})
    assert up.status_code == 200
    assert up.json()["age"] == 26

    # Discharge (and idempotency)
    dis = client.patch(f"/patients/{p2['id']}/discharge")
    assert dis.status_code == 200
    assert dis.json()["status"] == "Discharged"
    dis2 = client.patch(f"/patients/{p2['id']}/discharge")
    assert dis2.status_code == 200

    # Stats
    stats = client.get("/patients/stats").json()
    assert stats == {"total": 2, "admitted": 1, "discharged": 1, "icu": 1}

    # Delete
    assert client.delete(f"/patients/{p2['id']}").status_code == 204
    assert client.get(f"/patients/{p2['id']}").status_code == 404


def test_invalid_and_missing_ids(client):
    assert client.get("/patients/9999").status_code == 404
    assert client.get("/patients/abc").status_code == 422
    assert client.put("/patients/9999", json=VALID_PATIENT).status_code == 404
    assert client.patch("/patients/9999/discharge").status_code == 404
    assert client.delete("/patients/9999").status_code == 404
