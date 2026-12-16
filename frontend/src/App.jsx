import { useEffect, useState } from "react";
import {
  Users,
  UserPlus,
  Search,
  Activity,
  Bed,
  Pencil,
  Trash2,
  LogOut,
  RefreshCw,
  X,
  CheckCircle,
  AlertCircle,
} from "lucide-react";
import api from "./api";
import "./App.css";

const initialForm = {
  name: "",
  age: "",
  gender: "",
  ward: "",
  department: "",
  doctor: "",
  admission_date: "",
  status: "Admitted",
};

const options = {
  gender: ["Male", "Female", "Other"],
  ward: ["General", "ICU", "Private"],
  department: [
    "General Medicine",
    "Cardiology",
    "Orthopedics",
    "Pediatrics",
  ],
  doctor: [
    "Dr. Rajesh",
    "Dr. Priya",
    "Dr. Kumar",
    "Dr. Anitha",
  ],
};

function App() {
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState("");
  const [ward, setWard] = useState("");
  const [department, setDepartment] = useState("");
  const [doctor, setDoctor] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");
  const [stats, setStats] = useState({
    total: 0,
    admitted: 0,
    discharged: 0,
    icu: 0,
  });

  const today = new Date().toLocaleDateString("en-CA");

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
      };
      const response = await api.get("/patients", { params });
      setPatients(response.data);
      await loadStats();
    } catch (err) {
      setError(
        err.response?.data?.detail?.[0]?.msg ||
          err.response?.data?.detail ||
          "Cannot connect to the backend. Check if the server is running."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadStats();
  }, []);

  useEffect(() => {
    const timer = setTimeout(loadPatients, 300);
    return () => clearTimeout(timer);
  }, [search, ward, department, doctor]);

  const { total, admitted, discharged, icu } = stats;

  function openAddForm() {
    setEditingId(null);
    setForm(initialForm);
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
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  }

  async function savePatient(e) {
    e.preventDefault();
    setFormError("");
    setSuccess("");

    if (!/^[A-Za-z]+(?: [A-Za-z]+)*$/.test(form.name.trim())) {
      setFormError("Name must contain letters only.");
      return;
    }

    if (
      form.age === "" ||
      Number(form.age) < 0 ||
      Number(form.age) > 120 ||
      !Number.isInteger(Number(form.age))
    ) {
      setFormError("Age must be between 0 and 120.");
      return;
    }

    if (!form.admission_date || form.admission_date > today) {
      setFormError("Please enter a valid admission date.");
      return;
    }

    const payload = {
      ...form,
      name: form.name.trim(),
      age: Number(form.age),
    };

    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/patients/${editingId}`, payload);
        setSuccess("Patient updated successfully.");
      } else {
        await api.post("/patients", payload);
        setSuccess("Patient added successfully.");
      }
      setShowForm(false);
      setForm(initialForm);
      setEditingId(null);
      await loadPatients();
    } catch (err) {
      setFormError(
        err.response?.data?.detail?.[0]?.msg ||
          err.response?.data?.detail ||
          "Unable to save patient."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deletePatient(id) {
    if (!window.confirm("Are you sure you want to delete this patient?")) {
      return;
    }
    try {
      await api.delete(`/patients/${id}`);
      setSuccess("Patient deleted successfully.");
      await loadPatients();
    } catch {
      setError("Unable to delete patient.");
    }
  }

  async function dischargePatient(id) {
    if (!window.confirm("Mark this patient as discharged?")) {
      return;
    }
    try {
      await api.patch(`/patients/${id}/discharge`);
      setSuccess("Patient discharged successfully.");
      await loadPatients();
    } catch {
      setError("Unable to discharge patient.");
    }
  }

  const clearFilters = () => {
    setSearch("");
    setWard("");
    setDepartment("");
    setDoctor("");
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><Activity size={24} /></div>
          <div>
            <h2>CareFlow</h2>
            <span>Hospital Management</span>
          </div>
        </div>
        <div className="side-label">MAIN MENU</div>
        <div className="nav-item active">
          <Activity size={19} /> Dashboard
        </div>
        <div className="nav-item">
          <Users size={19} /> Patients
        </div>
        <div className="sidebar-footer">
          <div className="avatar">A</div>
          <div>
            <strong>Administrator</strong>
            <small>Hospital Staff</small>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <span className="breadcrumb">Hospital / Dashboard</span>
            <h1>Patient Management</h1>
            <p>Monitor and manage hospital admissions.</p>
          </div>
          <button className="primary-btn" onClick={openAddForm}>
            <UserPlus size={18} /> Add Patient
          </button>
        </header>

        <section className="stats">
          <div className="stat-card">
            <div className="stat-icon blue"><Users /></div>
            <span>Total Patients</span>
            <h2>{total}</h2>
            <small>All registered patients</small>
          </div>
          <div className="stat-card">
            <div className="stat-icon green"><Activity /></div>
            <span>Admitted</span>
            <h2>{admitted}</h2>
            <small>Currently admitted</small>
          </div>
          <div className="stat-card">
            <div className="stat-icon purple"><LogOut /></div>
            <span>Discharged</span>
            <h2>{discharged}</h2>
            <small>Discharged patients</small>
          </div>
          <div className="stat-card">
            <div className="stat-icon orange"><Bed /></div>
            <span>ICU Patients</span>
            <h2>{icu}</h2>
            <small>Currently in ICU</small>
          </div>
        </section>

        {success && (
          <div className="alert success">
            <CheckCircle size={18} /> {success}
            <button onClick={() => setSuccess("")}><X size={16} /></button>
          </div>
        )}
        {error && (
          <div className="alert error">
            <AlertCircle size={18} /> {error}
            <button onClick={() => setError("")}><X size={16} /></button>
          </div>
        )}

        <section className="content-card">
          <div className="section-heading">
            <div>
              <h2>Patient Records</h2>
              <p>View, search and manage admitted patients.</p>
            </div>
            <button className="refresh-btn" onClick={loadPatients}>
              <RefreshCw size={16} /> Refresh
            </button>
          </div>

          <div className="filters">
            <div className="search-box">
              <Search size={18} />
              <input
                placeholder="Search patient name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select value={ward} onChange={(e) => setWard(e.target.value)}>
              <option value="">All Wards</option>
              {options.ward.map((v) => <option key={v}>{v}</option>)}
            </select>
            <select value={department} onChange={(e) => setDepartment(e.target.value)}>
              <option value="">All Departments</option>
              {options.department.map((v) => <option key={v}>{v}</option>)}
            </select>
            <select value={doctor} onChange={(e) => setDoctor(e.target.value)}>
              <option value="">All Doctors</option>
              {options.doctor.map((v) => <option key={v}>{v}</option>)}
            </select>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>PATIENT</th>
                  <th>AGE / GENDER</th>
                  <th>WARD</th>
                  <th>DEPARTMENT</th>
                  <th>DOCTOR</th>
                  <th>ADMISSION</th>
                  <th>STATUS</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="8" className="empty">Loading patients...</td></tr>
                ) : patients.length === 0 ? (
                  <tr><td colSpan="8" className="empty">No patients found. Add your first patient.</td></tr>
                ) : patients.map((patient) => (
                  <tr key={patient.id}>
                    <td>
                      <div className="patient-name">
                        <div className="patient-avatar">
                          {patient.name.charAt(0)}
                        </div>
                        <strong>{patient.name}</strong>
                      </div>
                    </td>
                    <td>{patient.age} / {patient.gender}</td>
                    <td>{patient.ward}</td>
                    <td>{patient.department}</td>
                    <td>{patient.doctor}</td>
                    <td>{patient.admission_date}</td>
                    <td>
                      <span className={`status ${patient.status.toLowerCase()}`}>
                        {patient.status}
                      </span>
                    </td>
                    <td>
                      <div className="actions">
                        <button title="Edit" onClick={() => openEditForm(patient)}>
                          <Pencil size={16} />
                        </button>
                        {patient.status === "Admitted" && (
                          <button title="Discharge" onClick={() => dischargePatient(patient.id)}>
                            <LogOut size={16} />
                          </button>
                        )}
                        <button className="delete" title="Delete" onClick={() => deletePatient(patient.id)}>
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="table-footer">
            Showing {patients.length} patient records
            <button className="clear-btn" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        </section>

        <footer className="footer">
          CareFlow Patient Management System · DScribe Round 1 Project
        </footer>
      </main>

      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>{editingId ? "Edit Patient" : "Add New Patient"}</h2>
                <p>Enter patient admission details.</p>
              </div>
              <button className="close-btn" onClick={() => setShowForm(false)}>
                <X />
              </button>
            </div>
            <form onSubmit={savePatient}>
              <div className="form-grid">
                <label>
                  Patient Name *
                  <input
                    name="name"
                    value={form.name}
                    onChange={updateField}
                    placeholder="Enter full name"
                    required
                    pattern="[A-Za-z]+(?: [A-Za-z]+)*"
                    title="Letters only"
                  />
                </label>
                <label>
                  Age *
                  <input
                    type="number"
                    name="age"
                    value={form.age}
                    onChange={updateField}
                    min="0"
                    max="120"
                    placeholder="Enter age"
                    required
                  />
                </label>
                <label>
                  Gender *
                  <select name="gender" value={form.gender} onChange={updateField} required>
                    <option value="">Select gender</option>
                    {options.gender.map((v) => <option key={v}>{v}</option>)}
                  </select>
                </label>
                <label>
                  Ward *
                  <select name="ward" value={form.ward} onChange={updateField} required>
                    <option value="">Select ward</option>
                    {options.ward.map((v) => <option key={v}>{v}</option>)}
                  </select>
                </label>
                <label>
                  Department *
                  <select name="department" value={form.department} onChange={updateField} required>
                    <option value="">Select department</option>
                    {options.department.map((v) => <option key={v}>{v}</option>)}
                  </select>
                </label>
                <label>
                  Doctor *
                  <select name="doctor" value={form.doctor} onChange={updateField} required>
                    <option value="">Select doctor</option>
                    {options.doctor.map((v) => <option key={v}>{v}</option>)}
                  </select>
                </label>
                <label>
                  Admission Date *
                  <input
                    type="date"
                    name="admission_date"
                    value={form.admission_date}
                    onChange={updateField}
                    max={today}
                    required
                  />
                </label>
                <label>
                  Status *
                  <select name="status" value={form.status} onChange={updateField} required>
                    <option>Admitted</option>
                    <option>Discharged</option>
                  </select>
                </label>
              </div>
              {formError && <div className="alert error">{formError}</div>}
              <div className="modal-actions">
                <button type="button" className="secondary-btn" onClick={() => setShowForm(false)}>
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={saving}>
                  {saving ? "Saving..." : editingId ? "Update Patient" : "Save Patient"}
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
