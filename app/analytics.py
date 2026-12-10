from datetime import date
from typing import Any, Dict, List, Optional

import pandas as pd
from sqlalchemy.orm import Session

from .ai_engine import get_employee_weekly_hours
from .models import (
    AIMatchRecommendation,
    EmployeeAvailability,
    Shift,
    ShiftExchangeRequest,
    User,
)

DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def compute_analytics(db: Session, organization_id: Optional[int] = None) -> Dict[str, Any]:
    shift_q = db.query(Shift)
    req_q = db.query(ShiftExchangeRequest).join(Shift)
    emp_q = db.query(User).filter(User.role == "employee", User.is_active == True)

    if organization_id is not None:
        shift_q = shift_q.filter(Shift.organization_id == organization_id)
        req_q = req_q.filter(Shift.organization_id == organization_id)
        emp_q = emp_q.filter(User.organization_id == organization_id)

    shifts = shift_q.all()
    requests = req_q.all()
    employees = emp_q.all()

    total_shifts = len(shifts)
    total_requests = len(requests)
    approved_count = sum(1 for r in requests if r.status == "approved")
    rejected_count = sum(1 for r in requests if r.status == "rejected")
    pending_count = sum(1 for r in requests if r.status in ("pending_replacement", "accepted_by_employee"))
    emergency_count = sum(1 for r in requests if r.is_emergency)

    decided = approved_count + rejected_count
    success_rate = round((approved_count / decided) * 100.0, 1) if decided > 0 else 100.0

    # Avg AI match score
    rec_q = db.query(AIMatchRecommendation)
    if organization_id is not None:
        rec_q = rec_q.join(ShiftExchangeRequest).join(Shift).filter(Shift.organization_id == organization_id)
    recs = rec_q.all()
    avg_ai_score = round(sum(r.suitability_score for r in recs) / len(recs), 1) if recs else 0.0

    # 1. Most frequently exchanged shifts (by role_required)
    if requests:
        req_df = pd.DataFrame(
            [{"role": r.shift.role_required, "title": r.shift.title} for r in requests if r.shift]
        )
        role_counts = req_df["role"].value_counts().reset_index()
        role_counts.columns = ["role", "count"]
        most_exchanged_shifts = role_counts.to_dict(orient="records")
    else:
        most_exchanged_shifts = []

    # 2. Employee availability statistics (Mon-Sun)
    emp_ids = [e.id for e in employees]
    availability_by_day: List[Dict[str, Any]] = []
    for d_idx, d_name in enumerate(DAY_NAMES):
        if emp_ids:
            avail_users = (
                db.query(EmployeeAvailability.user_id)
                .filter(
                    EmployeeAvailability.user_id.in_(emp_ids),
                    EmployeeAvailability.day_of_week == d_idx,
                    EmployeeAvailability.is_available == True,
                )
                .distinct()
                .count()
            )
        else:
            avail_users = 0
        availability_by_day.append(
            {
                "day": d_name,
                "available_employees": avail_users,
                "total_employees": len(employees),
            }
        )

    # 3. Employee workload distribution (current week)
    today = date.today()
    workload_distribution: List[Dict[str, Any]] = []
    for emp in employees:
        hrs = get_employee_weekly_hours(db, emp.id, today)
        max_h = emp.profile.max_weekly_hours if emp.profile else 24.0
        workload_distribution.append(
            {
                "name": emp.full_name.split(" ")[0],
                "full_name": emp.full_name,
                "scheduled_hours": hrs,
                "max_hours": max_h,
                "utilization_pct": round((hrs / max_h) * 100.0, 1) if max_h > 0 else 0.0,
            }
        )

    # 4. Exchange status breakdown
    exchange_status_breakdown = [
        {"name": "Approved", "value": approved_count, "color": "#10B981"},
        {"name": "Pending", "value": pending_count, "color": "#F59E0B"},
        {"name": "Rejected", "value": rejected_count, "color": "#EF4444"},
    ]

    # 5. Staffing shortages (unassigned or emergency/pending shifts)
    shortages = [
        {
            "shift_id": s.id,
            "title": s.title,
            "role_required": s.role_required,
            "shift_date": s.shift_date.isoformat(),
            "time": f"{s.start_time}-{s.end_time}",
            "status": s.status,
            "is_emergency": s.is_emergency,
        }
        for s in shifts
        if s.assigned_employee_id is None or s.status in ("emergency_open", "exchange_requested")
    ]

    return {
        "summary": {
            "total_shifts": total_shifts,
            "total_employees": len(employees),
            "total_requests": total_requests,
            "pending_requests": pending_count,
            "approved_requests": approved_count,
            "emergency_requests": emergency_count,
            "replacement_success_rate": success_rate,
            "avg_ai_match_score": avg_ai_score,
            "shortage_count": len(shortages),
        },
        "most_exchanged_shifts": most_exchanged_shifts,
        "availability_by_day": availability_by_day,
        "workload_distribution": workload_distribution,
        "exchange_status_breakdown": exchange_status_breakdown,
        "staffing_shortages": shortages,
    }
