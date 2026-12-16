# WardDesk — Patient Admission Management App

A full-stack Patient Admission Management web application built for hospital staff to admit, search, filter, update, discharge, and manage patient records with frontend and backend validation and persistent database storage.

## Live Link

- **Frontend (Live App):** `https://your-vercel-app.vercel.app` *(update with your deployed URL)*
- **Backend API (Docs):** `https://your-render-backend.onrender.com/docs` *(update with your deployed URL)*

## Tech Stack

- **Frontend:** React.js (React 19, Vite), Axios, Lucide React, responsive CSS (mobile, tablet, and desktop)
- **Backend:** Python, FastAPI, SQLAlchemy, Pydantic, Uvicorn
- **Database:** SQLite (`database.db`) for local development; PostgreSQL (`DATABASE_URL`) for production

## Features

- Add a new patient admission (`Name`, `Age`, `Gender`, `Ward`, `Department`, `Doctor`, `Admission Date`, `Status`)
- View all admitted and discharged patients with live summary counts (Total, Admitted, Discharged, ICU Occupied)
- Search patients by name (or attending doctor)
- Filter patients by **Ward**, **Department**, and **Doctor**
- Edit existing patient details
- Mark a patient as **Discharged** (with confirmation)
- Delete a patient record (with confirmation)
- Strict **frontend and backend validation**:
  - **Name:** Required, letters and single spaces only
  - **Age:** Required, whole number between `0` and `120`
  - **Gender, Ward, Department, Doctor:** Required, selected from predefined lists
  - **Admission Date:** Required, cannot be a future date
  - **Backend:** Rejects invalid payloads with HTTP `422` and clear error messages

## Steps to Run Locally

### Prerequisites

- Python 3.10+
- Node.js 18+ and npm

### 1. Clone the repository

```bash
git clone https://github.com/Madhu192005/Patient-Management-System.git
cd Patient-Management-System
```

### 2. Run the Backend (FastAPI)

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:

- **Windows (PowerShell):**
  ```powershell
  .\.venv\Scripts\Activate.ps1
  ```
- **macOS / Linux:**
  ```bash
  source .venv/bin/activate
  ```

Install dependencies and start the server:

```bash
pip install -r requirements.txt
uvicorn main:app --reload
```

The API will be available at `http://127.0.0.1:8000` (interactive Swagger docs at `http://127.0.0.1:8000/docs`).

To run backend tests:

```bash
pytest test_main.py -v
```

### 3. Run the Frontend (React + Vite)

Open a new terminal:

```bash
cd frontend
npm install
npm run dev
```

The frontend will be available at `http://localhost:5173`.

> **Note:** By default, the frontend connects to `http://127.0.0.1:8000`. To point it to a deployed backend, set `VITE_API_URL` in `frontend/.env` (or in your hosting provider's environment variables).

## Screenshots

> Add screenshots of the deployed app before submitting:
> - Dashboard / Patient List (Desktop & Mobile)
> - New Admission / Edit Patient Modal
> - Validation Error & Filter View

```markdown
<!-- Example:
![Dashboard](screenshots/dashboard.png)
![Add Patient](screenshots/add-patient.png)
-->
```
