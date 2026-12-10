import json
from datetime import date, datetime
from typing import Any, Dict, List, Optional

from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from .ai_engine import (
    DEFAULT_WEIGHTS,
    check_shift_conflicts,
    compute_ai_recommendations,
    compute_duration_hours,
    get_employee_weekly_hours,
)
from .analytics import compute_analytics
from .auth import create_access_token, get_current_user, hash_password, require_roles, verify_password
from .database import Base, SessionLocal, engine, get_db
from .models import (
    AIMatchRecommendation,
    Approval,
    Attendance,
    EmployeeAvailability,
    EmployeeProfile,
    EmployeeSkill,
    EmployerOrganization,
    Notification,
    ReportedIssue,
    Shift,
    ShiftExchangeRequest,
    Skill,
    User,
)
from .schemas import (
    ApprovalDecision,
    AttendanceUpdate,
    AvailabilitySlotIn,
    EmployeeProfileUpdate,
    ExchangeRequestCreate,
    IssueCreate,
    IssueUpdate,
    OrganizationSettingsUpdate,
    ShiftCreate,
    ShiftUpdate,
    UserLogin,
    UserOut,
    UserRegister,
)
from .seed import seed_database

app = FastAPI(
    title="ShiftShare AI API",
    description="Smart Part-Time Shift Exchange System powered by AI/ML",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()


# --- Helper serializers ---
def serialize_user(user: User) -> Dict[str, Any]:
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
        "organization_id": user.organization_id,
        "organization_name": user.organization.name if user.organization else None,
        "is_active": user.is_active,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


def serialize_employee(db: Session, user: User) -> Dict[str, Any]:
    prof = user.profile
    skills_list = [
        {"name": es.skill.name, "proficiency_level": es.proficiency_level}
        for es in user.skills
        if es.skill
    ]
    avail_list = [
        {
            "id": a.id,
            "day_of_week": a.day_of_week,
            "start_time": a.start_time,
            "end_time": a.end_time,
            "is_available": a.is_available,
        }
        for a in sorted(user.availability, key=lambda x: (x.day_of_week, x.start_time))
    ]
    weekly_hrs = get_employee_weekly_hours(db, user.id, date.today())
    return {
        **serialize_user(user),
        "profile": {
            "phone": prof.phone if prof else "",
            "bio": prof.bio if prof else "",
            "experience_years": prof.experience_years if prof else 0.0,
            "hourly_rate": prof.hourly_rate if prof else 180.0,
            "preferred_shift_type": prof.preferred_shift_type if prof else "any",
            "willingness_score": prof.willingness_score if prof else 0.85,
            "max_weekly_hours": prof.max_weekly_hours if prof else 24.0,
            "reliability_score": prof.reliability_score if prof else 0.9,
            "completed_shifts_count": prof.completed_shifts_count if prof else 0,
            "college_or_note": prof.college_or_note if prof else "",
        },
        "skills": skills_list,
        "availability": avail_list,
        "current_weekly_hours": weekly_hrs,
    }


def serialize_shift(shift: Shift) -> Dict[str, Any]:
    try:
        req_skills = json.loads(shift.required_skills_json or "[]")
    except Exception:
        req_skills = []
    return {
        "id": shift.id,
        "organization_id": shift.organization_id,
        "organization_name": shift.organization.name if shift.organization else None,
        "title": shift.title,
        "role_required": shift.role_required,
        "required_skills": req_skills,
        "shift_date": shift.shift_date.isoformat(),
        "start_time": shift.start_time,
        "end_time": shift.end_time,
        "duration_hours": shift.duration_hours,
        "assigned_employee_id": shift.assigned_employee_id,
        "assigned_employee_name": shift.assigned_employee.full_name if shift.assigned_employee else None,
        "status": shift.status,
        "is_emergency": shift.is_emergency,
        "notes": shift.notes,
    }


def serialize_exchange_request(db: Session, req: ShiftExchangeRequest) -> Dict[str, Any]:
    recs = (
        db.query(AIMatchRecommendation)
        .filter(AIMatchRecommendation.exchange_request_id == req.id)
        .order_by(AIMatchRecommendation.rank.asc())
        .all()
    )
    serialized_recs = []
    for r in recs:
        try:
            breakdown = json.loads(r.score_breakdown_json or "{}")
        except Exception:
            breakdown = {}
        try:
            reasons = json.loads(r.reasons_json or "[]")
        except Exception:
            reasons = []
        cand = r.candidate_employee
        serialized_recs.append(
            {
                "id": r.id,
                "candidate_employee_id": r.candidate_employee_id,
                "candidate_name": cand.full_name if cand else "Unknown",
                "candidate_email": cand.email if cand else "",
                "suitability_score": r.suitability_score,
                "rank": r.rank,
                "experience_years": cand.profile.experience_years if cand and cand.profile else 0.0,
                "reliability_score": cand.profile.reliability_score if cand and cand.profile else 0.0,
                "score_breakdown": breakdown,
                "reasons": reasons,
            }
        )

    approvals = [
        {
            "id": a.id,
            "reviewer_name": a.reviewer.full_name if a.reviewer else "Manager",
            "decision": a.decision,
            "comment": a.comment,
            "decided_at": a.decided_at.isoformat(),
        }
        for a in req.approvals
    ]

    return {
        "id": req.id,
        "shift_id": req.shift_id,
        "shift": serialize_shift(req.shift) if req.shift else None,
        "requester_id": req.requester_id,
        "requester_name": req.requester.full_name if req.requester else "Unknown",
        "target_employee_id": req.target_employee_id,
        "target_employee_name": req.target_employee.full_name if req.target_employee else None,
        "reason": req.reason,
        "is_emergency": req.is_emergency,
        "status": req.status,
        "created_at": req.created_at.isoformat(),
        "updated_at": req.updated_at.isoformat() if req.updated_at else req.created_at.isoformat(),
        "recommendations": serialized_recs,
        "approvals": approvals,
    }


def _create_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    notif_type: str = "info",
    related_request_id: Optional[int] = None,
):
    db.add(
        Notification(
            user_id=user_id,
            title=title,
            message=message,
            type=notif_type,
            related_request_id=related_request_id,
        )
    )


# --- Health Check ---
@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "ShiftShare AI"}


# --- Auth Endpoints ---
@app.get("/api/organizations")
def list_organizations(db: Session = Depends(get_db)):
    orgs = db.query(EmployerOrganization).filter(EmployerOrganization.is_verified == True).all()
    return [
        {
            "id": o.id,
            "name": o.name,
            "industry": o.industry,
            "location": o.location,
            "max_weekly_hours": o.max_weekly_hours,
        }
        for o in orgs
    ]


@app.post("/api/auth/register", response_model=Dict[str, Any], status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    if payload.role not in ("employee", "employer", "manager"):
        raise HTTPException(status_code=400, detail="Role must be employee, employer, or manager")

    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=400, detail="An account with this email already exists")

    org_id = payload.organization_id
    if payload.role == "employer" and not org_id:
        if not payload.organization_name:
            raise HTTPException(status_code=400, detail="Organization name is required for new employers")
        org = EmployerOrganization(
            name=payload.organization_name.strip(),
            industry=payload.industry or "Cafe & Retail",
            location=payload.location or "India",
            is_verified=True,
        )
        db.add(org)
        db.flush()
        org_id = org.id
    elif org_id is None:
        first_org = db.query(EmployerOrganization).first()
        org_id = first_org.id if first_org else None

    user = User(
        full_name=payload.full_name.strip(),
        email=payload.email.lower().strip(),
        password_hash=hash_password(payload.password),
        role=payload.role,
        organization_id=org_id,
        is_active=True,
    )
    db.add(user)
    db.flush()

    if payload.role == "employee":
        db.add(EmployeeProfile(user_id=user.id))
        # Default weekday availability so new employees can immediately participate
        for d in range(5):
            db.add(
                EmployeeAvailability(
                    user_id=user.id, day_of_week=d, start_time="09:00", end_time="21:00", is_available=True
                )
            )

    db.commit()
    db.refresh(user)
    token = create_access_token({"sub": str(user.id), "role": user.role})
    return {"access_token": token, "token_type": "bearer", "user": serialize_user(user)}


@app.post("/api/auth/login")
def login(payload: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated. Contact administrator.")

    token = create_access_token({"sub": str(user.id), "role": user.role})
    return {"access_token": token, "token_type": "bearer", "user": serialize_user(user)}


@app.get("/api/auth/me")
def get_me(current_user: User = Depends(get_current_user)):
    return serialize_user(current_user)


# --- Skills & Profile ---
@app.get("/api/skills")
def list_skills(db: Session = Depends(get_db)):
    skills = db.query(Skill).order_by(Skill.name.asc()).all()
    return [{"id": s.id, "name": s.name, "category": s.category} for s in skills]


@app.get("/api/profile")
def get_my_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return serialize_employee(db, current_user)


@app.put("/api/profile")
def update_my_profile(
    payload: EmployeeProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name:
        current_user.full_name = payload.full_name.strip()

    prof = current_user.profile
    if not prof:
        prof = EmployeeProfile(user_id=current_user.id)
        db.add(prof)
        db.flush()

    for field in (
        "phone",
        "bio",
        "experience_years",
        "hourly_rate",
        "preferred_shift_type",
        "willingness_score",
        "max_weekly_hours",
        "college_or_note",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(prof, field, val)

    if payload.skills is not None:
        db.query(EmployeeSkill).filter(EmployeeSkill.user_id == current_user.id).delete()
        for item in payload.skills:
            sk_name = item.name.strip()
            if not sk_name:
                continue
            skill_obj = db.query(Skill).filter(Skill.name.ilike(sk_name)).first()
            if not skill_obj:
                skill_obj = Skill(name=sk_name, category="Custom")
                db.add(skill_obj)
                db.flush()
            db.add(
                EmployeeSkill(
                    user_id=current_user.id,
                    skill_id=skill_obj.id,
                    proficiency_level=item.proficiency_level,
                )
            )

    db.commit()
    db.refresh(current_user)
    return serialize_employee(db, current_user)


@app.put("/api/availability")
def update_my_availability(
    slots: List[AvailabilitySlotIn],
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(EmployeeAvailability).filter(EmployeeAvailability.user_id == current_user.id).delete()
    for slot in slots:
        if slot.is_available and slot.start_time >= slot.end_time:
            raise HTTPException(
                status_code=400,
                detail=f"Start time ({slot.start_time}) must be before end time ({slot.end_time})",
            )
        db.add(
            EmployeeAvailability(
                user_id=current_user.id,
                day_of_week=slot.day_of_week,
                start_time=slot.start_time,
                end_time=slot.end_time,
                is_available=slot.is_available,
            )
        )
    db.commit()
    db.refresh(current_user)
    return serialize_employee(db, current_user)


# --- Employees Management (Employer / Manager) ---
@app.get("/api/employees")
def list_employees(
    current_user: User = Depends(require_roles("employer", "manager", "admin")),
    db: Session = Depends(get_db),
):
    q = db.query(User).filter(User.role == "employee")
    if current_user.role != "admin":
        q = q.filter(User.organization_id == current_user.organization_id)
    employees = q.order_by(User.full_name.asc()).all()
    return [serialize_employee(db, e) for e in employees]


@app.post("/api/employees", status_code=status.HTTP_201_CREATED)
def add_employee(
    payload: UserRegister,
    current_user: User = Depends(require_roles("employer", "manager")),
    db: Session = Depends(get_db),
):
    if db.query(User).filter(User.email == payload.email.lower()).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    user = User(
        full_name=payload.full_name.strip(),
        email=payload.email.lower().strip(),
        password_hash=hash_password(payload.password),
        role="employee",
        organization_id=current_user.organization_id,
        is_active=True,
    )
    db.add(user)
    db.flush()
    db.add(EmployeeProfile(user_id=user.id))
    db.commit()
    db.refresh(user)
    return serialize_employee(db, user)


# --- Shifts & Smart Conflict Detection ---
@app.get("/api/shifts")
def list_shifts(
    mine_only: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Shift)
    if current_user.role != "admin":
        q = q.filter(Shift.organization_id == current_user.organization_id)
    if mine_only and current_user.role == "employee":
        q = q.filter(Shift.assigned_employee_id == current_user.id)
    shifts = q.order_by(Shift.shift_date.asc(), Shift.start_time.asc()).all()
    return [serialize_shift(s) for s in shifts]


@app.post("/api/shifts", status_code=status.HTTP_201_CREATED)
def create_shift(
    payload: ShiftCreate,
    current_user: User = Depends(require_roles("employer", "manager")),
    db: Session = Depends(get_db),
):
    if not current_user.organization_id:
        raise HTTPException(status_code=400, detail="Manager has no organization assigned")

    duration = compute_duration_hours(payload.start_time, payload.end_time)
    if duration <= 0 or duration > 16:
        raise HTTPException(status_code=400, detail="Invalid shift duration")

    new_shift = Shift(
        organization_id=current_user.organization_id,
        title=payload.title.strip(),
        role_required=payload.role_required.strip(),
        required_skills_json=json.dumps(payload.required_skills),
        shift_date=payload.shift_date,
        start_time=payload.start_time,
        end_time=payload.end_time,
        duration_hours=duration,
        assigned_employee_id=payload.assigned_employee_id,
        created_by_id=current_user.id,
        status="scheduled",
        notes=payload.notes,
    )

    if payload.assigned_employee_id is not None:
        emp = db.query(User).filter(
            User.id == payload.assigned_employee_id,
            User.organization_id == current_user.organization_id,
        ).first()
        if not emp:
            raise HTTPException(status_code=404, detail="Employee not found in your organization")
        org = db.query(EmployerOrganization).filter(EmployerOrganization.id == current_user.organization_id).first()
        # Use a temporary id=0 for conflict check before flush
        new_shift.id = 0
        conflicts = check_shift_conflicts(db, emp.id, new_shift, org_max_hours=org.max_weekly_hours if org else 28.0)
        new_shift.id = None
        if conflicts["has_conflict"]:
            raise HTTPException(
                status_code=409,
                detail=f"Smart Conflict Detected: {'; '.join(conflicts['reasons'])}",
            )

    db.add(new_shift)
    db.flush()

    if new_shift.assigned_employee_id:
        db.add(Attendance(shift_id=new_shift.id, employee_id=new_shift.assigned_employee_id, status="pending"))
        _create_notification(
            db,
            new_shift.assigned_employee_id,
            "New Shift Assigned",
            f"You were assigned '{new_shift.title}' on {new_shift.shift_date} ({new_shift.start_time}-{new_shift.end_time}).",
            "info",
        )

    db.commit()
    db.refresh(new_shift)
    return serialize_shift(new_shift)


@app.put("/api/shifts/{shift_id}")
def update_shift(
    shift_id: int,
    payload: ShiftUpdate,
    current_user: User = Depends(require_roles("employer", "manager")),
    db: Session = Depends(get_db),
):
    shift = db.query(Shift).filter(Shift.id == shift_id, Shift.organization_id == current_user.organization_id).first()
    if not shift:
        raise HTTPException(status_code=404, detail="Shift not found")

    if payload.title is not None:
        shift.title = payload.title
    if payload.role_required is not None:
        shift.role_required = payload.role_required
    if payload.required_skills is not None:
        shift.required_skills_json = json.dumps(payload.required_skills)
    if payload.shift_date is not None:
        shift.shift_date = payload.shift_date
    if payload.start_time is not None:
        shift.start_time = payload.start_time
    if payload.end_time is not None:
        shift.end_time = payload.end_time
    if payload.status is not None:
        shift.status = payload.status
    if payload.notes is not None:
        shift.notes = payload.notes

    shift.duration_hours = compute_duration_hours(shift.start_time, shift.end_time)

    if payload.assigned_employee_id is not None:
        org = db.query(EmployerOrganization).filter(EmployerOrganization.id == shift.organization_id).first()
        conflicts = check_shift_conflicts(
            db, payload.assigned_employee_id, shift, org_max_hours=org.max_weekly_hours if org else 28.0
        )
        if conflicts["has_conflict"]:
            raise HTTPException(
                status_code=409,
                detail=f"Smart Conflict Detected: {'; '.join(conflicts['reasons'])}",
            )
        shift.assigned_employee_id = payload.assigned_employee_id

    db.commit()
    db.refresh(shift)
    return serialize_shift(shift)


@app.delete("/api/shifts/{shift_id}")
def delete_shift(
    shift_id: int,
    current_user: User = Depends(require_roles("employer", "manager")),
    db: Session = Depends(get_db),
):
    shift = db.query(Shift).filter(Shift.id == shift_id, Shift.organization_id == current_user.organization_id).first()
    if not shift:
        raise HTTPException(status_code=404, detail="Shift not found")
    db.delete(shift)
    db.commit()
    return {"message": "Shift deleted"}


# --- Shift Exchange Workflow & AI Matching ---
@app.get("/api/exchanges")
def list_exchanges(
    emergency_only: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(ShiftExchangeRequest).join(Shift)
    if current_user.role != "admin":
        q = q.filter(Shift.organization_id == current_user.organization_id)
    if emergency_only:
        q = q.filter(ShiftExchangeRequest.is_emergency == True)
    reqs = q.order_by(ShiftExchangeRequest.created_at.desc()).all()
    return [serialize_exchange_request(db, r) for r in reqs]


@app.post("/api/exchanges", status_code=status.HTTP_201_CREATED)
def create_exchange_request(
    payload: ExchangeRequestCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    shift = db.query(Shift).filter(Shift.id == payload.shift_id).first()
    if not shift:
        raise HTTPException(status_code=404, detail="Shift not found")
    if current_user.role == "employee" and shift.assigned_employee_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only request exchanges for your own assigned shifts")
    if shift.status == "completed":
        raise HTTPException(status_code=400, detail="Cannot exchange a completed shift")

    # Prevent duplicate active exchange requests for the same shift
    dup = (
        db.query(ShiftExchangeRequest)
        .filter(
            ShiftExchangeRequest.shift_id == shift.id,
            ShiftExchangeRequest.status.in_(["pending_replacement", "accepted_by_employee"]),
        )
        .first()
    )
    if dup:
        raise HTTPException(status_code=400, detail="An active exchange request already exists for this shift")

    req = ShiftExchangeRequest(
        shift_id=shift.id,
        requester_id=shift.assigned_employee_id or current_user.id,
        reason=payload.reason.strip(),
        is_emergency=payload.is_emergency,
        status="pending_replacement",
    )
    db.add(req)
    shift.status = "emergency_open" if payload.is_emergency else "exchange_requested"
    shift.is_emergency = payload.is_emergency
    db.flush()

    # Run AI Matching Algorithm
    recs = compute_ai_recommendations(db, req, top_k=5, persist=True)

    # Notify top AI-recommended candidates
    for rec in recs:
        _create_notification(
            db,
            rec["candidate_employee_id"],
            f"{'EMERGENCY: ' if payload.is_emergency else 'AI Match: '}{shift.title}",
            f"You are ranked #{rec['rank']} ({rec['suitability_score']}% match) for {shift.title} on {shift.shift_date} ({shift.start_time}-{shift.end_time}).",
            "emergency" if payload.is_emergency else "exchange",
            related_request_id=req.id,
        )

    # Notify managers in the org
    managers = (
        db.query(User)
        .filter(User.organization_id == shift.organization_id, User.role.in_(["employer", "manager"]))
        .all()
    )
    for m in managers:
        _create_notification(
            db,
            m.id,
            f"{'Emergency Replacement' if payload.is_emergency else 'Shift Exchange'} Requested",
            f"{current_user.full_name} requested coverage for {shift.title} ({shift.shift_date}). AI found {len(recs)} eligible matches.",
            "emergency" if payload.is_emergency else "exchange",
            related_request_id=req.id,
        )

    db.commit()
    db.refresh(req)
    return serialize_exchange_request(db, req)


@app.post("/api/exchanges/{req_id}/respond")
def respond_to_exchange(
    req_id: int,
    action: str = Query(..., pattern="^(accept|reject)$"),
    current_user: User = Depends(require_roles("employee")),
    db: Session = Depends(get_db),
):
    req = db.query(ShiftExchangeRequest).filter(ShiftExchangeRequest.id == req_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Exchange request not found")
    if req.shift.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Cross-organization access denied")
    if req.requester_id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot accept your own exchange request")
    if req.status != "pending_replacement":
        raise HTTPException(status_code=400, detail=f"Request is already in status '{req.status}'")

    if action == "reject":
        return {"message": "You declined this shift offer.", "request": serialize_exchange_request(db, req)}

    # Conflict check before accepting!
    org = db.query(EmployerOrganization).filter(EmployerOrganization.id == req.shift.organization_id).first()
    conflicts = check_shift_conflicts(
        db, current_user.id, req.shift, org_max_hours=org.max_weekly_hours if org else 28.0
    )
    if conflicts["has_conflict"]:
        raise HTTPException(
            status_code=409,
            detail=f"Cannot accept shift due to conflict: {'; '.join(conflicts['reasons'])}",
        )

    req.target_employee_id = current_user.id
    req.status = "accepted_by_employee"

    _create_notification(
        db,
        req.requester_id,
        "Replacement Found!",
        f"{current_user.full_name} accepted your shift '{req.shift.title}'. Waiting for manager approval.",
        "info",
        related_request_id=req.id,
    )
    managers = (
        db.query(User)
        .filter(User.organization_id == req.shift.organization_id, User.role.in_(["employer", "manager"]))
        .all()
    )
    for m in managers:
        _create_notification(
            db,
            m.id,
            "Approval Required: Shift Exchange",
            f"{current_user.full_name} accepted {req.requester.full_name}'s shift '{req.shift.title}'. Review & approve.",
            "approval",
            related_request_id=req.id,
        )

    db.commit()
    db.refresh(req)
    return serialize_exchange_request(db, req)


@app.post("/api/exchanges/{req_id}/approve")
def approve_or_reject_exchange(
    req_id: int,
    payload: ApprovalDecision,
    current_user: User = Depends(require_roles("employer", "manager")),
    db: Session = Depends(get_db),
):
    req = db.query(ShiftExchangeRequest).filter(ShiftExchangeRequest.id == req_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Exchange request not found")
    if req.shift.organization_id != current_user.organization_id:
        raise HTTPException(status_code=403, detail="Employers can only manage their own organization")
    if req.status in ("approved", "rejected", "cancelled"):
        raise HTTPException(status_code=400, detail="Request has already been finalized")

    if payload.decision == "approved":
        if not req.target_employee_id:
            raise HTTPException(status_code=400, detail="Cannot approve before a replacement employee accepts")
        # Re-verify conflict right before final assignment
        org = db.query(EmployerOrganization).filter(EmployerOrganization.id == req.shift.organization_id).first()
        conflicts = check_shift_conflicts(
            db, req.target_employee_id, req.shift, org_max_hours=org.max_weekly_hours if org else 28.0
        )
        if conflicts["has_conflict"]:
            raise HTTPException(
                status_code=409,
                detail=f"Approval blocked by conflict: {'; '.join(conflicts['reasons'])}",
            )

        req.status = "approved"
        req.shift.assigned_employee_id = req.target_employee_id
        req.shift.status = "scheduled"
        req.shift.is_emergency = False

        # Update pending attendance record if present
        att = db.query(Attendance).filter(Attendance.shift_id == req.shift.id).first()
        if att:
            att.employee_id = req.target_employee_id
        else:
            db.add(Attendance(shift_id=req.shift.id, employee_id=req.target_employee_id, status="pending"))

        _create_notification(
            db,
            req.requester_id,
            "Shift Exchange Approved",
            f"Your exchange for '{req.shift.title}' was approved! {req.target_employee.full_name} is now assigned.",
            "approval",
            related_request_id=req.id,
        )
        _create_notification(
            db,
            req.target_employee_id,
            "Shift Assignment Confirmed",
            f"Manager approved your coverage for '{req.shift.title}' on {req.shift.shift_date}.",
            "approval",
            related_request_id=req.id,
        )
    else:
        req.status = "rejected"
        req.shift.status = "scheduled"
        req.shift.is_emergency = False
        _create_notification(
            db,
            req.requester_id,
            "Shift Exchange Rejected",
            f"Your exchange for '{req.shift.title}' was rejected. {payload.comment or ''}",
            "rejection",
            related_request_id=req.id,
        )
        if req.target_employee_id:
            _create_notification(
                db,
                req.target_employee_id,
                "Shift Exchange Not Approved",
                f"Manager rejected the exchange for '{req.shift.title}'.",
                "rejection",
                related_request_id=req.id,
            )

    db.add(
        Approval(
            exchange_request_id=req.id,
            reviewer_id=current_user.id,
            decision=payload.decision,
            comment=payload.comment,
        )
    )
    db.commit()
    db.refresh(req)
    return serialize_exchange_request(db, req)


@app.post("/api/exchanges/{req_id}/recompute-ai")
def recompute_ai(
    req_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = db.query(ShiftExchangeRequest).filter(ShiftExchangeRequest.id == req_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Exchange request not found")
    compute_ai_recommendations(db, req, top_k=5, persist=True)
    db.refresh(req)
    return serialize_exchange_request(db, req)


# --- Attendance ---
@app.get("/api/attendance")
def list_attendance(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(Attendance).join(Shift)
    if current_user.role == "employee":
        q = q.filter(Attendance.employee_id == current_user.id)
    elif current_user.role in ("employer", "manager"):
        q = q.filter(Shift.organization_id == current_user.organization_id)
    records = q.order_by(Shift.shift_date.desc()).all()
    return [
        {
            "id": a.id,
            "shift_id": a.shift_id,
            "shift_title": a.shift.title if a.shift else "",
            "shift_date": a.shift.shift_date.isoformat() if a.shift else "",
            "shift_time": f"{a.shift.start_time}-{a.shift.end_time}" if a.shift else "",
            "duration_hours": a.shift.duration_hours if a.shift else 0.0,
            "employee_id": a.employee_id,
            "employee_name": a.employee.full_name if a.employee else "",
            "status": a.status,
            "check_in_time": a.check_in_time,
            "check_out_time": a.check_out_time,
            "hours_worked": a.hours_worked,
            "notes": a.notes,
        }
        for a in records
    ]


@app.put("/api/attendance/{attendance_id}")
def update_attendance(
    attendance_id: int,
    payload: AttendanceUpdate,
    current_user: User = Depends(require_roles("employer", "manager")),
    db: Session = Depends(get_db),
):
    att = db.query(Attendance).filter(Attendance.id == attendance_id).first()
    if not att or att.shift.organization_id != current_user.organization_id:
        raise HTTPException(status_code=404, detail="Attendance record not found")

    att.status = payload.status
    att.check_in_time = payload.check_in_time
    att.check_out_time = payload.check_out_time
    att.hours_worked = payload.hours_worked
    att.notes = payload.notes
    if payload.status == "present" and att.shift:
        att.shift.status = "completed"
    db.commit()
    return {"message": "Attendance updated"}


# --- Notifications ---
@app.get("/api/notifications")
def list_notifications(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    notifs = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .all()
    )
    return [
        {
            "id": n.id,
            "title": n.title,
            "message": n.message,
            "type": n.type,
            "is_read": n.is_read,
            "related_request_id": n.related_request_id,
            "created_at": n.created_at.isoformat(),
        }
        for n in notifs
    ]


@app.put("/api/notifications/{notif_id}/read")
def mark_notification_read(
    notif_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    n = db.query(Notification).filter(Notification.id == notif_id, Notification.user_id == current_user.id).first()
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found")
    n.is_read = True
    db.commit()
    return {"message": "Marked as read"}


@app.put("/api/notifications/read-all")
def mark_all_notifications_read(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(Notification).filter(Notification.user_id == current_user.id, Notification.is_read == False).update(
        {"is_read": True}
    )
    db.commit()
    return {"message": "All notifications marked as read"}


# --- Analytics & Settings ---
@app.get("/api/analytics")
def get_analytics(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    org_id = None if current_user.role == "admin" else current_user.organization_id
    return compute_analytics(db, organization_id=org_id)


@app.get("/api/settings")
def get_org_settings(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not current_user.organization_id:
        return {"max_weekly_hours": 28.0, "ai_weights": DEFAULT_WEIGHTS, "organization_name": "Platform Admin"}
    org = db.query(EmployerOrganization).filter(EmployerOrganization.id == current_user.organization_id).first()
    try:
        weights = json.loads(org.ai_weights_json) if org else DEFAULT_WEIGHTS
    except Exception:
        weights = DEFAULT_WEIGHTS
    return {
        "organization_id": org.id,
        "organization_name": org.name,
        "industry": org.industry,
        "location": org.location,
        "max_weekly_hours": org.max_weekly_hours,
        "ai_weights": weights,
    }


@app.put("/api/settings")
def update_org_settings(
    payload: OrganizationSettingsUpdate,
    current_user: User = Depends(require_roles("employer", "manager")),
    db: Session = Depends(get_db),
):
    org = db.query(EmployerOrganization).filter(EmployerOrganization.id == current_user.organization_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    if payload.max_weekly_hours is not None:
        org.max_weekly_hours = payload.max_weekly_hours
    if payload.ai_weights is not None:
        org.ai_weights_json = json.dumps(payload.ai_weights.model_dump())
    db.commit()
    return get_org_settings(current_user=current_user, db=db)


# --- Reported Issues & Admin Endpoints ---
@app.post("/api/issues", status_code=status.HTTP_201_CREATED)
def report_issue(
    payload: IssueCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    issue = ReportedIssue(
        reporter_id=current_user.id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        category=payload.category,
        status="open",
    )
    db.add(issue)
    db.commit()
    db.refresh(issue)
    return {"id": issue.id, "title": issue.title, "status": issue.status}


@app.get("/api/admin/overview")
def admin_overview(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    users = db.query(User).order_by(User.created_at.desc()).all()
    orgs = db.query(EmployerOrganization).order_by(EmployerOrganization.id.asc()).all()
    issues = db.query(ReportedIssue).order_by(ReportedIssue.created_at.desc()).all()
    exchanges = db.query(ShiftExchangeRequest).order_by(ShiftExchangeRequest.created_at.desc()).all()
    analytics = compute_analytics(db, organization_id=None)

    return {
        "analytics": analytics,
        "users": [serialize_user(u) for u in users],
        "organizations": [
            {
                "id": o.id,
                "name": o.name,
                "industry": o.industry,
                "location": o.location,
                "max_weekly_hours": o.max_weekly_hours,
                "is_verified": o.is_verified,
                "member_count": len(o.users),
            }
            for o in orgs
        ],
        "issues": [
            {
                "id": i.id,
                "title": i.title,
                "description": i.description,
                "category": i.category,
                "status": i.status,
                "admin_notes": i.admin_notes,
                "reporter_name": i.reporter.full_name if i.reporter else "User",
                "created_at": i.created_at.isoformat(),
            }
            for i in issues
        ],
        "recent_exchanges": [serialize_exchange_request(db, r) for r in exchanges[:15]],
    }


@app.put("/api/admin/organizations/{org_id}/verify")
def admin_verify_org(
    org_id: int,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    org = db.query(EmployerOrganization).filter(EmployerOrganization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    org.is_verified = not org.is_verified
    db.commit()
    return {"id": org.id, "is_verified": org.is_verified}


@app.put("/api/admin/users/{user_id}/toggle-active")
def admin_toggle_user(
    user_id: int,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot deactivate your own admin account")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_active = not user.is_active
    db.commit()
    return {"id": user.id, "is_active": user.is_active}


@app.put("/api/admin/issues/{issue_id}")
def admin_update_issue(
    issue_id: int,
    payload: IssueUpdate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    issue = db.query(ReportedIssue).filter(ReportedIssue.id == issue_id).first()
    if not issue:
        raise HTTPException(status_code=404, detail="Issue not found")
    issue.status = payload.status
    issue.admin_notes = payload.admin_notes
    db.commit()
    return {"id": issue.id, "status": issue.status}
