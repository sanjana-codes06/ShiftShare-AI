from datetime import datetime, date
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .database import Base


class EmployerOrganization(Base):
    __tablename__ = "employer_organizations"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    industry = Column(String(80), nullable=False)
    location = Column(String(150), nullable=False)
    max_weekly_hours = Column(Float, default=28.0, nullable=False)
    is_verified = Column(Boolean, default=False, nullable=False)
    # JSON string storing configurable AI matching weights
    ai_weights_json = Column(
        Text,
        default='{"availability": 0.25, "skills": 0.25, "experience": 0.15, "timing": 0.10, "workload": 0.15, "willingness": 0.10}',
        nullable=False,
    )
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    users = relationship("User", back_populates="organization")
    shifts = relationship("Shift", back_populates="organization")


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    # Roles: employee, employer, manager, admin
    role = Column(String(30), nullable=False, default="employee")
    organization_id = Column(Integer, ForeignKey("employer_organizations.id"), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    organization = relationship("EmployerOrganization", back_populates="users")
    profile = relationship("EmployeeProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    availability = relationship("EmployeeAvailability", back_populates="user", cascade="all, delete-orphan")
    skills = relationship("EmployeeSkill", back_populates="user", cascade="all, delete-orphan")
    assigned_shifts = relationship(
        "Shift", foreign_keys="Shift.assigned_employee_id", back_populates="assigned_employee"
    )
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")


class EmployeeProfile(Base):
    __tablename__ = "employee_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    phone = Column(String(30), default="")
    bio = Column(Text, default="")
    experience_years = Column(Float, default=1.0, nullable=False)
    hourly_rate = Column(Float, default=180.0, nullable=False)  # INR per hour
    preferred_shift_type = Column(String(30), default="any", nullable=False)  # morning, afternoon, evening, night, any
    willingness_score = Column(Float, default=0.85, nullable=False)  # 0.0 - 1.0
    max_weekly_hours = Column(Float, default=24.0, nullable=False)
    reliability_score = Column(Float, default=0.92, nullable=False)
    completed_shifts_count = Column(Integer, default=0, nullable=False)
    college_or_note = Column(String(150), default="")

    user = relationship("User", back_populates="profile")


class Skill(Base):
    __tablename__ = "skills"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(80), unique=True, nullable=False, index=True)
    category = Column(String(80), default="General")

    employee_skills = relationship("EmployeeSkill", back_populates="skill", cascade="all, delete-orphan")


class EmployeeSkill(Base):
    __tablename__ = "employee_skills"
    __table_args__ = (UniqueConstraint("user_id", "skill_id", name="uq_user_skill"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    skill_id = Column(Integer, ForeignKey("skills.id"), nullable=False)
    proficiency_level = Column(Integer, default=3, nullable=False)  # 1 to 5

    user = relationship("User", back_populates="skills")
    skill = relationship("Skill", back_populates="employee_skills")


class EmployeeAvailability(Base):
    __tablename__ = "employee_availability"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    day_of_week = Column(Integer, nullable=False)  # 0=Monday .. 6=Sunday
    start_time = Column(String(10), nullable=False)  # HH:MM
    end_time = Column(String(10), nullable=False)    # HH:MM
    is_available = Column(Boolean, default=True, nullable=False)

    user = relationship("User", back_populates="availability")


class Shift(Base):
    __tablename__ = "shifts"

    id = Column(Integer, primary_key=True, index=True)
    organization_id = Column(Integer, ForeignKey("employer_organizations.id"), nullable=False)
    title = Column(String(150), nullable=False)
    role_required = Column(String(100), nullable=False)
    required_skills_json = Column(Text, default="[]", nullable=False)
    shift_date = Column(Date, nullable=False, index=True)
    start_time = Column(String(10), nullable=False)  # HH:MM
    end_time = Column(String(10), nullable=False)    # HH:MM
    duration_hours = Column(Float, nullable=False)
    assigned_employee_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    # scheduled, exchange_requested, emergency_open, completed, cancelled
    status = Column(String(40), default="scheduled", nullable=False)
    is_emergency = Column(Boolean, default=False, nullable=False)
    notes = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    organization = relationship("EmployerOrganization", back_populates="shifts")
    assigned_employee = relationship("User", foreign_keys=[assigned_employee_id], back_populates="assigned_shifts")
    exchange_requests = relationship("ShiftExchangeRequest", back_populates="shift", cascade="all, delete-orphan")
    attendance_records = relationship("Attendance", back_populates="shift", cascade="all, delete-orphan")


class ShiftExchangeRequest(Base):
    __tablename__ = "shift_exchange_requests"

    id = Column(Integer, primary_key=True, index=True)
    shift_id = Column(Integer, ForeignKey("shifts.id"), nullable=False)
    requester_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    target_employee_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    reason = Column(Text, nullable=False)
    is_emergency = Column(Boolean, default=False, nullable=False)
    # pending_replacement, accepted_by_employee, approved, rejected, cancelled
    status = Column(String(40), default="pending_replacement", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    shift = relationship("Shift", back_populates="exchange_requests")
    requester = relationship("User", foreign_keys=[requester_id])
    target_employee = relationship("User", foreign_keys=[target_employee_id])
    recommendations = relationship(
        "AIMatchRecommendation", back_populates="exchange_request", cascade="all, delete-orphan"
    )
    approvals = relationship("Approval", back_populates="exchange_request", cascade="all, delete-orphan")


class AIMatchRecommendation(Base):
    __tablename__ = "ai_match_recommendations"

    id = Column(Integer, primary_key=True, index=True)
    exchange_request_id = Column(Integer, ForeignKey("shift_exchange_requests.id"), nullable=False)
    candidate_employee_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    suitability_score = Column(Float, nullable=False)
    rank = Column(Integer, nullable=False)
    score_breakdown_json = Column(Text, default="{}", nullable=False)
    reasons_json = Column(Text, default="[]", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    exchange_request = relationship("ShiftExchangeRequest", back_populates="recommendations")
    candidate_employee = relationship("User", foreign_keys=[candidate_employee_id])


class Approval(Base):
    __tablename__ = "approvals"

    id = Column(Integer, primary_key=True, index=True)
    exchange_request_id = Column(Integer, ForeignKey("shift_exchange_requests.id"), nullable=False)
    reviewer_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    decision = Column(String(30), nullable=False)  # approved, rejected
    comment = Column(Text, default="")
    decided_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    exchange_request = relationship("ShiftExchangeRequest", back_populates="approvals")
    reviewer = relationship("User", foreign_keys=[reviewer_id])


class Attendance(Base):
    __tablename__ = "attendance"

    id = Column(Integer, primary_key=True, index=True)
    shift_id = Column(Integer, ForeignKey("shifts.id"), nullable=False)
    employee_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    status = Column(String(30), default="pending", nullable=False)  # present, absent, late, excused, pending
    check_in_time = Column(String(20), default="")
    check_out_time = Column(String(20), default="")
    hours_worked = Column(Float, default=0.0, nullable=False)
    notes = Column(Text, default="")

    shift = relationship("Shift", back_populates="attendance_records")
    employee = relationship("User", foreign_keys=[employee_id])


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(150), nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String(30), default="info", nullable=False)  # info, exchange, emergency, approval, rejection
    is_read = Column(Boolean, default=False, nullable=False)
    related_request_id = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="notifications")


class ReportedIssue(Base):
    __tablename__ = "reported_issues"

    id = Column(Integer, primary_key=True, index=True)
    reporter_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(150), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(50), default="general", nullable=False)
    status = Column(String(30), default="open", nullable=False)  # open, in_review, resolved
    admin_notes = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    reporter = relationship("User", foreign_keys=[reporter_id])
