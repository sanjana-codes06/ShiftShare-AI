from datetime import date, timedelta
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app
from app.seed import DEMO_PASSWORD, seed_database

SQLALCHEMY_TEST_URL = "sqlite:///./test_shiftshare.db"
engine = create_engine(SQLALCHEMY_TEST_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(scope="module", autouse=True)
def setup_test_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    seed_database(db)
    db.close()
    yield
    Base.metadata.drop_all(bind=engine)


client = TestClient(app)


def get_token(email: str, password: str = DEMO_PASSWORD) -> str:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_registration_and_login():
    res = client.post(
        "/api/auth/register",
        json={
            "full_name": "Neha Kulkarni",
            "email": "neha.test@shiftshare.ai",
            "password": "Password123",
            "role": "employee",
            "organization_id": 1,
        },
    )
    assert res.status_code == 201, res.text
    data = res.json()
    assert data["user"]["email"] == "neha.test@shiftshare.ai"
    assert "access_token" in data

    bad = client.post("/api/auth/login", json={"email": "neha.test@shiftshare.ai", "password": "wrong"})
    assert bad.status_code == 401


def test_role_based_access_control():
    emp_token = get_token("aarav@shiftshare.ai")
    mgr_token = get_token("nikhil.mgr@chaibrew.in")

    # Employee cannot create shift
    res = client.post(
        "/api/shifts",
        headers={"Authorization": f"Bearer {emp_token}"},
        json={
            "title": "Unauthorized Shift",
            "role_required": "Barista",
            "required_skills": ["Barista"],
            "shift_date": (date.today() + timedelta(days=5)).isoformat(),
            "start_time": "09:00",
            "end_time": "13:00",
        },
    )
    assert res.status_code == 403

    # Manager cannot access admin overview
    res_admin = client.get("/api/admin/overview", headers={"Authorization": f"Bearer {mgr_token}"})
    assert res_admin.status_code == 403


def test_shift_creation_and_conflict_detection():
    mgr_token = get_token("nikhil.mgr@chaibrew.in")
    target_date = (date.today() + timedelta(days=10)).isoformat()

    # Create shift for Aarav (id=7 typically, let's fetch from /api/employees)
    emps = client.get("/api/employees", headers={"Authorization": f"Bearer {mgr_token}"}).json()
    aarav = next(e for e in emps if e["email"] == "aarav@shiftshare.ai")

    # Ensure target_date weekday is available for Aarav (e.g., find a day Aarav is available)
    avail_days = {a["day_of_week"] for a in aarav["availability"] if a["is_available"]}
    d = date.today() + timedelta(days=7)
    while d.weekday() not in avail_days:
        d += timedelta(days=1)

    res1 = client.post(
        "/api/shifts",
        headers={"Authorization": f"Bearer {mgr_token}"},
        json={
            "title": "Test Barista Shift",
            "role_required": "Barista",
            "required_skills": ["Barista"],
            "shift_date": d.isoformat(),
            "start_time": "09:00",
            "end_time": "13:00",
            "assigned_employee_id": aarav["id"],
        },
    )
    assert res1.status_code == 201, res1.text

    # Overlapping shift should return 409 Conflict
    res_overlap = client.post(
        "/api/shifts",
        headers={"Authorization": f"Bearer {mgr_token}"},
        json={
            "title": "Overlapping Shift",
            "role_required": "Barista",
            "required_skills": ["Barista"],
            "shift_date": d.isoformat(),
            "start_time": "11:00",
            "end_time": "15:00",
            "assigned_employee_id": aarav["id"],
        },
    )
    assert res_overlap.status_code == 409
    assert "Conflict" in res_overlap.json()["detail"]


def test_full_exchange_ai_matching_and_approval_workflow():
    mgr_token = get_token("nikhil.mgr@chaibrew.in")
    aarav_token = get_token("aarav@shiftshare.ai")

    # Find Aarav's scheduled shift
    shifts = client.get("/api/shifts?mine_only=true", headers={"Authorization": f"Bearer {aarav_token}"}).json()
    scheduled_shift = next(s for s in shifts if s["status"] == "scheduled")
    shift_id = scheduled_shift["id"]
    orig_emp_id = scheduled_shift["assigned_employee_id"]

    # 1. Request exchange
    ex_res = client.post(
        "/api/exchanges",
        headers={"Authorization": f"Bearer {aarav_token}"},
        json={"shift_id": shift_id, "reason": "Semester lab viva", "is_emergency": False},
    )
    assert ex_res.status_code == 201, ex_res.text
    ex_data = ex_res.json()
    assert ex_data["status"] == "pending_replacement"
    assert len(ex_data["recommendations"]) > 0
    assert len(ex_data["recommendations"]) <= 5

    # Duplicate request must fail
    dup_res = client.post(
        "/api/exchanges",
        headers={"Authorization": f"Bearer {aarav_token}"},
        json={"shift_id": shift_id, "reason": "Duplicate", "is_emergency": False},
    )
    assert dup_res.status_code == 400

    # 2. Top recommended employee accepts
    top_cand_email = ex_data["recommendations"][0]["candidate_email"]
    cand_token = get_token(top_cand_email)
    resp_res = client.post(
        f"/api/exchanges/{ex_data['id']}/respond?action=accept",
        headers={"Authorization": f"Bearer {cand_token}"},
    )
    assert resp_res.status_code == 200, resp_res.text
    assert resp_res.json()["status"] == "accepted_by_employee"

    # Schedule MUST NOT change before manager approval
    shifts_mid = client.get("/api/shifts", headers={"Authorization": f"Bearer {mgr_token}"}).json()
    target_mid = next(s for s in shifts_mid if s["id"] == shift_id)
    assert target_mid["assigned_employee_id"] == orig_emp_id

    # 3. Manager approves
    app_res = client.post(
        f"/api/exchanges/{ex_data['id']}/approve",
        headers={"Authorization": f"Bearer {mgr_token}"},
        json={"decision": "approved", "comment": "Looks great, approved!"},
    )
    assert app_res.status_code == 200, app_res.text
    assert app_res.json()["status"] == "approved"

    # Schedule MUST now reflect new employee
    shifts_after = client.get("/api/shifts", headers={"Authorization": f"Bearer {mgr_token}"}).json()
    target_after = next(s for s in shifts_after if s["id"] == shift_id)
    assert target_after["assigned_employee_id"] == ex_data["recommendations"][0]["candidate_employee_id"]
    assert target_after["status"] == "scheduled"


def test_analytics_and_admin():
    admin_token = get_token("admin@shiftshare.ai")
    res = client.get("/api/analytics", headers={"Authorization": f"Bearer {admin_token}"})
    assert res.status_code == 200
    data = res.json()
    assert data["summary"]["total_shifts"] >= 20
    assert len(data["availability_by_day"]) == 7

    ov = client.get("/api/admin/overview", headers={"Authorization": f"Bearer {admin_token}"})
    assert ov.status_code == 200
    assert len(ov.json()["users"]) >= 20
