import json
from datetime import timedelta
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy.orm import Session

from .models import (
    AIMatchRecommendation,
    EmployeeAvailability,
    EmployeeProfile,
    EmployeeSkill,
    EmployerOrganization,
    Shift,
    ShiftExchangeRequest,
    User,
)

DEFAULT_WEIGHTS = {
    "availability": 0.25,
    "skills": 0.25,
    "experience": 0.15,
    "timing": 0.10,
    "workload": 0.15,
    "willingness": 0.10,
}


def time_to_minutes(t_str: str) -> int:
    parts = t_str.strip().split(":")
    return int(parts[0]) * 60 + int(parts[1])


def compute_duration_hours(start_time: str, end_time: str) -> float:
    start_m = time_to_minutes(start_time)
    end_m = time_to_minutes(end_time)
    if end_m <= start_m:
        end_m += 24 * 60
    return round((end_m - start_m) / 60.0, 2)


def get_shift_bucket(start_time: str) -> str:
    hour = int(start_time.split(":")[0])
    if hour < 12:
        return "morning"
    elif hour < 17:
        return "afternoon"
    elif hour < 21:
        return "evening"
    return "night"


def get_week_bounds(shift_date) -> Tuple[Any, Any]:
    start_of_week = shift_date - timedelta(days=shift_date.weekday())
    end_of_week = start_of_week + timedelta(days=6)
    return start_of_week, end_of_week


def get_employee_weekly_hours(db: Session, employee_id: int, shift_date, exclude_shift_id: Optional[int] = None) -> float:
    start_week, end_week = get_week_bounds(shift_date)
    q = db.query(Shift).filter(
        Shift.assigned_employee_id == employee_id,
        Shift.shift_date >= start_week,
        Shift.shift_date <= end_week,
        Shift.status.in_(["scheduled", "exchange_requested", "emergency_open", "completed"]),
    )
    if exclude_shift_id is not None:
        q = q.filter(Shift.id != exclude_shift_id)
    shifts = q.all()
    return round(sum(s.duration_hours for s in shifts), 2)


def check_shift_conflicts(
    db: Session,
    employee_id: int,
    target_shift: Shift,
    org_max_hours: float = 28.0,
) -> Dict[str, Any]:
    """
    Smart Conflict Detection:
    1. Overlapping shift on the same date
    2. Weekly working-hour limit exceeded
    3. Availability window check
    Returns dict with `has_conflict`, `reasons`, `weekly_hours_after`, `max_weekly_hours`, `availability_match`.
    """
    reasons: List[str] = []
    shift_start = time_to_minutes(target_shift.start_time)
    shift_end = time_to_minutes(target_shift.end_time)

    # 1. Check overlapping shifts on the same date
    same_day_shifts = (
        db.query(Shift)
        .filter(
            Shift.assigned_employee_id == employee_id,
            Shift.shift_date == target_shift.shift_date,
            Shift.id != target_shift.id,
            Shift.status.in_(["scheduled", "exchange_requested", "emergency_open", "completed"]),
        )
        .all()
    )
    for existing in same_day_shifts:
        ex_start = time_to_minutes(existing.start_time)
        ex_end = time_to_minutes(existing.end_time)
        if shift_start < ex_end and ex_start < shift_end:
            reasons.append(
                f"Overlaps with assigned shift '{existing.title}' ({existing.start_time}-{existing.end_time})"
            )

    # 2. Check weekly hour limits
    profile = db.query(EmployeeProfile).filter(EmployeeProfile.user_id == employee_id).first()
    emp_max = profile.max_weekly_hours if profile else 24.0
    effective_max = min(org_max_hours, emp_max)
    current_hours = get_employee_weekly_hours(db, employee_id, target_shift.shift_date, exclude_shift_id=target_shift.id)
    hours_after = round(current_hours + target_shift.duration_hours, 2)
    if hours_after > effective_max:
        reasons.append(f"Exceeds weekly limit ({hours_after}h > {effective_max}h max)")

    # 3. Check employee availability for day_of_week
    day_of_week = target_shift.shift_date.weekday()
    avail_slots = (
        db.query(EmployeeAvailability)
        .filter(
            EmployeeAvailability.user_id == employee_id,
            EmployeeAvailability.day_of_week == day_of_week,
            EmployeeAvailability.is_available == True,
        )
        .all()
    )
    availability_match = False
    availability_buffer_mins = 0
    for slot in avail_slots:
        av_start = time_to_minutes(slot.start_time)
        av_end = time_to_minutes(slot.end_time)
        if av_start <= shift_start and av_end >= shift_end:
            availability_match = True
            availability_buffer_mins = (shift_start - av_start) + (av_end - shift_end)
            break

    if not availability_match:
        reasons.append("Not marked available during this shift time window")

    return {
        "has_conflict": len(reasons) > 0,
        "reasons": reasons,
        "current_weekly_hours": current_hours,
        "weekly_hours_after": hours_after,
        "max_weekly_hours": effective_max,
        "availability_match": availability_match,
        "availability_buffer_mins": availability_buffer_mins,
    }


def _parse_weights(org: Optional[EmployerOrganization]) -> Dict[str, float]:
    weights = DEFAULT_WEIGHTS.copy()
    if org and org.ai_weights_json:
        try:
            loaded = json.loads(org.ai_weights_json)
            for k in weights:
                if k in loaded:
                    weights[k] = float(loaded[k])
        except Exception:
            pass
    total = sum(weights.values())
    if total <= 0:
        return DEFAULT_WEIGHTS.copy()
    return {k: v / total for k, v in weights.items()}


def compute_ai_recommendations(
    db: Session,
    exchange_request: ShiftExchangeRequest,
    top_k: int = 5,
    persist: bool = True,
) -> List[Dict[str, Any]]:
    """
    AI-Based Employee Matching Engine using Pandas, NumPy, and Scikit-learn cosine_similarity.
    Never recommends employees with overlapping shifts or failing essential eligibility.
    """
    shift: Shift = exchange_request.shift
    org = db.query(EmployerOrganization).filter(EmployerOrganization.id == shift.organization_id).first()
    org_max_hours = org.max_weekly_hours if org else 28.0
    weights = _parse_weights(org)

    try:
        required_skills = [s.strip().lower() for s in json.loads(shift.required_skills_json or "[]") if s.strip()]
    except Exception:
        required_skills = []

    candidates = (
        db.query(User)
        .filter(
            User.organization_id == shift.organization_id,
            User.role == "employee",
            User.is_active == True,
            User.id != exchange_request.requester_id,
        )
        .all()
    )

    shift_bucket = get_shift_bucket(shift.start_time)
    eligible_rows: List[Dict[str, Any]] = []

    for emp in candidates:
        conflict_info = check_shift_conflicts(db, emp.id, shift, org_max_hours=org_max_hours)
        if conflict_info["has_conflict"]:
            continue

        profile = emp.profile
        if not profile:
            continue

        # Skill matching via Scikit-learn cosine_similarity
        emp_skills_map: Dict[str, int] = {}
        for es in emp.skills:
            if es.skill:
                emp_skills_map[es.skill.name.strip().lower()] = es.proficiency_level

        matched_skills: List[str] = []
        if required_skills:
            req_vec = np.ones((1, len(required_skills)), dtype=float)
            emp_vec = np.array(
                [[emp_skills_map.get(sk, 0) / 5.0 for sk in required_skills]],
                dtype=float,
            )
            matched_skills = [sk for sk in required_skills if sk in emp_skills_map]
            # Essential eligibility: must have at least 1 required skill
            if len(matched_skills) == 0:
                continue
            cos_sim = float(cosine_similarity(req_vec, emp_vec)[0][0])
            coverage = len(matched_skills) / len(required_skills)
            skill_score = 0.65 * coverage + 0.35 * cos_sim
        else:
            skill_score = 0.85

        # Availability score (buffer bonus)
        buffer_bonus = min(conflict_info["availability_buffer_mins"] / 180.0, 0.15)
        availability_score = min(0.85 + buffer_bonus, 1.0)

        # Experience + reliability score
        exp_norm = min(profile.experience_years / 4.0, 1.0)
        experience_score = 0.6 * exp_norm + 0.4 * profile.reliability_score

        # Shift timing preference score
        if profile.preferred_shift_type in ("any", shift_bucket):
            timing_score = 1.0
        else:
            timing_score = 0.45

        # Workload fairness score (lower current hours -> higher score)
        max_h = conflict_info["max_weekly_hours"] or 24.0
        curr_h = conflict_info["current_weekly_hours"]
        workload_score = max(0.0, 1.0 - (curr_h / max_h))

        # Willingness score
        willingness_score = min(max(profile.willingness_score, 0.0), 1.0)
        if exchange_request.is_emergency and willingness_score >= 0.8:
            willingness_score = min(1.0, willingness_score + 0.08)

        reasons: List[str] = []
        if required_skills:
            pct = int(round((len(matched_skills) / len(required_skills)) * 100))
            reasons.append(f"{pct}% skill match ({', '.join(s.title() for s in matched_skills)})")
        reasons.append(f"Available on {shift.shift_date.strftime('%a')} ({shift.start_time}-{shift.end_time})")
        reasons.append(f"Balanced workload ({curr_h}h / {max_h}h this week)")
        if profile.preferred_shift_type == shift_bucket:
            reasons.append(f"Prefers {shift_bucket} shifts")
        if profile.reliability_score >= 0.9:
            reasons.append(f"High reliability ({int(round(profile.reliability_score * 100))}%)")
        if profile.experience_years >= 1.5:
            reasons.append(f"{profile.experience_years:.1f} yrs part-time experience")

        eligible_rows.append(
            {
                "candidate_employee_id": emp.id,
                "candidate_name": emp.full_name,
                "candidate_email": emp.email,
                "experience_years": profile.experience_years,
                "reliability_score": profile.reliability_score,
                "current_weekly_hours": curr_h,
                "max_weekly_hours": max_h,
                "matched_skills": [s.title() for s in matched_skills],
                "availability": availability_score,
                "skills": skill_score,
                "experience": experience_score,
                "timing": timing_score,
                "workload": workload_score,
                "willingness": willingness_score,
                "reasons": reasons,
            }
        )

    if not eligible_rows:
        if persist:
            db.query(AIMatchRecommendation).filter(
                AIMatchRecommendation.exchange_request_id == exchange_request.id
            ).delete()
            db.commit()
        return []

    df = pd.DataFrame(eligible_rows)
    feature_cols = ["availability", "skills", "experience", "timing", "workload", "willingness"]
    weight_vec = np.array([weights[c] for c in feature_cols], dtype=float)
    feature_matrix = df[feature_cols].to_numpy(dtype=float)
    df["suitability_score"] = np.round((feature_matrix @ weight_vec) * 100.0, 1)
    df = df.sort_values(by="suitability_score", ascending=False).head(top_k).reset_index(drop=True)

    results: List[Dict[str, Any]] = []
    if persist:
        db.query(AIMatchRecommendation).filter(
            AIMatchRecommendation.exchange_request_id == exchange_request.id
        ).delete()

    for idx, row in df.iterrows():
        rank = int(idx) + 1
        breakdown = {
            "availability": round(float(row["availability"]) * 100, 1),
            "skills": round(float(row["skills"]) * 100, 1),
            "experience": round(float(row["experience"]) * 100, 1),
            "timing": round(float(row["timing"]) * 100, 1),
            "workload": round(float(row["workload"]) * 100, 1),
            "willingness": round(float(row["willingness"]) * 100, 1),
        }
        rec_data = {
            "candidate_employee_id": int(row["candidate_employee_id"]),
            "candidate_name": row["candidate_name"],
            "candidate_email": row["candidate_email"],
            "suitability_score": float(row["suitability_score"]),
            "rank": rank,
            "experience_years": float(row["experience_years"]),
            "reliability_score": float(row["reliability_score"]),
            "current_weekly_hours": float(row["current_weekly_hours"]),
            "max_weekly_hours": float(row["max_weekly_hours"]),
            "matched_skills": list(row["matched_skills"]),
            "score_breakdown": breakdown,
            "reasons": list(row["reasons"]),
        }
        results.append(rec_data)

        if persist:
            db_rec = AIMatchRecommendation(
                exchange_request_id=exchange_request.id,
                candidate_employee_id=int(row["candidate_employee_id"]),
                suitability_score=float(row["suitability_score"]),
                rank=rank,
                score_breakdown_json=json.dumps(breakdown),
                reasons_json=json.dumps(list(row["reasons"])),
            )
            db.add(db_rec)

    if persist:
        db.commit()

    return results
