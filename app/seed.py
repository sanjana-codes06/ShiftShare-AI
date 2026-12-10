import json
from datetime import date, datetime, timedelta
from sqlalchemy.orm import Session

from .ai_engine import compute_ai_recommendations, compute_duration_hours
from .auth import hash_password
from .models import (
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

DEMO_PASSWORD = "ShiftShare@2026"


def seed_database(db: Session) -> None:
    if db.query(User).count() > 0:
        return

    pwd_hash = hash_password(DEMO_PASSWORD)

    # 1. Organizations (2 Employers)
    org1 = EmployerOrganization(
        name="Chai & Brew Bistro",
        industry="Cafe & Restaurant",
        location="Indiranagar, Bengaluru",
        max_weekly_hours=28.0,
        is_verified=True,
    )
    org2 = EmployerOrganization(
        name="FreshMart Superstore",
        industry="Retail & Supermarket",
        location="Bandra West, Mumbai",
        max_weekly_hours=26.0,
        is_verified=True,
    )
    org3 = EmployerOrganization(
        name="SpiceRoute Kitchen",
        industry="Restaurant",
        location="Koramangala, Bengaluru",
        max_weekly_hours=28.0,
        is_verified=False,  # Pending admin verification for demo
    )
    db.add_all([org1, org2, org3])
    db.flush()

    # 2. Admin User
    admin = User(
        full_name="Vikramaditya Rao",
        email="admin@shiftshare.ai",
        password_hash=pwd_hash,
        role="admin",
        organization_id=None,
        is_active=True,
    )
    db.add(admin)

    # 3. Employers (2) & Managers (3)
    emp_owner1 = User(
        full_name="Rajeshwari Menon",
        email="rajeshwari@chaibrew.in",
        password_hash=pwd_hash,
        role="employer",
        organization_id=org1.id,
    )
    emp_owner2 = User(
        full_name="Suresh Agarwal",
        email="suresh@freshmart.in",
        password_hash=pwd_hash,
        role="employer",
        organization_id=org2.id,
    )
    mgr1 = User(
        full_name="Nikhil Kapoor",
        email="nikhil.mgr@chaibrew.in",
        password_hash=pwd_hash,
        role="manager",
        organization_id=org1.id,
    )
    mgr2 = User(
        full_name="Priya Subramanian",
        email="priya.mgr@chaibrew.in",
        password_hash=pwd_hash,
        role="manager",
        organization_id=org1.id,
    )
    mgr3 = User(
        full_name="Karan Malhotra",
        email="karan.mgr@freshmart.in",
        password_hash=pwd_hash,
        role="manager",
        organization_id=org2.id,
    )
    db.add_all([emp_owner1, emp_owner2, mgr1, mgr2, mgr3])
    db.flush()

    # 4. Skills
    skill_specs = [
        ("Barista", "Cafe"),
        ("Espresso Prep", "Cafe"),
        ("POS Billing", "Operations"),
        ("Customer Service", "Service"),
        ("Table Service", "Restaurant"),
        ("Kitchen Prep", "Restaurant"),
        ("Cashier", "Retail"),
        ("Inventory Stocking", "Retail"),
        ("Order Packing", "Operations"),
        ("Floor Assistance", "Retail"),
    ]
    skills_map = {}
    for s_name, s_cat in skill_specs:
        sk = Skill(name=s_name, category=s_cat)
        db.add(sk)
        skills_map[s_name] = sk
    db.flush()

    # 5. 15 Part-Time Employees (9 at Chai & Brew Bistro, 6 at FreshMart Superstore)
    employee_specs = [
        # Org 1: Chai & Brew Bistro (9 employees)
        ("Aarav Sharma", "aarav@shiftshare.ai", org1.id, 1.8, 200, "morning", 0.92, 0.96, 18, "B.Tech CSE, 3rd Year",
         [("Barista", 5), ("Espresso Prep", 5), ("POS Billing", 4), ("Customer Service", 4)],
         [(0, "08:00", "16:00"), (1, "08:00", "16:00"), (2, "08:00", "16:00"), (4, "08:00", "20:00"), (5, "08:00", "22:00"), (6, "09:00", "21:00")]),
        ("Diya Nair", "diya@shiftshare.ai", org1.id, 2.5, 220, "afternoon", 0.95, 0.98, 24, "BBA Finance, 2nd Year",
         [("Barista", 5), ("Customer Service", 5), ("POS Billing", 5), ("Table Service", 4)],
         [(0, "12:00", "22:00"), (1, "12:00", "22:00"), (2, "09:00", "21:00"), (3, "12:00", "22:00"), (5, "08:00", "22:00"), (6, "08:00", "22:00")]),
        ("Rohan Verma", "rohan@shiftshare.ai", org1.id, 1.2, 185, "evening", 0.88, 0.91, 14, "B.Com Honours",
         [("Table Service", 4), ("Customer Service", 4), ("Kitchen Prep", 3), ("POS Billing", 3)],
         [(0, "14:00", "22:00"), (1, "14:00", "22:00"), (3, "14:00", "22:00"), (4, "12:00", "22:00"), (5, "10:00", "22:00"), (6, "10:00", "22:00")]),
        ("Ananya Iyer", "ananya@shiftshare.ai", org1.id, 3.0, 240, "morning", 0.90, 0.97, 32, "M.Sc Data Science",
         [("Barista", 5), ("Espresso Prep", 5), ("Kitchen Prep", 4), ("Customer Service", 5)],
         [(0, "07:00", "18:00"), (2, "07:00", "18:00"), (3, "07:00", "20:00"), (4, "08:00", "22:00"), (5, "08:00", "20:00")]),
        ("Kabir Patel", "kabir@shiftshare.ai", org1.id, 0.8, 175, "any", 0.94, 0.89, 9, "BCA 1st Year",
         [("Kitchen Prep", 4), ("Order Packing", 4), ("Table Service", 3), ("POS Billing", 3)],
         [(1, "08:00", "22:00"), (2, "08:00", "22:00"), (3, "08:00", "22:00"), (4, "08:00", "22:00"), (5, "08:00", "22:00"), (6, "08:00", "22:00")]),
        ("Meera Krishnan", "meera@shiftshare.ai", org1.id, 2.0, 210, "afternoon", 0.85, 0.94, 21, "B.Des Product Design",
         [("Barista", 4), ("Espresso Prep", 4), ("POS Billing", 4), ("Order Packing", 4)],
         [(0, "10:00", "20:00"), (1, "10:00", "20:00"), (3, "10:00", "22:00"), (4, "12:00", "22:00"), (6, "09:00", "21:00")]),
        ("Vivaan Deshmukh", "vivaan@shiftshare.ai", org1.id, 1.5, 195, "evening", 0.91, 0.93, 16, "B.Tech IT",
         [("POS Billing", 5), ("Customer Service", 4), ("Table Service", 4), ("Barista", 3)],
         [(0, "13:00", "22:00"), (2, "13:00", "22:00"), (3, "13:00", "22:00"), (4, "10:00", "22:00"), (5, "08:00", "22:00"), (6, "08:00", "22:00")]),
        ("Ishita Joshi", "ishita@shiftshare.ai", org1.id, 2.2, 215, "morning", 0.82, 0.95, 22, "BA Economics",
         [("Customer Service", 5), ("Table Service", 5), ("POS Billing", 4), ("Barista", 4)],
         [(0, "08:00", "18:00"), (1, "08:00", "18:00"), (2, "08:00", "18:00"), (4, "08:00", "18:00"), (5, "09:00", "21:00")]),
        ("Aditya Kulkarni", "aditya@shiftshare.ai", org1.id, 1.0, 180, "any", 0.89, 0.90, 11, "B.Sc Physics",
         [("Kitchen Prep", 5), ("Order Packing", 4), ("Barista", 3), ("Customer Service", 3)],
         [(0, "08:00", "22:00"), (1, "08:00", "22:00"), (3, "08:00", "22:00"), (5, "08:00", "22:00"), (6, "08:00", "22:00")]),

        # Org 2: FreshMart Superstore (6 employees)
        ("Sneha Reddy", "sneha@shiftshare.ai", org2.id, 2.4, 210, "morning", 0.93, 0.97, 25, "B.Com Accounting",
         [("Cashier", 5), ("POS Billing", 5), ("Customer Service", 4), ("Floor Assistance", 4)],
         [(0, "08:00", "18:00"), (1, "08:00", "18:00"), (2, "08:00", "18:00"), (4, "08:00", "20:00"), (5, "08:00", "20:00")]),
        ("Arjun Menon", "arjun@shiftshare.ai", org2.id, 1.6, 190, "afternoon", 0.90, 0.92, 17, "BMS Marketing",
         [("Inventory Stocking", 5), ("Order Packing", 4), ("Floor Assistance", 4), ("Cashier", 3)],
         [(0, "12:00", "22:00"), (1, "12:00", "22:00"), (2, "12:00", "22:00"), (3, "10:00", "22:00"), (5, "10:00", "22:00"), (6, "10:00", "22:00")]),
        ("Kavya Rao", "kavya@shiftshare.ai", org2.id, 2.8, 225, "any", 0.96, 0.98, 28, "MBA Part-time",
         [("Cashier", 5), ("POS Billing", 5), ("Customer Service", 5), ("Inventory Stocking", 4)],
         [(0, "08:00", "22:00"), (2, "08:00", "22:00"), (3, "08:00", "22:00"), (4, "08:00", "22:00"), (6, "08:00", "22:00")]),
        ("Siddharth Gupta", "siddharth@shiftshare.ai", org2.id, 1.1, 180, "evening", 0.87, 0.89, 12, "B.Sc Computer Science",
         [("Order Packing", 5), ("Inventory Stocking", 4), ("Floor Assistance", 4), ("POS Billing", 3)],
         [(1, "14:00", "22:00"), (2, "14:00", "22:00"), (3, "14:00", "22:00"), (4, "14:00", "22:00"), (5, "09:00", "22:00"), (6, "09:00", "22:00")]),
        ("Pooja Hegde", "pooja@shiftshare.ai", org2.id, 1.9, 200, "morning", 0.86, 0.94, 19, "BA Psychology",
         [("Customer Service", 5), ("Floor Assistance", 5), ("Cashier", 4), ("Order Packing", 4)],
         [(0, "08:00", "17:00"), (1, "08:00", "17:00"), (3, "08:00", "17:00"), (4, "08:00", "17:00"), (5, "08:00", "20:00"), (6, "08:00", "20:00")]),
        ("Pranav Bhat", "pranav@shiftshare.ai", org2.id, 1.4, 185, "afternoon", 0.91, 0.93, 15, "B.Tech Mechanical",
         [("Inventory Stocking", 4), ("Cashier", 4), ("POS Billing", 4), ("Order Packing", 4)],
         [(0, "11:00", "21:00"), (1, "11:00", "21:00"), (2, "11:00", "21:00"), (4, "11:00", "21:00"), (5, "10:00", "22:00"), (6, "10:00", "22:00")]),
    ]

    emp_users = []
    for name, email, org_id, exp, rate, pref, will, rel, comp_cnt, note, sks, avails in employee_specs:
        u = User(
            full_name=name,
            email=email,
            password_hash=pwd_hash,
            role="employee",
            organization_id=org_id,
            is_active=True,
        )
        db.add(u)
        db.flush()

        prof = EmployeeProfile(
            user_id=u.id,
            phone=f"+91 98{10000000 + u.id * 12345}",
            bio=f"Dedicated part-time team member with {exp} yrs experience.",
            experience_years=exp,
            hourly_rate=rate,
            preferred_shift_type=pref,
            willingness_score=will,
            max_weekly_hours=24.0,
            reliability_score=rel,
            completed_shifts_count=comp_cnt,
            college_or_note=note,
        )
        db.add(prof)

        for sk_name, prof_lvl in sks:
            db.add(EmployeeSkill(user_id=u.id, skill_id=skills_map[sk_name].id, proficiency_level=prof_lvl))

        for day_idx, st, en in avails:
            db.add(EmployeeAvailability(user_id=u.id, day_of_week=day_idx, start_time=st, end_time=en, is_available=True))

        emp_users.append(u)

    db.flush()

    # 6. 22 Sample Shifts around today
    today = date.today()
    # Org 1 employees: indices 0..8; Org 2 employees: indices 9..14
    shift_specs = [
        # Past completed shifts (for attendance & analytics)
        (org1.id, "Morning Espresso Bar", "Barista", ["Barista", "Espresso Prep"], today - timedelta(days=3), "08:00", "13:00", emp_users[0].id, mgr1.id, "completed", False),
        (org1.id, "Afternoon Cafe Counter", "Barista", ["Barista", "POS Billing"], today - timedelta(days=2), "13:00", "18:00", emp_users[1].id, mgr1.id, "completed", False),
        (org1.id, "Evening Bistro Service", "Server", ["Table Service", "Customer Service"], today - timedelta(days=2), "17:00", "21:30", emp_users[2].id, mgr2.id, "completed", False),
        (org1.id, "Kitchen Prep Morning", "Kitchen Assistant", ["Kitchen Prep", "Order Packing"], today - timedelta(days=1), "09:00", "14:00", emp_users[4].id, mgr1.id, "completed", False),
        (org2.id, "Supermarket Morning Cashier", "Cashier", ["Cashier", "POS Billing"], today - timedelta(days=2), "09:00", "14:00", emp_users[9].id, mgr3.id, "completed", False),
        (org2.id, "Aisle Inventory Restock", "Stock Associate", ["Inventory Stocking", "Floor Assistance"], today - timedelta(days=1), "13:00", "18:00", emp_users[10].id, mgr3.id, "completed", False),

        # Upcoming / Current week shifts (Org 1)
        (org1.id, "Morning Barista Rush", "Barista", ["Barista", "Espresso Prep", "POS Billing"], today, "08:30", "13:30", emp_users[0].id, mgr1.id, "exchange_requested", False),
        (org1.id, "Midday Cafe & POS", "Barista", ["Barista", "Customer Service"], today, "13:00", "18:00", emp_users[5].id, mgr1.id, "scheduled", False),
        (org1.id, "Evening Dine-In Service", "Server", ["Table Service", "Customer Service"], today + timedelta(days=1), "16:00", "21:00", emp_users[2].id, mgr2.id, "emergency_open", True),
        (org1.id, "Morning Pastry & Brew", "Barista", ["Barista", "Espresso Prep"], today + timedelta(days=1), "08:00", "13:00", emp_users[3].id, mgr1.id, "scheduled", False),
        (org1.id, "Afternoon Kitchen & Packing", "Kitchen Assistant", ["Kitchen Prep", "Order Packing"], today + timedelta(days=2), "12:00", "17:00", emp_users[8].id, mgr2.id, "scheduled", False),
        (org1.id, "Weekend Brunch Barista", "Barista", ["Barista", "POS Billing"], today + timedelta(days=3), "09:00", "14:00", emp_users[1].id, mgr1.id, "exchange_requested", False),
        (org1.id, "Evening Espresso & Counter", "Barista", ["Barista", "POS Billing", "Customer Service"], today + timedelta(days=3), "16:00", "21:00", emp_users[6].id, mgr1.id, "scheduled", False),
        (org1.id, "Morning Floor & Service", "Server", ["Customer Service", "Table Service"], today + timedelta(days=4), "09:00", "14:00", emp_users[7].id, mgr2.id, "scheduled", False),
        (org1.id, "Afternoon Prep Shift", "Kitchen Assistant", ["Kitchen Prep", "Order Packing"], today + timedelta(days=5), "13:00", "18:00", emp_users[4].id, mgr2.id, "scheduled", False),
        (org1.id, "Sunday Rush Barista", "Barista", ["Barista", "Espresso Prep"], today + timedelta(days=6), "10:00", "15:00", emp_users[0].id, mgr1.id, "scheduled", False),

        # Upcoming / Current week shifts (Org 2)
        (org2.id, "Express Checkout Counter", "Cashier", ["Cashier", "POS Billing"], today, "09:00", "14:00", emp_users[9].id, mgr3.id, "scheduled", False),
        (org2.id, "Evening Grocery Packing", "Packer", ["Order Packing", "Inventory Stocking"], today + timedelta(days=1), "15:00", "20:00", emp_users[12].id, mgr3.id, "exchange_requested", False),
        (org2.id, "Morning Customer Desk", "Associate", ["Customer Service", "Floor Assistance"], today + timedelta(days=2), "09:00", "14:00", emp_users[13].id, mgr3.id, "scheduled", False),
        (org2.id, "Afternoon Billing & Stock", "Cashier", ["Cashier", "Inventory Stocking"], today + timedelta(days=3), "13:00", "18:00", emp_users[14].id, mgr3.id, "scheduled", False),
        (org2.id, "Weekend Supermarket Rush", "Cashier", ["Cashier", "POS Billing", "Customer Service"], today + timedelta(days=4), "10:00", "16:00", emp_users[11].id, mgr3.id, "scheduled", False),
        (org2.id, "Evening Shelf Restocking", "Stock Associate", ["Inventory Stocking", "Floor Assistance"], today + timedelta(days=5), "14:00", "19:00", emp_users[10].id, mgr3.id, "scheduled", False),
    ]

    shifts = []
    for org_id, title, role_req, req_sk, s_date, st, en, emp_id, creator_id, status, is_emg in shift_specs:
        dur = compute_duration_hours(st, en)
        sh = Shift(
            organization_id=org_id,
            title=title,
            role_required=role_req,
            required_skills_json=json.dumps(req_sk),
            shift_date=s_date,
            start_time=st,
            end_time=en,
            duration_hours=dur,
            assigned_employee_id=emp_id,
            created_by_id=creator_id,
            status=status,
            is_emergency=is_emg,
            notes="Standard scheduled part-time shift",
        )
        db.add(sh)
        shifts.append(sh)

    db.flush()

    # 7. Attendance records for completed shifts
    for sh in shifts:
        if sh.status == "completed" and sh.assigned_employee_id:
            db.add(
                Attendance(
                    shift_id=sh.id,
                    employee_id=sh.assigned_employee_id,
                    status="present",
                    check_in_time=sh.start_time,
                    check_out_time=sh.end_time,
                    hours_worked=sh.duration_hours,
                    notes="Completed on time",
                )
            )
        elif sh.status == "scheduled" and sh.assigned_employee_id:
            db.add(
                Attendance(
                    shift_id=sh.id,
                    employee_id=sh.assigned_employee_id,
                    status="pending",
                )
            )

    # 8. Exchange Requests (Pending, Emergency, Accepted-by-Employee, Approved, Rejected)
    # Request 1: Aarav's Morning Barista Rush (index 6) - pending_replacement
    req1 = ShiftExchangeRequest(
        shift_id=shifts[6].id,
        requester_id=emp_users[0].id,
        reason="University internal assessment exam in the morning.",
        is_emergency=False,
        status="pending_replacement",
    )
    # Request 2: Rohan's Evening Dine-In Service (index 8) - Emergency!
    req2 = ShiftExchangeRequest(
        shift_id=shifts[8].id,
        requester_id=emp_users[2].id,
        reason="Sudden family medical emergency, need urgent replacement.",
        is_emergency=True,
        status="pending_replacement",
    )
    # Request 3: Diya's Weekend Brunch Barista (index 11) - accepted_by_employee (waiting manager approval)
    req3 = ShiftExchangeRequest(
        shift_id=shifts[11].id,
        requester_id=emp_users[1].id,
        target_employee_id=emp_users[3].id,  # Ananya accepted
        reason="Attending out-of-town sister's convocation ceremony.",
        is_emergency=False,
        status="accepted_by_employee",
    )
    # Request 4: Siddharth's Evening Grocery Packing (index 17) - pending_replacement
    req4 = ShiftExchangeRequest(
        shift_id=shifts[17].id,
        requester_id=emp_users[12].id,
        reason="College project viva scheduled until 17:30.",
        is_emergency=False,
        status="pending_replacement",
    )
    # Request 5: Historical Approved Request on completed shift (index 1)
    req5 = ShiftExchangeRequest(
        shift_id=shifts[1].id,
        requester_id=emp_users[5].id,
        target_employee_id=emp_users[1].id,
        reason="Dental appointment conflict.",
        is_emergency=False,
        status="approved",
    )
    # Request 6: Historical Rejected Request on completed shift (index 0)
    req6 = ShiftExchangeRequest(
        shift_id=shifts[0].id,
        requester_id=emp_users[0].id,
        target_employee_id=emp_users[4].id,
        reason="Personal errand.",
        is_emergency=False,
        status="rejected",
    )
    db.add_all([req1, req2, req3, req4, req5, req6])
    db.flush()

    # Approvals for historical requests
    db.add(Approval(exchange_request_id=req5.id, reviewer_id=mgr1.id, decision="approved", comment="Approved. Diya has 5/5 Barista & POS skills."))
    db.add(Approval(exchange_request_id=req6.id, reviewer_id=mgr1.id, decision="rejected", comment="Peak morning rush requires certified Espresso Prep."))
    db.flush()

    # Run real AI matching on active requests
    for r in [req1, req2, req3, req4]:
        compute_ai_recommendations(db, r, top_k=5, persist=True)

    # 9. Notifications
    db.add_all([
        Notification(
            user_id=emp_users[3].id,
            title="AI Match: Morning Barista Rush",
            message="You are a top AI match (90%+) to cover Aarav Sharma's Morning Barista Rush shift.",
            type="exchange",
            related_request_id=req1.id,
        ),
        Notification(
            user_id=emp_users[6].id,
            title="EMERGENCY: Evening Dine-In Service",
            message="Urgent replacement needed for Rohan Verma's Evening Dine-In Service tomorrow 16:00-21:00.",
            type="emergency",
            related_request_id=req2.id,
        ),
        Notification(
            user_id=mgr1.id,
            title="Approval Needed: Weekend Brunch Barista",
            message="Ananya Iyer accepted Diya Nair's shift exchange request. Please review and approve.",
            type="approval",
            related_request_id=req3.id,
        ),
        Notification(
            user_id=emp_users[1].id,
            title="Shift Exchange Accepted",
            message="Ananya Iyer has accepted your Weekend Brunch Barista shift. Awaiting manager approval.",
            type="info",
            related_request_id=req3.id,
        ),
    ])

    # 10. Reported Issues for Admin Dashboard
    db.add_all([
        ReportedIssue(
            reporter_id=emp_users[0].id,
            title="Weekly hour cap display delay",
            description="After completing an extra weekend shift, the weekly total took a few minutes to refresh.",
            category="ui_bug",
            status="resolved",
            admin_notes="Resolved in v1.0 schedule sync.",
        ),
        ReportedIssue(
            reporter_id=mgr3.id,
            title="Requesting 30-hour seasonal cap option",
            description="During festive sale weeks, FreshMart would like to raise the org weekly cap to 30 hours.",
            category="feature_request",
            status="open",
            admin_notes="",
        ),
    ])

    db.commit()
