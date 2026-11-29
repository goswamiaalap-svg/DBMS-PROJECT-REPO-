import os
import datetime
from decimal import Decimal
from flask import Flask, jsonify, request, send_from_directory
import mysql.connector
from mysql.connector import Error, errorcode

# Point static folder directly to ../frontend so Flask can serve plain frontend
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.abspath(os.path.join(CURRENT_DIR, "..", "frontend"))

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path="")

# Load configurations from environment variables
DB_CONFIG = {
    "host": os.environ.get("DB_HOST", "localhost"),
    "port": int(os.environ.get("DB_PORT", 3306)),
    "user": os.environ.get("DB_USER", "root"),
    "password": os.environ.get("DB_PASSWORD", ""),
    "database": os.environ.get("DB_NAME", "jklu_gym"),
    "autocommit": False
}

# ============================================================================
# DATABASE CONNECTION POOLING (Reusable across serverless invocations)
# ============================================================================
_pool = None

def get_db_connection():
    """Returns a connection from a module-level reused MySQL connection pool."""
    global _pool
    cfg = dict(DB_CONFIG)
    if cfg["port"] != 3306 or "tidbcloud.com" in cfg["host"]:
        cfg["ssl_verify_cert"] = False
        cfg["ssl_disabled"] = False
    
    for attempt in range(2):
        try:
            if _pool is None:
                _pool = mysql.connector.pooling.MySQLConnectionPool(
                    pool_name="jklu_gym_pool",
                    pool_size=5,
                    pool_reset_session=True,
                    connection_timeout=8,
                    **cfg
                )
            conn = _pool.get_connection()
            if conn.is_connected():
                return conn
        except Error as err:
            _pool = None
            if attempt == 1:
                raise err
    return mysql.connector.connect(**cfg)

def serialize_row(val):
    """Serialize dates, times, and Decimals for JSON serialization."""
    if isinstance(val, (datetime.date, datetime.datetime)):
        return val.isoformat()
    elif isinstance(val, datetime.time):
        return val.strftime("%H:%M:%S")
    elif isinstance(val, datetime.timedelta):
        total_seconds = int(val.total_seconds())
        hours = total_seconds // 3600
        minutes = (total_seconds % 3600) // 60
        seconds = total_seconds % 60
        return f"{hours:02d}:{minutes:02d}:{seconds:02d}"
    elif isinstance(val, Decimal):
        return float(val)
    return val

def format_cursor_data(cursor):
    """Convert cursor results with column headers into dictionary rows."""
    columns = [col[0] for col in cursor.description]
    rows = cursor.fetchall()
    results = []
    for row in rows:
        record = {}
        for col_name, col_val in zip(columns, row):
            record[col_name] = serialize_row(col_val)
        results.append(record)
    return results

# ============================================================================
# STATIC FRONTEND ROUTES
# ============================================================================
@app.route("/")
def serve_dashboard():
    return send_from_directory(FRONTEND_DIR, "index.html")

@app.route("/<path:filename>")
def serve_pages(filename):
    if os.path.exists(os.path.join(FRONTEND_DIR, filename)):
        return send_from_directory(FRONTEND_DIR, filename)
    return jsonify({"error": "Resource not found"}), 404

# ============================================================================
# API ROUTES: SYSTEM & HEALTH
# ============================================================================
@app.route("/api/health", methods=["GET"])
def health_check():
    db_status = "Disconnected"
    try:
        conn = get_db_connection()
        if conn.is_connected():
            db_status = "Connected to MySQL"
            conn.close()
    except Exception as e:
        db_status = f"Connection failed: {str(e)}"

    return jsonify({
        "status": "UP",
        "timestamp": datetime.datetime.now().isoformat(),
        "database": db_status
    }), 200

# ============================================================================
# API ROUTES: DASHBOARD & KPIS
# ============================================================================
@app.route("/api/dashboard/kpis", methods=["GET"])
def get_kpis():
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        query = """
            SELECT 
                (SELECT COUNT(*) FROM MEMBER) AS total_members,
                (SELECT COUNT(*) FROM MEMBER WHERE Status = 'Active') AS active_members,
                (SELECT COUNT(*) FROM COACH) AS total_coaches,
                (SELECT COUNT(*) FROM EQUIPMENT) AS total_equipment,
                (SELECT COUNT(*) FROM ATTENDANCE WHERE Attendance_Date = CURDATE()) AS checkins_today,
                (SELECT COUNT(*) FROM INDUCTION WHERE Status = 'Scheduled') AS pending_inductions,
                (SELECT COUNT(*) FROM EQUIPMENT WHERE Condition_Status IN ('Needs Service', 'Under Maintenance')) AS equipment_needing_service
        """
        cursor.execute(query)
        data = cursor.fetchone()
        cursor.close()
        conn.close()
        return jsonify({"success": True, "data": data}), 200
    except Error as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/dashboard/charts", methods=["GET"])
def get_dashboard_charts():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        # 1. Attendance per day for last 30 days
        cursor.execute("""
            SELECT Attendance_Date, COUNT(*) AS count
            FROM ATTENDANCE
            WHERE Attendance_Date >= CURDATE() - INTERVAL 30 DAY
            GROUP BY Attendance_Date
            ORDER BY Attendance_Date ASC
        """)
        attendance_trend = format_cursor_data(cursor)

        # 2. Members by experience level
        cursor.execute("""
            SELECT Experience_Level, COUNT(*) AS count
            FROM MEMBER
            GROUP BY Experience_Level
        """)
        experience_distribution = format_cursor_data(cursor)

        # 3. Most used equipment
        cursor.execute("""
            SELECT 
                e.Equipment_Name,
                COUNT(u.Usage_ID) AS session_count,
                COALESCE(SUM(TIMESTAMPDIFF(MINUTE, 
                    CAST(CONCAT(u.Usage_Date, ' ', u.Start_Time) AS DATETIME), 
                    CAST(CONCAT(u.Usage_Date, ' ', u.End_Time) AS DATETIME)
                )), 0) AS total_minutes
            FROM EQUIPMENT e
            LEFT JOIN EQUIPMENT_USAGE u ON e.Equipment_ID = u.Equipment_ID
            GROUP BY e.Equipment_ID, e.Equipment_Name
            ORDER BY session_count DESC, total_minutes DESC
            LIMIT 5
        """)
        most_used_equipment = format_cursor_data(cursor)

        # 4. Average BMI trend by month
        cursor.execute("""
            SELECT 
                DATE_FORMAT(Record_Date, '%Y-%m') AS record_month,
                ROUND(AVG(Weight / (Height * Height)), 2) AS avg_bmi
            FROM FITNESS_RECORD
            GROUP BY DATE_FORMAT(Record_Date, '%Y-%m')
            ORDER BY record_month ASC
        """)
        bmi_trend = format_cursor_data(cursor)

        # 5. Members per coach
        cursor.execute("""
            SELECT 
                p.Name AS coach_name,
                COUNT(m.Member_ID) AS member_count
            FROM COACH c
            JOIN PERSON p ON c.Coach_ID = p.Person_ID
            LEFT JOIN MEMBER m ON c.Coach_ID = m.Coach_ID
            GROUP BY c.Coach_ID, p.Name
            ORDER BY member_count DESC
        """)
        members_per_coach = format_cursor_data(cursor)

        cursor.close()
        conn.close()

        return jsonify({
            "success": True,
            "data": {
                "attendance_trend": attendance_trend,
                "experience_distribution": experience_distribution,
                "most_used_equipment": most_used_equipment,
                "bmi_trend": bmi_trend,
                "members_per_coach": members_per_coach
            }
        }), 200
    except Error as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/dashboard/alerts", methods=["GET"])
def get_dashboard_alerts():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        # Alert 1: Members with latest BMI outside 18.5 - 24.9
        cursor.execute("""
            SELECT 
                latest.Member_ID,
                p.Name AS member_name,
                p.College_Email,
                p.Phone,
                latest.Record_Date,
                latest.Weight,
                latest.Height,
                latest.BMI,
                latest.BMI_Category
            FROM (
                SELECT 
                    fr.Member_ID,
                    fr.Record_Date,
                    fr.Weight,
                    fr.Height,
                    ROUND(fr.Weight / (fr.Height * fr.Height), 2) AS BMI,
                    CASE 
                        WHEN (fr.Weight / (fr.Height * fr.Height)) < 18.5 THEN 'Underweight'
                        WHEN (fr.Weight / (fr.Height * fr.Height)) > 24.9 THEN 'Overweight/Obese'
                        ELSE 'Normal'
                    END AS BMI_Category,
                    ROW_NUMBER() OVER (PARTITION BY fr.Member_ID ORDER BY fr.Record_Date DESC, fr.Record_ID DESC) AS rn
                FROM FITNESS_RECORD fr
            ) latest
            JOIN PERSON p ON latest.Member_ID = p.Person_ID
            WHERE latest.rn = 1 
              AND (latest.BMI < 18.5 OR latest.BMI > 24.9)
        """)
        bmi_alerts = format_cursor_data(cursor)

        # Alert 2: Equipment needing service or with no recent maintenance (> 60 days)
        cursor.execute("""
            SELECT 
                e.Equipment_ID,
                e.Equipment_Name,
                e.Location,
                e.Condition_Status,
                MAX(m.Maintenance_Date) AS last_maintenance_date,
                DATEDIFF(CURDATE(), MAX(m.Maintenance_Date)) AS days_since_last_maint
            FROM EQUIPMENT e
            LEFT JOIN MAINTENANCE_RECORD m ON e.Equipment_ID = m.Equipment_ID
            GROUP BY e.Equipment_ID, e.Equipment_Name, e.Location, e.Condition_Status
            HAVING e.Condition_Status IN ('Needs Service', 'Under Maintenance')
                OR MAX(m.Maintenance_Date) IS NULL
                OR DATEDIFF(CURDATE(), MAX(m.Maintenance_Date)) > 60
        """)
        equipment_alerts = format_cursor_data(cursor)

        # Alert 3: Members who haven't completed induction
        cursor.execute("""
            SELECT 
                m.Member_ID,
                p.Name AS member_name,
                m.Enrollment_No,
                m.Status,
                cp.Name AS coach_name,
                COALESCE(i.Status, 'Not Scheduled') AS induction_status,
                i.Induction_Date
            FROM MEMBER m
            JOIN PERSON p ON m.Member_ID = p.Person_ID
            JOIN COACH c ON m.Coach_ID = c.Coach_ID
            JOIN PERSON cp ON c.Coach_ID = cp.Person_ID
            LEFT JOIN INDUCTION i ON m.Member_ID = i.Member_ID
            WHERE i.Status IS NULL OR i.Status != 'Completed'
        """)
        induction_alerts = format_cursor_data(cursor)

        cursor.close()
        conn.close()

        return jsonify({
            "success": True,
            "data": {
                "bmi_alerts": bmi_alerts,
                "equipment_alerts": equipment_alerts,
                "induction_alerts": induction_alerts
            }
        }), 200
    except Error as e:
        return jsonify({"success": False, "error": str(e)}), 500

# ============================================================================
# API ROUTES: MEMBERS (TRANSACTIONS, LIST, EDIT, DELETE)
# ============================================================================
@app.route("/api/members", methods=["GET"])
def get_members():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        query = """
            SELECT 
                m.Member_ID,
                p.Name,
                p.DOB,
                p.Phone,
                p.College_Email,
                m.Enrollment_No,
                m.Registration_Date,
                m.Status,
                m.Experience_Level,
                m.Coach_ID,
                cp.Name AS coach_name,
                m.Registered_By AS Staff_ID,
                sp.Name AS staff_name
            FROM MEMBER m
            JOIN PERSON p ON m.Member_ID = p.Person_ID
            JOIN COACH c ON m.Coach_ID = c.Coach_ID
            JOIN PERSON cp ON c.Coach_ID = cp.Person_ID
            JOIN STAFF s ON m.Registered_By = s.Staff_ID
            JOIN PERSON sp ON s.Staff_ID = sp.Person_ID
            ORDER BY m.Registration_Date DESC, m.Member_ID DESC
        """
        cursor.execute(query)
        members = format_cursor_data(cursor)
        cursor.close()
        conn.close()
        return jsonify({"success": True, "data": members}), 200
    except Error as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/members", methods=["POST"])
def add_member():
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    dob = (data.get("dob") or "").strip()
    phone = (data.get("phone") or "").strip()
    email = (data.get("email") or "").strip()
    enrollment_no = (data.get("enrollment_no") or "").strip()
    exp_level = data.get("experience_level", "Beginner")
    coach_id = data.get("coach_id")
    staff_id = data.get("staff_id")
    induction_date = data.get("induction_date")

    # Server-side validation
    if not (name and dob and phone and email and enrollment_no and coach_id and staff_id):
        return jsonify({"success": False, "error": "Missing required fields"}), 400

    if "@" not in email:
        return jsonify({"success": False, "error": "Invalid email address format"}), 400

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        # Multi-step write transaction
        # Step 1: Insert into PERSON
        insert_person_sql = """
            INSERT INTO PERSON (Name, DOB, Phone, College_Email)
            VALUES (%s, %s, %s, %s)
        """
        cursor.execute(insert_person_sql, (name, dob, phone, email))
        new_person_id = cursor.lastrowid

        # Step 2: Insert into MEMBER
        insert_member_sql = """
            INSERT INTO MEMBER (Member_ID, Enrollment_No, Registration_Date, Status, Experience_Level, Coach_ID, Registered_By)
            VALUES (%s, %s, CURDATE(), 'Active', %s, %s, %s)
        """
        cursor.execute(insert_member_sql, (new_person_id, enrollment_no, exp_level, coach_id, staff_id))

        # Step 3: Insert scheduled INDUCTION
        ind_date_val = induction_date if induction_date else datetime.date.today() + datetime.timedelta(days=3)
        insert_induction_sql = """
            INSERT INTO INDUCTION (Induction_Date, Status, Member_ID, Coach_ID)
            VALUES (%s, 'Scheduled', %s, %s)
        """
        cursor.execute(insert_induction_sql, (ind_date_val, new_person_id, coach_id))

        conn.commit()
        cursor.close()
        conn.close()

        return jsonify({
            "success": True,
            "message": "Member registered and induction scheduled successfully",
            "member_id": new_person_id
        }), 201

    except Error as e:
        if conn:
            conn.rollback()
            conn.close()
        if e.errno == errorcode.ER_DUP_ENTRY:
            return jsonify({"success": False, "error": "Email or Enrollment Number already exists."}), 409
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/members/<int:member_id>", methods=["PUT"])
def update_member(member_id):
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    phone = (data.get("phone") or "").strip()
    email = (data.get("email") or "").strip()
    status = data.get("status")
    exp_level = data.get("experience_level")
    coach_id = data.get("coach_id")

    if not (name and phone and email and status and exp_level and coach_id):
        return jsonify({"success": False, "error": "All fields are required for update"}), 400

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        # Update PERSON info
        cursor.execute("""
            UPDATE PERSON
            SET Name = %s, Phone = %s, College_Email = %s
            WHERE Person_ID = %s
        """, (name, phone, email, member_id))

        # Update MEMBER info
        cursor.execute("""
            UPDATE MEMBER
            SET Status = %s, Experience_Level = %s, Coach_ID = %s
            WHERE Member_ID = %s
        """, (status, exp_level, coach_id, member_id))

        conn.commit()
        cursor.close()
        conn.close()

        return jsonify({"success": True, "message": "Member details updated successfully"}), 200
    except Error as e:
        if conn:
            conn.rollback()
            conn.close()
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/members/<int:member_id>", methods=["DELETE"])
def delete_member(member_id):
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        # PERSON table delete cascades down to MEMBER, INDUCTION, ATTENDANCE, USAGE, FITNESS_RECORD
        cursor.execute("DELETE FROM PERSON WHERE Person_ID = %s", (member_id,))
        if cursor.rowcount == 0:
            cursor.close()
            conn.close()
            return jsonify({"success": False, "error": "Member not found"}), 404

        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"success": True, "message": f"Member {member_id} and dependent records safely deleted."}), 200
    except Error as e:
        if conn:
            conn.rollback()
            conn.close()
        return jsonify({"success": False, "error": str(e)}), 500

# ============================================================================
# API ROUTES: COACHES & STAFF (METADATA FOR DROPDOWNS)
# ============================================================================
@app.route("/api/coaches", methods=["GET"])
def get_coaches():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        query = """
            SELECT 
                c.Coach_ID,
                p.Name,
                p.College_Email,
                p.Phone,
                GROUP_CONCAT(cs.Specialization SEPARATOR ', ') AS specializations
            FROM COACH c
            JOIN PERSON p ON c.Coach_ID = p.Person_ID
            LEFT JOIN COACH_SPECIALIZATION cs ON c.Coach_ID = cs.Coach_ID
            GROUP BY c.Coach_ID, p.Name, p.College_Email, p.Phone
            ORDER BY p.Name ASC
        """
        cursor.execute(query)
        data = format_cursor_data(cursor)
        cursor.close()
        conn.close()
        return jsonify({"success": True, "data": data}), 200
    except Error as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/staff", methods=["GET"])
def get_staff():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        query = """
            SELECT 
                s.Staff_ID,
                p.Name,
                s.Designation,
                p.College_Email
            FROM STAFF s
            JOIN PERSON p ON s.Staff_ID = p.Person_ID
            ORDER BY p.Name ASC
        """
        cursor.execute(query)
        data = format_cursor_data(cursor)
        cursor.close()
        conn.close()
        return jsonify({"success": True, "data": data}), 200
    except Error as e:
        return jsonify({"success": False, "error": str(e)}), 500

# ============================================================================
# API ROUTES: INDUCTIONS
# ============================================================================
@app.route("/api/inductions", methods=["GET"])
def get_inductions():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        query = """
            SELECT 
                i.Induction_ID,
                i.Induction_Date,
                i.Status,
                i.Member_ID,
                mp.Name AS member_name,
                m.Enrollment_No,
                i.Coach_ID,
                cp.Name AS coach_name
            FROM INDUCTION i
            JOIN MEMBER m ON i.Member_ID = m.Member_ID
            JOIN PERSON mp ON m.Member_ID = mp.Person_ID
            JOIN COACH c ON i.Coach_ID = c.Coach_ID
            JOIN PERSON cp ON c.Coach_ID = cp.Person_ID
            ORDER BY i.Induction_Date DESC, i.Induction_ID DESC
        """
        cursor.execute(query)
        data = format_cursor_data(cursor)
        cursor.close()
        conn.close()
        return jsonify({"success": True, "data": data}), 200
    except Error as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/inductions/<int:induction_id>/status", methods=["PUT"])
def update_induction_status(induction_id):
    data = request.get_json() or {}
    new_status = data.get("status")
    if new_status not in ["Scheduled", "Completed", "Missed"]:
        return jsonify({"success": False, "error": "Invalid induction status"}), 400

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("""
            UPDATE INDUCTION
            SET Status = %s
            WHERE Induction_ID = %s
        """, (new_status, induction_id))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"success": True, "message": f"Induction status updated to {new_status}"}), 200
    except Error as e:
        if conn:
            conn.rollback()
            conn.close()
        return jsonify({"success": False, "error": str(e)}), 500

# ============================================================================
# API ROUTES: FITNESS & BMI VIEW
# ============================================================================
@app.route("/api/fitness", methods=["GET"])
def get_fitness_records():
    member_id = request.args.get("member_id", type=int)
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        if member_id:
            cursor.execute("""
                SELECT * FROM v_member_bmi_history
                WHERE Member_ID = %s
                ORDER BY Record_Date DESC, Record_ID DESC
            """, (member_id,))
        else:
            cursor.execute("""
                SELECT * FROM v_member_bmi_history
                ORDER BY Record_Date DESC, Record_ID DESC
            """)
        data = format_cursor_data(cursor)
        cursor.close()
        conn.close()
        return jsonify({"success": True, "data": data}), 200
    except Error as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/fitness", methods=["POST"])
def add_fitness_record():
    data = request.get_json() or {}
    member_id = data.get("member_id")
    coach_id = data.get("coach_id")
    record_date = data.get("record_date") or datetime.date.today().isoformat()
    try:
        weight = float(data.get("weight", 0))
        height = float(data.get("height", 0))
        body_fat = float(data.get("body_fat")) if data.get("body_fat") is not None and str(data.get("body_fat")).strip() != "" else None
    except (ValueError, TypeError):
        return jsonify({"success": False, "error": "Weight and Height must be valid positive numbers"}), 400

    if not member_id or not coach_id or weight <= 0 or height <= 0:
        return jsonify({"success": False, "error": "Valid Member, Coach, Height (>0), and Weight (>0) are required"}), 400

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO FITNESS_RECORD (Record_Date, Weight, Height, Body_Fat, Member_ID, Coach_ID)
            VALUES (%s, %s, %s, %s, %s, %s)
        """, (record_date, weight, height, body_fat, member_id, coach_id))
        conn.commit()
        record_id = cursor.lastrowid
        cursor.close()
        conn.close()
        return jsonify({"success": True, "message": "Fitness record added successfully", "record_id": record_id}), 201
    except Error as e:
        if conn:
            conn.rollback()
            conn.close()
        return jsonify({"success": False, "error": str(e)}), 500

# ============================================================================
# API ROUTES: ATTENDANCE
# ============================================================================
@app.route("/api/attendance/daily", methods=["GET"])
def get_daily_attendance():
    date_param = request.args.get("date", datetime.date.today().isoformat())
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("""
            SELECT 
                a.Attendance_ID,
                a.Attendance_Date,
                a.Check_In_Time,
                a.Check_Out_Time,
                a.Member_ID,
                p.Name AS member_name,
                m.Enrollment_No
            FROM ATTENDANCE a
            JOIN MEMBER m ON a.Member_ID = m.Member_ID
            JOIN PERSON p ON m.Member_ID = p.Person_ID
            WHERE a.Attendance_Date = %s
            ORDER BY a.Check_In_Time DESC
        """, (date_param,))
        data = format_cursor_data(cursor)
        cursor.close()
        conn.close()
        return jsonify({"success": True, "data": data}), 200
    except Error as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/attendance/checkin", methods=["POST"])
def checkin_member():
    data = request.get_json() or {}
    member_id = data.get("member_id")
    if not member_id:
        return jsonify({"success": False, "error": "Member ID is required"}), 400

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        # Check if already checked in today without checking out
        cursor.execute("""
            SELECT Attendance_ID FROM ATTENDANCE 
            WHERE Member_ID = %s AND Attendance_Date = CURDATE() AND Check_Out_Time IS NULL
        """, (member_id,))
        active_session = cursor.fetchone()
        if active_session:
            cursor.close()
            conn.close()
            return jsonify({"success": False, "error": "Member is already checked in and has not checked out yet."}), 400

        cursor.execute("""
            INSERT INTO ATTENDANCE (Attendance_Date, Check_In_Time, Member_ID)
            VALUES (CURDATE(), CURTIME(), %s)
        """, (member_id,))
        conn.commit()
        att_id = cursor.lastrowid
        cursor.close()
        conn.close()
        return jsonify({"success": True, "message": "Member checked in successfully", "attendance_id": att_id}), 201
    except Error as e:
        if conn:
            conn.rollback()
            conn.close()
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/attendance/checkout", methods=["POST"])
def checkout_member():
    data = request.get_json() or {}
    attendance_id = data.get("attendance_id")
    if not attendance_id:
        return jsonify({"success": False, "error": "Attendance ID is required"}), 400

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("""
            UPDATE ATTENDANCE 
            SET Check_Out_Time = CURTIME()
            WHERE Attendance_ID = %s AND Check_Out_Time IS NULL
        """, (attendance_id,))
        if cursor.rowcount == 0:
            cursor.close()
            conn.close()
            return jsonify({"success": False, "error": "Session not found or already checked out"}), 404

        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"success": True, "message": "Member checked out successfully"}), 200
    except Error as e:
        if conn:
            conn.rollback()
            conn.close()
        return jsonify({"success": False, "error": str(e)}), 500

# ============================================================================
# API ROUTES: EQUIPMENT & USAGE (WITH BUSINESS RULE: INDUCTION REQUIRED)
# ============================================================================
@app.route("/api/equipment", methods=["GET"])
def get_equipment():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("""
            SELECT 
                e.Equipment_ID,
                e.Equipment_Name,
                e.Location,
                e.Condition_Status,
                (SELECT COUNT(*) FROM EQUIPMENT_USAGE WHERE Equipment_ID = e.Equipment_ID) AS usage_count
            FROM EQUIPMENT e
            ORDER BY e.Equipment_ID ASC
        """)
        data = format_cursor_data(cursor)
        cursor.close()
        conn.close()
        return jsonify({"success": True, "data": data}), 200
    except Error as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/equipment/usage", methods=["GET"])
def get_equipment_usage():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM v_equipment_usage_duration ORDER BY Usage_Date DESC, Start_Time DESC LIMIT 100")
        data = format_cursor_data(cursor)
        cursor.close()
        conn.close()
        return jsonify({"success": True, "data": data}), 200
    except Error as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/equipment/usage", methods=["POST"])
def log_equipment_usage():
    data = request.get_json() or {}
    member_id = data.get("member_id")
    equipment_id = data.get("equipment_id")
    usage_date = data.get("usage_date") or datetime.date.today().isoformat()
    start_time = data.get("start_time")
    end_time = data.get("end_time")

    if not (member_id and equipment_id and start_time and end_time):
        return jsonify({"success": False, "error": "All fields (Member, Equipment, Start Time, End Time) are required"}), 400

    if end_time <= start_time:
        return jsonify({"success": False, "error": "End Time must be strictly greater than Start Time"}), 400

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        # ====================================================================
        # CRITICAL BUSINESS RULE ENFORCEMENT:
        # Block usage if member has no completed induction
        # ====================================================================
        cursor.execute("""
            SELECT COUNT(*) FROM INDUCTION 
            WHERE Member_ID = %s AND Status = 'Completed'
        """, (member_id,))
        (completed_count,) = cursor.fetchone()

        if completed_count == 0:
            cursor.close()
            conn.close()
            return jsonify({
                "success": False,
                "error": "Usage Denied: Member has NOT completed their mandatory safety induction session."
            }), 403

        # Proceed with recording usage
        cursor.execute("""
            INSERT INTO EQUIPMENT_USAGE (Usage_Date, Start_Time, End_Time, Member_ID, Equipment_ID)
            VALUES (%s, %s, %s, %s, %s)
        """, (usage_date, start_time, end_time, member_id, equipment_id))
        conn.commit()
        usage_id = cursor.lastrowid
        cursor.close()
        conn.close()

        return jsonify({"success": True, "message": "Equipment usage logged successfully", "usage_id": usage_id}), 201

    except Error as e:
        if conn:
            conn.rollback()
            conn.close()
        return jsonify({"success": False, "error": str(e)}), 500

# ============================================================================
# API ROUTES: MAINTENANCE RECORDS (WEAK ENTITY)
# ============================================================================
@app.route("/api/maintenance", methods=["GET"])
def get_maintenance_records():
    equipment_id = request.args.get("equipment_id", type=int)
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        if equipment_id:
            cursor.execute("""
                SELECT 
                    mr.Equipment_ID,
                    e.Equipment_Name,
                    e.Location,
                    e.Condition_Status,
                    mr.Maintenance_ID,
                    mr.Maintenance_Date,
                    mr.Maintenance_Type,
                    mr.Staff_ID,
                    sp.Name AS staff_name,
                    mr.Notes
                FROM MAINTENANCE_RECORD mr
                JOIN EQUIPMENT e ON mr.Equipment_ID = e.Equipment_ID
                JOIN STAFF s ON mr.Staff_ID = s.Staff_ID
                JOIN PERSON sp ON s.Staff_ID = sp.Person_ID
                WHERE mr.Equipment_ID = %s
                ORDER BY mr.Maintenance_Date DESC, mr.Maintenance_ID DESC
            """, (equipment_id,))
        else:
            cursor.execute("""
                SELECT 
                    mr.Equipment_ID,
                    e.Equipment_Name,
                    e.Location,
                    e.Condition_Status,
                    mr.Maintenance_ID,
                    mr.Maintenance_Date,
                    mr.Maintenance_Type,
                    mr.Staff_ID,
                    sp.Name AS staff_name,
                    mr.Notes
                FROM MAINTENANCE_RECORD mr
                JOIN EQUIPMENT e ON mr.Equipment_ID = e.Equipment_ID
                JOIN STAFF s ON mr.Staff_ID = s.Staff_ID
                JOIN PERSON sp ON s.Staff_ID = sp.Person_ID
                ORDER BY mr.Maintenance_Date DESC, mr.Equipment_ID ASC, mr.Maintenance_ID DESC
            """)
        data = format_cursor_data(cursor)
        cursor.close()
        conn.close()
        return jsonify({"success": True, "data": data}), 200
    except Error as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/maintenance", methods=["POST"])
def add_maintenance_record():
    data = request.get_json() or {}
    equipment_id = data.get("equipment_id")
    maint_date = data.get("maintenance_date") or datetime.date.today().isoformat()
    maint_type = (data.get("maintenance_type") or "").strip()
    staff_id = data.get("staff_id")
    notes = data.get("notes")
    update_condition = data.get("condition_status")

    if not (equipment_id and maint_type and staff_id):
        return jsonify({"success": False, "error": "Equipment, Maintenance Type, and Staff are required"}), 400

    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        # Auto-number Maintenance_ID partial key within Equipment_ID scope
        cursor.execute("""
            SELECT COALESCE(MAX(Maintenance_ID), 0) + 1 
            FROM MAINTENANCE_RECORD 
            WHERE Equipment_ID = %s
        """, (equipment_id,))
        (next_maint_id,) = cursor.fetchone()

        cursor.execute("""
            INSERT INTO MAINTENANCE_RECORD (Equipment_ID, Maintenance_ID, Maintenance_Date, Maintenance_Type, Staff_ID, Notes)
            VALUES (%s, %s, %s, %s, %s, %s)
        """, (equipment_id, next_maint_id, maint_date, maint_type, staff_id, notes))

        # Optionally update equipment condition status
        if update_condition in ["Operational", "Needs Service", "Under Maintenance", "Decommissioned"]:
            cursor.execute("""
                UPDATE EQUIPMENT SET Condition_Status = %s WHERE Equipment_ID = %s
            """, (update_condition, equipment_id))

        conn.commit()
        cursor.close()
        conn.close()

        return jsonify({
            "success": True,
            "message": "Maintenance record created successfully",
            "equipment_id": equipment_id,
            "maintenance_id": next_maint_id
        }), 201

    except Error as e:
        if conn:
            conn.rollback()
            conn.close()
        return jsonify({"success": False, "error": str(e)}), 500

# ============================================================================
# API ROUTES: REPORTS
# ============================================================================
REPORT_QUERIES = {
    "uninducted-per-coach": """
        SELECT 
            c.Coach_ID,
            cp.Name AS coach_name,
            COUNT(m.Member_ID) AS uninducted_count,
            COALESCE(GROUP_CONCAT(CONCAT(mp.Name, ' (', m.Enrollment_No, ')') SEPARATOR ', '), 'None') AS member_names
        FROM COACH c
        JOIN PERSON cp ON c.Coach_ID = cp.Person_ID
        JOIN MEMBER m ON c.Coach_ID = m.Coach_ID
        JOIN PERSON mp ON m.Member_ID = mp.Person_ID
        LEFT JOIN INDUCTION i ON m.Member_ID = i.Member_ID AND i.Status = 'Completed'
        WHERE i.Induction_ID IS NULL
        GROUP BY c.Coach_ID, cp.Name
    """,
    "plans-per-member": """
        SELECT 
            m.Member_ID,
            p.Name AS member_name,
            m.Enrollment_No,
            wp.Plan_ID,
            wp.Plan_Name,
            wp.Target_Level,
            wp.Duration_Weeks,
            wp.Workout_Frequency,
            mwp.Start_Date,
            cp.Name AS designer_coach
        FROM MEMBER_WORKOUT_PLAN mwp
        JOIN MEMBER m ON mwp.Member_ID = m.Member_ID
        JOIN PERSON p ON m.Member_ID = p.Person_ID
        JOIN WORKOUT_PLAN wp ON mwp.Plan_ID = wp.Plan_ID
        JOIN COACH c ON wp.Coach_ID = c.Coach_ID
        JOIN PERSON cp ON c.Coach_ID = cp.Person_ID
        ORDER BY m.Member_ID, mwp.Start_Date DESC
    """,
    "bmi-trend": """
        SELECT 
            DATE_FORMAT(Record_Date, '%Y-%m') AS month,
            ROUND(AVG(Weight / (Height * Height)), 2) AS average_bmi,
            ROUND(MIN(Weight / (Height * Height)), 2) AS min_bmi,
            ROUND(MAX(Weight / (Height * Height)), 2) AS max_bmi,
            COUNT(*) AS records_recorded
        FROM FITNESS_RECORD
        GROUP BY DATE_FORMAT(Record_Date, '%Y-%m')
        ORDER BY month ASC
    """,
    "monthly-attendance": """
        SELECT 
            DATE_FORMAT(Attendance_Date, '%Y-%m') AS attendance_month,
            COUNT(DISTINCT Attendance_Date) AS gym_operating_days,
            COUNT(Attendance_ID) AS total_checkins,
            COUNT(DISTINCT Member_ID) AS unique_active_members
        FROM ATTENDANCE
        GROUP BY DATE_FORMAT(Attendance_Date, '%Y-%m')
        ORDER BY attendance_month DESC
    """,
    "most-used-equipment": """
        SELECT 
            e.Equipment_ID,
            e.Equipment_Name,
            e.Location,
            e.Condition_Status,
            COUNT(u.Usage_ID) AS total_sessions,
            COALESCE(SUM(TIMESTAMPDIFF(MINUTE, 
                CAST(CONCAT(u.Usage_Date, ' ', u.Start_Time) AS DATETIME), 
                CAST(CONCAT(u.Usage_Date, ' ', u.End_Time) AS DATETIME)
            )), 0) AS total_duration_minutes
        FROM EQUIPMENT e
        LEFT JOIN EQUIPMENT_USAGE u ON e.Equipment_ID = u.Equipment_ID
        GROUP BY e.Equipment_ID, e.Equipment_Name, e.Location, e.Condition_Status
        ORDER BY total_sessions DESC, total_duration_minutes DESC
    """,
    "equipment-due-maintenance": """
        SELECT 
            e.Equipment_ID,
            e.Equipment_Name,
            e.Location,
            e.Condition_Status,
            MAX(m.Maintenance_Date) AS last_serviced_on,
            COALESCE(DATEDIFF(CURDATE(), MAX(m.Maintenance_Date)), 999) AS days_since_last_service
        FROM EQUIPMENT e
        LEFT JOIN MAINTENANCE_RECORD m ON e.Equipment_ID = m.Equipment_ID
        GROUP BY e.Equipment_ID, e.Equipment_Name, e.Location, e.Condition_Status
        HAVING e.Condition_Status IN ('Needs Service', 'Under Maintenance')
            OR MAX(m.Maintenance_Date) IS NULL
            OR DATEDIFF(CURDATE(), MAX(m.Maintenance_Date)) > 60
        ORDER BY days_since_last_service DESC
    """,
    "coaches-by-specialization": """
        SELECT 
            cs.Specialization,
            COUNT(c.Coach_ID) AS coach_count,
            GROUP_CONCAT(p.Name SEPARATOR ', ') AS coaches
        FROM COACH_SPECIALIZATION cs
        JOIN COACH c ON cs.Coach_ID = c.Coach_ID
        JOIN PERSON p ON c.Coach_ID = p.Person_ID
        GROUP BY cs.Specialization
        ORDER BY cs.Specialization ASC
    """
}

# In-memory cache for reports (TTL: 60s)
_reports_cache = {}
_cache_ttl = 60

@app.route("/api/reports/<report_type>", methods=["GET"])
def get_reports(report_type):
    now = datetime.datetime.now().timestamp()
    if report_type in _reports_cache:
        cached_data, cached_time = _reports_cache[report_type]
        if now - cached_time < _cache_ttl:
            response = jsonify({
                "success": True,
                "report": report_type,
                "sql": REPORT_QUERIES.get(report_type, "").strip(),
                "data": cached_data,
                "cached": True
            })
            response.headers["Cache-Control"] = "public, s-maxage=60, stale-while-revalidate=120"
            return response, 200

    query = REPORT_QUERIES.get(report_type)
    if not query:
        return jsonify({"success": False, "error": f"Unknown report type: {report_type}"}), 404

    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(query)
        data = format_cursor_data(cursor)
        cursor.close()
        conn.close()

        _reports_cache[report_type] = (data, now)
        response = jsonify({
            "success": True,
            "report": report_type,
            "sql": query.strip(),
            "data": data,
            "cached": False
        })
        response.headers["Cache-Control"] = "public, s-maxage=60, stale-while-revalidate=120"
        return response, 200

    except Error as e:
        return jsonify({"success": False, "error": str(e), "sql": query.strip()}), 500

# ============================================================================
# SAFE SQL RUNNER API (/api/sql/execute)
# ============================================================================
@app.route("/api/sql/execute", methods=["POST"])
def execute_custom_sql():
    req_data = request.get_json(silent=True) or {}
    raw_query = req_data.get("query", "").strip()

    if not raw_query:
        return jsonify({"success": False, "error": "Query cannot be empty."}), 400

    # Safety checks: single SELECT statement only
    statements = [s.strip() for s in raw_query.split(";") if s.strip()]
    if len(statements) != 1:
        return jsonify({"success": False, "error": "Only a single SQL statement is allowed."}), 400

    cleaned_query = statements[0]
    first_word = cleaned_query.split()[0].upper() if cleaned_query.split() else ""
    if first_word not in ("SELECT", "SHOW", "DESCRIBE", "EXPLAIN"):
        return jsonify({"success": False, "error": f"Forbidden statement type '{first_word}'. Only read-only queries are permitted."}), 403

    # Enforce safe upper limit
    if "LIMIT" not in cleaned_query.upper():
        cleaned_query += " LIMIT 200"

    t0 = datetime.datetime.now()
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(cleaned_query)
        data = format_cursor_data(cursor)
        cursor.close()
        conn.close()

        duration_ms = int((datetime.datetime.now() - t0).total_seconds() * 1000)
        return jsonify({
            "success": True,
            "data": data,
            "row_count": len(data),
            "execution_time_ms": duration_ms
        }), 200
    except Error as e:
        return jsonify({"success": False, "error": str(e)}), 400

if __name__ == "__main__":
    port = int(os.environ.get("FLASK_PORT", 5000))
    debug = os.environ.get("FLASK_DEBUG", "True").lower() in ("true", "1")
    print(f"[*] JKLU Gym Management System starting on http://127.0.0.1:{port}")
    app.run(host="0.0.0.0", port=port, debug=debug)
