from datetime import date
from enum import Enum
import os
import re
from typing import List, Optional

from fastapi import Depends, FastAPI, HTTPException, Query, Response, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import Column, Date, Enum as SAEnum, Integer, String, create_engine
from sqlalchemy.orm import Session, declarative_base, sessionmaker

# 1. Database configuration
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./database.db")
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+psycopg2://", 1)
elif DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg2://", 1)

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(DATABASE_URL, connect_args=connect_args, pool_pre_ping=True)
SessionLocal = sessionmaker(
    autocommit=False, autoflush=False, bind=engine
)
Base = declarative_base()


# 2. Allowed patient options
class Gender(str, Enum):
    Male = "Male"
    Female = "Female"
    Other = "Other"


class PatientStatus(str, Enum):
    Admitted = "Admitted"
    Discharged = "Discharged"


class Ward(str, Enum):
    General = "General"
    ICU = "ICU"
    Private = "Private"


class Department(str, Enum):
    GeneralMedicine = "General Medicine"
    Cardiology = "Cardiology"
    Orthopedics = "Orthopedics"
    Pediatrics = "Pediatrics"


class Doctor(str, Enum):
    DrRajesh = "Dr. Rajesh"
    DrPriya = "Dr. Priya"
    DrKumar = "Dr. Kumar"
    DrAnitha = "Dr. Anitha"


# 3. SQLAlchemy Patient model
class Patient(Base):
    __tablename__ = "patients"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(100), nullable=False)
    age = Column(Integer, nullable=False)
    gender = Column(SAEnum(Gender), nullable=False)
    ward = Column(String(50), nullable=False)
    department = Column(String(100), nullable=False)
    doctor = Column(String(100), nullable=False)
    admission_date = Column(Date, nullable=False)
    status = Column(SAEnum(PatientStatus), nullable=False, default=PatientStatus.Admitted)


Base.metadata.create_all(bind=engine)


# 4. Pydantic schemas with validation
class PatientBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    age: int = Field(..., ge=0, le=120)
    gender: Gender
    ward: Ward
    department: Department
    doctor: Doctor
    admission_date: date
    status: PatientStatus = PatientStatus.Admitted

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not re.fullmatch(r"[A-Za-z]+(?: [A-Za-z]+)*", cleaned):
            raise ValueError("Name must contain only letters and spaces")
        return cleaned

    @field_validator("admission_date")
    @classmethod
    def validate_admission_date(cls, v: date) -> date:
        if v > date.today():
            raise ValueError("Admission date cannot be in the future")
        return v


class PatientCreate(PatientBase):
    pass


class PatientUpdate(PatientBase):
    pass


class PatientResponse(PatientBase):
    id: int

    model_config = ConfigDict(from_attributes=True)


# 5. FastAPI app & CORS
app = FastAPI(title="DScribe Patient Management API", version="1.0.0")

allowed_origins_env = os.getenv("ALLOWED_ORIGINS", "")
allowed_origins = [o.strip() for o in allowed_origins_env.split(",") if o.strip()] or [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_patient_or_404(patient_id: int, db: Session) -> Patient:
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient with ID {patient_id} not found",
        )
    return patient


# 6. API Endpoints
@app.get("/")
def root():
    return {"message": "DScribe Patient Management API is running"}


@app.post("/patients", response_model=PatientResponse, status_code=status.HTTP_201_CREATED)
def create_patient(patient: PatientCreate, db: Session = Depends(get_db)):
    db_patient = Patient(**patient.model_dump())
    db.add(db_patient)
    db.commit()
    db.refresh(db_patient)
    return db_patient


@app.get("/patients", response_model=List[PatientResponse])
def list_patients(
    search: Optional[str] = Query(default=None, description="Filter by patient name or doctor"),
    patient_status: Optional[PatientStatus] = Query(default=None, alias="status"),
    ward: Optional[str] = Query(default=None),
    department: Optional[str] = Query(default=None),
    doctor: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(Patient)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(Patient.name.ilike(term) | Patient.doctor.ilike(term))
    if patient_status:
        query = query.filter(Patient.status == patient_status)
    if ward:
        query = query.filter(Patient.ward.ilike(ward.strip()))
    if department:
        query = query.filter(Patient.department.ilike(department.strip()))
    if doctor:
        query = query.filter(Patient.doctor.ilike(doctor.strip()))
    return query.order_by(Patient.id.asc()).all()


@app.get("/patients/stats")
def get_patient_stats(db: Session = Depends(get_db)):
    all_patients = db.query(Patient).all()
    return {
        "total": len(all_patients),
        "admitted": sum(p.status == "Admitted" for p in all_patients),
        "discharged": sum(p.status == "Discharged" for p in all_patients),
        "icu": sum(
            p.ward == "ICU" and p.status == "Admitted"
            for p in all_patients
        ),
    }


@app.get("/patients/{patient_id}", response_model=PatientResponse)
def get_patient(patient_id: int, db: Session = Depends(get_db)):
    return get_patient_or_404(patient_id, db)


@app.put("/patients/{patient_id}", response_model=PatientResponse)
def update_patient(patient_id: int, updated: PatientUpdate, db: Session = Depends(get_db)):
    patient = get_patient_or_404(patient_id, db)
    for field, value in updated.model_dump().items():
        setattr(patient, field, value)
    db.commit()
    db.refresh(patient)
    return patient


@app.patch("/patients/{patient_id}/discharge", response_model=PatientResponse)
def discharge_patient(patient_id: int, db: Session = Depends(get_db)):
    patient = get_patient_or_404(patient_id, db)
    patient.status = PatientStatus.Discharged
    db.commit()
    db.refresh(patient)
    return patient


@app.delete("/patients/{patient_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_patient(patient_id: int, db: Session = Depends(get_db)):
    patient = get_patient_or_404(patient_id, db)
    db.delete(patient)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
