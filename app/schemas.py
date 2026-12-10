from datetime import date, datetime
from typing import Dict, List, Optional
from pydantic import BaseModel, EmailStr, Field


# --- Auth & User Schemas ---
class UserRegister(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=100)
    role: str = Field(default="employee")  # employee, employer, manager
    organization_id: Optional[int] = None
    organization_name: Optional[str] = None
    industry: Optional[str] = "Cafe & Retail"
    location: Optional[str] = "Bengaluru"


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: int
    full_name: str
    email: str
    role: str
    organization_id: Optional[int] = None
    organization_name: Optional[str] = None
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Profile, Skills, Availability ---
class SkillItem(BaseModel):
    name: str
    proficiency_level: int = Field(default=3, ge=1, le=5)


class AvailabilitySlotIn(BaseModel):
    day_of_week: int = Field(..., ge=0, le=6)
    start_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    end_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    is_available: bool = True


class EmployeeProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    bio: Optional[str] = None
    experience_years: Optional[float] = Field(default=None, ge=0, le=50)
    hourly_rate: Optional[float] = Field(default=None, ge=50, le=5000)
    preferred_shift_type: Optional[str] = None
    willingness_score: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    max_weekly_hours: Optional[float] = Field(default=None, ge=4, le=48)
    college_or_note: Optional[str] = None
    skills: Optional[List[SkillItem]] = None


# --- Shifts ---
class ShiftCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=150)
    role_required: str = Field(..., min_length=2, max_length=100)
    required_skills: List[str] = Field(default_factory=list)
    shift_date: date
    start_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    end_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    assigned_employee_id: Optional[int] = None
    notes: str = ""


class ShiftUpdate(BaseModel):
    title: Optional[str] = None
    role_required: Optional[str] = None
    required_skills: Optional[List[str]] = None
    shift_date: Optional[date] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    assigned_employee_id: Optional[int] = None
    status: Optional[str] = None
    notes: Optional[str] = None


# --- Shift Exchange & AI ---
class ExchangeRequestCreate(BaseModel):
    shift_id: int
    reason: str = Field(..., min_length=3, max_length=500)
    is_emergency: bool = False


class ApprovalDecision(BaseModel):
    decision: str = Field(..., pattern=r"^(approved|rejected)$")
    comment: str = ""


class AIWeightsUpdate(BaseModel):
    availability: float = Field(..., ge=0.0, le=1.0)
    skills: float = Field(..., ge=0.0, le=1.0)
    experience: float = Field(..., ge=0.0, le=1.0)
    timing: float = Field(..., ge=0.0, le=1.0)
    workload: float = Field(..., ge=0.0, le=1.0)
    willingness: float = Field(..., ge=0.0, le=1.0)


class OrganizationSettingsUpdate(BaseModel):
    max_weekly_hours: Optional[float] = Field(default=None, ge=8, le=48)
    ai_weights: Optional[AIWeightsUpdate] = None


# --- Attendance ---
class AttendanceUpdate(BaseModel):
    status: str = Field(..., pattern=r"^(present|absent|late|excused|pending)$")
    check_in_time: str = ""
    check_out_time: str = ""
    hours_worked: float = Field(default=0.0, ge=0, le=24)
    notes: str = ""


# --- Issues ---
class IssueCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=150)
    description: str = Field(..., min_length=5, max_length=1000)
    category: str = "general"


class IssueUpdate(BaseModel):
    status: str = Field(..., pattern=r"^(open|in_review|resolved)$")
    admin_notes: str = ""
