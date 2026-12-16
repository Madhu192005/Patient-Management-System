import { useEffect, useState } from "react";
import {
  Plus,
  Search,
  RotateCw,
  Pencil,
  Trash2,
  X,
  Check,
  AlertTriangle,
  ArrowRightFromLine,
} from "lucide-react";
import api from "./api";
import "./App.css";

const getToday = () => new Date().toLocaleDateString("en-CA");

const makeInitialForm = () => ({
  name: "",
  age: "",
  gender: "",
  ward: "",
  department: "",
  doctor: "",
  admission_date: getToday(),
  status: "Admitted",
});

const OPTIONS = {
  gender: ["Male", "Female", "Other"],
  ward: ["General", "ICU", "Private"],
  department: ["General Medicine", "Cardiology", "Orthopedics", "Pediatrics"],
  doctor: ["Dr. Rajesh", "Dr. Priya", "Dr. Kumar", "Dr. Anitha"],
};

function formatPatientId(id) {
  return `PT-${String(id).padStart(3, "0")}`;
}

function formatDate(isoDate) {
  if (!isoDate) return "—";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function App() {
  const [patients, setPatients] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    admitted: 0,
    discharged: 0,
    icu: 0,
  });

  const [search, setSearch] = useState("");
  const [ward, setWard] = useState("");
  const [department, setDepartment] = useState("");
  const [doctor, setDoctor] = useState("");
  const [statusTab, setStatusTab] = useState("all");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(makeInitialForm);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [toast, setToast] = useState("");

  async function loadStats() {
    try {
      const response = await api.get("/patients/stats");
      setStats(response.data);
    } catch (err) {
      console.error("Unable to load statistics", err);
    }
  }

  async function loadPatients() {
    setLoading(true);
    setError("");
    try {
      const params = {
        ...(search.trim() && { search: search.trim() }),
        ...(ward && { ward }),
        ...(department && { department }),
        ...(doctor && { doctor }),
        ...(statusTab === "Admitted" && { status: "Admitted" }),
        ...(statusTab === "Discharged" && { status: "Discharged" }),
        ...(statusTab === "ICU" && { ward: "ICU", status: "Admitted" }),
      };
      const response = await api.get("/patients", { params });
      setPatients(response.data);
      await loadStats();
    } catch (err) {
      setError(
        err.response?.data?.detail?.[0]?.msg ||
          err.response?.data?.detail ||
          "Could not reach the API server. Make sure the FastAPI backend is running."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(loadPatients, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, ward, department, doctor, statusTab]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  function openAddForm() {
    setEditingId(null);
    setForm(makeInitialForm());
    setFormError("");
    setShowForm(true);
  }

  function openEditForm(patient) {
    setEditingId(patient.id);
    setForm({
      name: patient.name,
      age: String(patient.age),
      gender: patient.gender,
      ward: patient.ward,
      department: patient.department,
      doctor: patient.doctor,
      admission_date: patient.admission_date,
      status: patient.status,
    });
    setFormError("");
    setShowForm(true);
  }

  function updateField(e) {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  }

  async function savePatient(e) {
    e.preventDefault();
    setFormError("");
    setToast("");

    const today = getToday();
    const cleanedName = form.name.trim();

    if (!/^[A-Za-z]+(?: [A-Za-z]+)*$/.test(cleanedName)) {
      setFormError("Name must contain letters and single spaces only.");
      return;
    }

    const ageNum = Number(form.age);
    if (
      form.age === "" ||
      Number.isNaN(ageNum) ||
      ageNum < 0 ||
      ageNum > 120 ||
      !Number.isInteger(ageNum)
    ) {
      setFormError("Age must be a whole number between 0 and 120.");
      return;
    }

    if (!form.admission_date || form.admission_date > today) {
      setFormError("Admission date cannot be in the future.");
      return;
    }

    const payload = {
      ...form,
      name: cleanedName,
      age: ageNum,
    };

    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/patients/${editingId}`, payload);
        setToast(`Updated record ${formatPatientId(editingId)}.`);
      } else {
        const res = await api.post("/patients", payload);
        setToast(`Admitted ${res.data.name} (${formatPatientId(res.data.id)}).`);
      }
      setShowForm(false);
      setForm(makeInitialForm());
      setEditingId(null);
      await loadPatients();
    } catch (err) {
      setFormError(
        err.response?.data?.detail?.[0]?.msg ||
          err.response?.data?.detail ||
          "Unable to save patient record."
      );
    } finally {
      setSaving(false);
    }
  }

  async function dischargePatient(patient) {
    if (!window.confirm(`Discharge ${patient.name} (${formatPatientId(patient.id)})?`)) {
      return;
    }
    try {
      await api.patch(`/patients/${patient.id}/discharge`);
      setToast(`${patient.name} marked as discharged.`);
      await loadPatients();
    } catch {
      setError("Failed to discharge patient.");
    }
  }

  async function deletePatient(patient) {
    if (
      !window.confirm(
        `Permanently remove ${patient.name} (${formatPatientId(patient.id)})?`
      )
    ) {
      return;
    }
    try {
      await api.delete(`/patients/${patient.id}`);
      setToast(`Removed ${patient.name}.`);
      await loadPatients();
    } catch {
      setError("Failed to delete patient.");
    }
  }

  function clearFilters() {
    setSearch("");
    setWard("");
    setDepartment("");
    setDoctor("");
    setStatusTab("all");
  }

  const hasFilters = Boolean(search.trim() || ward || department || doctor || statusTab !== "all");
  const todayStr = getToday();

  return (
    <div className="shell">
      <header className="navbar">
        <div className="navbar-inner">
          <div className="wordmark">
            <span className="wordmark-dot" aria-hidden="true" />
            <span className="wordmark-title">WardDesk</span>
            <span className="wordmark-sep">/</span>
            <span className="wordmark-sub">Patient Admissions</span>
          </div>
          <div className="navbar-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={loadPatients}
              title="Reload records"
            >
              <RotateCw size={15} />
              <span>Refresh</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={openAddForm}>
              <Plus size={16} />
              <span>New Admission</span>
            </button>
          </div>
        </div>
      </header>

      <main className="page">
        <div className="summary-strip" aria-label="Hospital occupancy summary">
          <button
            type="button"
            className={`summary-cell ${statusTab === "all" ? "is-selected" : ""}`}
            onClick={() => setStatusTab("all")}
          >
            <span className="summary-label">Total records</span>
            <span className="summary-value">{stats.total}</span>
          </button>
          <button
            type="button"
            className={`summary-cell ${statusTab === "Admitted" ? "is-selected" : ""}`}
            onClick={() => setStatusTab("Admitted")}
          >
            <span className="summary-label">Currently admitted</span>
            <span className="summary-value accent-teal">{stats.admitted}</span>
          </button>
          <button
            type="button"
            className={`summary-cell ${statusTab === "Discharged" ? "is-selected" : ""}`}
            onClick={() => setStatusTab("Discharged")}
          >
            <span className="summary-label">Discharged</span>
            <span className="summary-value">{stats.discharged}</span>
          </button>
          <button
            type="button"
            className={`summary-cell ${statusTab === "ICU" ? "is-selected" : ""}`}
            onClick={() => setStatusTab("ICU")}
          >
            <span className="summary-label">ICU occupied</span>
            <span className="summary-value accent-amber">{stats.icu}</span>
          </button>
        </div>

        {toast && (
          <div className="banner banner-ok" role="status">
            <Check size={15} />
            <span>{toast}</span>
            <button type="button" onClick={() => setToast("")} aria-label="Dismiss">
              <X size={14} />
            </button>
          </div>
        )}

        {error && (
          <div className="banner banner-err" role="alert">
            <AlertTriangle size={15} />
            <span>{error}</span>
            <button type="button" onClick={() => setError("")} aria-label="Dismiss">
              <X size={14} />
            </button>
          </div>
        )}

        <section className="panel">
          <div className="toolbar">
            <div className="search-field">
              <Search size={15} />
              <input
                type="search"
                placeholder="Search by patient or doctor..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="filter-row">
              <select
                aria-label="Filter by ward"
                value={ward}
                onChange={(e) => setWard(e.target.value)}
                disabled={statusTab === "ICU"}
              >
                <option value="">Ward: All</option>
                {OPTIONS.ward.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              >
                <option value="">Department: All</option>
                {OPTIONS.department.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by doctor"
                value={doctor}
                onChange={(e) => setDoctor(e.target.value)}
              >
                <option value="">Doctor: All</option>
                {OPTIONS.doctor.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>

              {hasFilters && (
                <button type="button" className="btn-link" onClick={clearFilters}>
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="table-scroll">
            <table className="registry-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Patient</th>
                  <th>Age / Sex</th>
                  <th>Ward</th>
                  <th>Department</th>
                  <th>Attending</th>
                  <th>Admitted</th>
                  <th>Status</th>
                  <th className="col-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="9" className="table-empty">
                      Loading records...
                    </td>
                  </tr>
                ) : patients.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="table-empty">
                      {hasFilters
                        ? "No patients match the active filters."
                        : "No admissions recorded yet. Click New Admission to add one."}
                    </td>
                  </tr>
                ) : (
                  patients.map((patient) => (
                    <tr key={patient.id}>
                      <td className="mono id-cell">{formatPatientId(patient.id)}</td>
                      <td className="name-cell">{patient.name}</td>
                      <td className="mono">
                        {patient.age} · {patient.gender.charAt(0)}
                      </td>
                      <td>
                        <span
                          className={`ward-tag ${patient.ward === "ICU" ? "ward-icu" : ""}`}
                        >
                          {patient.ward}
                        </span>
                      </td>
                      <td>{patient.department}</td>
                      <td>{patient.doctor}</td>
                      <td className="mono muted">{formatDate(patient.admission_date)}</td>
                      <td>
                        <span className={`state state-${patient.status.toLowerCase()}`}>
                          <span className="state-dot" />
                          {patient.status}
                        </span>
                      </td>
                      <td className="col-actions">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            title="Edit patient"
                            onClick={() => openEditForm(patient)}
                          >
                            <Pencil size={14} />
                          </button>
                          {patient.status === "Admitted" && (
                            <button
                              type="button"
                              className="icon-btn icon-discharge"
                              title="Discharge patient"
                              onClick={() => dischargePatient(patient)}
                            >
                              <ArrowRightFromLine size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="icon-btn icon-delete"
                            title="Delete record"
                            onClick={() => deletePatient(patient)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="panel-foot">
            <span>
              {patients.length} {patients.length === 1 ? "record" : "records"} shown
              {statusTab !== "all" ? ` · filter: ${statusTab}` : ""}
            </span>
          </div>
        </section>
      </main>

      {showForm && (
        <div className="backdrop" onClick={() => setShowForm(false)}>
          <div
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialog-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dialog-head">
              <div>
                <h2 id="dialog-title">
                  {editingId
                    ? `Edit ${formatPatientId(editingId)}`
                    : "New Patient Admission"}
                </h2>
                <p>All fields marked with * are required.</p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowForm(false)}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={savePatient} className="dialog-body">
              <div className="field-grid">
                <label className="field field-span">
                  Full Name *
                  <input
                    name="name"
                    value={form.name}
                    onChange={updateField}
                    placeholder="e.g. Arun Kumar"
                    required
                    pattern="[A-Za-z]+(?: [A-Za-z]+)*"
                    title="Letters and single spaces only"
                    autoFocus
                  />
                </label>

                <label className="field">
                  Age (0–120) *
                  <input
                    type="number"
                    name="age"
                    value={form.age}
                    onChange={updateField}
                    min="0"
                    max="120"
                    step="1"
                    placeholder="Years"
                    required
                  />
                </label>

                <label className="field">
                  Gender *
                  <select name="gender" value={form.gender} onChange={updateField} required>
                    <option value="">Select</option>
                    {OPTIONS.gender.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  Ward *
                  <select name="ward" value={form.ward} onChange={updateField} required>
                    <option value="">Select</option>
                    {OPTIONS.ward.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  Department *
                  <select
                    name="department"
                    value={form.department}
                    onChange={updateField}
                    required
                  >
                    <option value="">Select</option>
                    {OPTIONS.department.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  Attending Doctor *
                  <select name="doctor" value={form.doctor} onChange={updateField} required>
                    <option value="">Select</option>
                    {OPTIONS.doctor.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  Admission Date *
                  <input
                    type="date"
                    name="admission_date"
                    value={form.admission_date}
                    onChange={updateField}
                    max={todayStr}
                    required
                  />
                </label>

                <label className="field field-span">
                  Status *
                  <select name="status" value={form.status} onChange={updateField} required>
                    <option value="Admitted">Admitted</option>
                    <option value="Discharged">Discharged</option>
                  </select>
                </label>
              </div>

              {formError && (
                <div className="banner banner-err" role="alert">
                  <AlertTriangle size={15} />
                  <span>{formError}</span>
                </div>
              )}

              <div className="dialog-foot">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving
                    ? "Saving..."
                    : editingId
                    ? "Save Changes"
                    : "Admit Patient"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
