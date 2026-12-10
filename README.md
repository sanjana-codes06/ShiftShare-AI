# ShiftShare AI – Smart Part-Time Shift Exchange System

**Tagline:** *Your Shift. Your Choice. Smarter Workforce.*

ShiftShare AI is a full-stack, AI-powered SaaS web application that enables part-time employees in cafes, restaurants, retail stores, and supermarkets to exchange scheduled work shifts with eligible, available peers—powered by **Scikit-learn** matching, **Smart Conflict Detection**, **Emergency Replacement Mode**, and mandatory **Manager Approval**.

---

## Architecture & Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router v6, Recharts, Lucide Icons
- **Backend:** Python 3.13, FastAPI, SQLAlchemy ORM, SQLite, PyJWT, bcrypt
- **AI / ML:** Scikit-learn (`cosine_similarity`), Pandas, NumPy (weighted multi-factor suitability scoring)

---

## Project Structure

```text
ShiftShare AI/
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI REST API endpoints & startup seeding
│   │   ├── models.py        # SQLAlchemy ORM models (Users, Shifts, AI Recommendations, etc.)
│   │   ├── schemas.py       # Pydantic request/response validation
│   │   ├── auth.py          # bcrypt password hashing & JWT RBAC
│   │   ├── ai_engine.py     # Scikit-learn AI matching & Smart Conflict Detection
│   │   ├── analytics.py     # Pandas/SQLAlchemy analytics aggregations
│   │   ├── seed.py          # Realistic Indian demo dataset (15 employees, 22 shifts, 2 orgs)
│   │   ├── database.py      # SQLite engine & session management
│   │   └── config.py        # Configuration constants
│   ├── tests/
│   │   └── test_shiftshare.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/client.js
│   │   ├── context/AuthContext.jsx
│   │   ├── components/
│   │   └── pages/           # All 15 pages (Landing, Login, Register, Dashboards, Calendar, AI, etc.)
│   ├── package.json
│   └── vite.config.js
└── README.md
```

---

## Running the Application

### 1. Backend (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

- API Docs (Swagger): `http://127.0.0.1:8000/docs`
- SQLite database (`shiftshare.db`) is automatically created and seeded on first startup.

### 2. Frontend (React + Vite)

Open a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

- Frontend URL: `http://localhost:5173`

---

## Demo Accounts (Password: `ShiftShare@2026`)

| Role | Name | Email | Organization |
| :--- | :--- | :--- | :--- |
| **Employee** | Aarav Sharma | `aarav@shiftshare.ai` | Chai & Brew Bistro |
| **Employee** | Ananya Iyer | `ananya@shiftshare.ai` | Chai & Brew Bistro |
| **Manager** | Nikhil Kapoor | `nikhil.mgr@chaibrew.in` | Chai & Brew Bistro |
| **Employer** | Rajeshwari Menon | `rajeshwari@chaibrew.in` | Chai & Brew Bistro |
| **Admin** | Vikramaditya Rao | `admin@shiftshare.ai` | Platform Admin |

---

## Running Tests

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest tests -v
```
