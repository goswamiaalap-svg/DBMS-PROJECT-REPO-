-- ============================================================================
-- JKLU GYM MANAGEMENT SYSTEM - APPLICATION QUERIES CATALOG
-- Target Database: jklu_gym
-- Contains production queries used across backend endpoints and reports.
-- ============================================================================

USE jklu_gym;

-- ----------------------------------------------------------------------------
-- 1. DASHBOARD OVERVIEW & KPIS
-- ----------------------------------------------------------------------------

-- Q1.1: Overall KPI metrics (Totals, active members, equipment, attendance)
SELECT 
    (SELECT COUNT(*) FROM MEMBER) AS total_members,
    (SELECT COUNT(*) FROM MEMBER WHERE Status = 'Active') AS active_members,
    (SELECT COUNT(*) FROM COACH) AS total_coaches,
    (SELECT COUNT(*) FROM EQUIPMENT) AS total_equipment,
    (SELECT COUNT(*) FROM ATTENDANCE WHERE Attendance_Date = CURDATE()) AS checkins_today,
    (SELECT COUNT(*) FROM INDUCTION WHERE Status = 'Scheduled') AS pending_inductions,
    (SELECT COUNT(*) FROM EQUIPMENT WHERE Condition_Status IN ('Needs Service', 'Under Maintenance')) AS equipment_needing_service;

-- Q1.2: Attendance trend for the last 30 days
SELECT 
    Attendance_Date,
    COUNT(*) AS total_attendees
FROM ATTENDANCE
WHERE Attendance_Date >= CURDATE() - INTERVAL 30 DAY
GROUP BY Attendance_Date
ORDER BY Attendance_Date ASC;

-- Q1.3: Member breakdown by Experience Level
SELECT 
    Experience_Level,
    COUNT(*) AS member_count
FROM MEMBER
GROUP BY Experience_Level;

-- Q1.4: Most used equipment (Ranked by number of usage sessions and total minutes)
SELECT 
    e.Equipment_ID,
    e.Equipment_Name,
    e.Location,
    e.Condition_Status,
    COUNT(u.Usage_ID) AS session_count,
    COALESCE(SUM(TIMESTAMPDIFF(MINUTE, 
        CAST(CONCAT(u.Usage_Date, ' ', u.Start_Time) AS DATETIME), 
        CAST(CONCAT(u.Usage_Date, ' ', u.End_Time) AS DATETIME)
    )), 0) AS total_minutes_used
FROM EQUIPMENT e
LEFT JOIN EQUIPMENT_USAGE u ON e.Equipment_ID = u.Equipment_ID
GROUP BY e.Equipment_ID, e.Equipment_Name, e.Location, e.Condition_Status
ORDER BY session_count DESC, total_minutes_used DESC;

-- Q1.5: Average BMI Trend by Month
SELECT 
    DATE_FORMAT(Record_Date, '%Y-%m') AS record_month,
    ROUND(AVG(Weight / (Height * Height)), 2) AS avg_bmi,
    COUNT(*) AS record_count
FROM FITNESS_RECORD
GROUP BY DATE_FORMAT(Record_Date, '%Y-%m')
ORDER BY record_month ASC;

-- Q1.6: Members assigned per Coach
SELECT 
    c.Coach_ID,
    p.Name AS coach_name,
    COUNT(m.Member_ID) AS member_count
FROM COACH c
JOIN PERSON p ON c.Coach_ID = p.Person_ID
LEFT JOIN MEMBER m ON c.Coach_ID = m.Coach_ID
GROUP BY c.Coach_ID, p.Name
ORDER BY member_count DESC;

-- Q1.7 Alert: Members with latest BMI outside normal range (18.5 - 24.9)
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
  AND (latest.BMI < 18.5 OR latest.BMI > 24.9);

-- Q1.8 Alert: Equipment past maintenance threshold or marked needing service
-- (Identifies equipment with no maintenance in > 60 days, or with condition Needs Service/Under Maintenance)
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
    OR DATEDIFF(CURDATE(), MAX(m.Maintenance_Date)) > 60;

-- Q1.9 Alert: Members who have not completed induction (Scheduled or Missed or none)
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
WHERE i.Status IS NULL OR i.Status != 'Completed';

-- ----------------------------------------------------------------------------
-- 2. MEMBER MANAGEMENT QUERIES
-- ----------------------------------------------------------------------------

-- Q2.1: List all members with associated Coach and Staff details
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
ORDER BY m.Registration_Date DESC, m.Member_ID DESC;

-- Q2.2: Add Member Transaction (Creates PERSON -> MEMBER -> INDUCTION)
-- Step A: INSERT INTO PERSON (Name, DOB, Phone, College_Email) VALUES (%s, %s, %s, %s);
-- Step B: Retrieve last_insert_id() -> @new_person_id
-- Step C: INSERT INTO MEMBER (Member_ID, Enrollment_No, Registration_Date, Status, Experience_Level, Coach_ID, Registered_By)
--         VALUES (@new_person_id, %s, CURDATE(), 'Active', %s, %s, %s);
-- Step D: INSERT INTO INDUCTION (Induction_Date, Status, Member_ID, Coach_ID)
--         VALUES (DATE_ADD(CURDATE(), INTERVAL 3 DAY), 'Scheduled', @new_person_id, %s);

-- Q2.3: Safe Member Deletion (Deletes PERSON which CASCADE deletes MEMBER & dependents)
-- DELETE FROM PERSON WHERE Person_ID = %s;

-- ----------------------------------------------------------------------------
-- 3. INDUCTIONS QUERIES
-- ----------------------------------------------------------------------------

-- Q3.1: List inductions with Member and Coach names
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
ORDER BY i.Induction_Date DESC, i.Induction_ID DESC;

-- Q3.2: Update induction status
-- UPDATE INDUCTION SET Status = %s WHERE Induction_ID = %s;

-- ----------------------------------------------------------------------------
-- 4. FITNESS RECORDS & BMI VIEW QUERIES
-- ----------------------------------------------------------------------------

-- Q4.1: Query View for all BMI records or filtered by member
SELECT * FROM v_member_bmi_history 
WHERE (%s IS NULL OR Member_ID = %s)
ORDER BY Record_Date DESC, Record_ID DESC;

-- Q4.2: Insert new fitness record
-- INSERT INTO FITNESS_RECORD (Record_Date, Weight, Height, Body_Fat, Member_ID, Coach_ID)
-- VALUES (%s, %s, %s, %s, %s, %s);

-- ----------------------------------------------------------------------------
-- 5. ATTENDANCE QUERIES
-- ----------------------------------------------------------------------------

-- Q5.1: Daily check-in log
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
WHERE a.Attendance_Date = CURDATE()
ORDER BY a.Check_In_Time DESC;

-- Q5.2: Check in a member
-- INSERT INTO ATTENDANCE (Attendance_Date, Check_In_Time, Member_ID)
-- VALUES (CURDATE(), CURTIME(), %s);

-- Q5.3: Check out an active session
-- UPDATE ATTENDANCE SET Check_Out_Time = CURTIME()
-- WHERE Attendance_ID = %s AND Check_Out_Time IS NULL;

-- ----------------------------------------------------------------------------
-- 6. EQUIPMENT & USAGE QUERIES (WITH BUSINESS RULE CHECK)
-- ----------------------------------------------------------------------------

-- Q6.1: Check if member has completed induction (Crucial Business Rule)
SELECT COUNT(*) AS is_eligible 
FROM INDUCTION 
WHERE Member_ID = %s AND Status = 'Completed';

-- Q6.2: Log equipment usage (Allowed only if Q6.1 > 0)
-- INSERT INTO EQUIPMENT_USAGE (Usage_Date, Start_Time, End_Time, Member_ID, Equipment_ID)
-- VALUES (%s, %s, %s, %s, %s);

-- Q6.3: List equipment usage via View
SELECT * FROM v_equipment_usage_duration
ORDER BY Usage_Date DESC, Start_Time DESC;

-- ----------------------------------------------------------------------------
-- 7. MAINTENANCE RECORDS (WEAK ENTITY QUERIES)
-- ----------------------------------------------------------------------------

-- Q7.1: Auto-generate partial key Maintenance_ID for a given Equipment_ID
-- SELECT COALESCE(MAX(Maintenance_ID), 0) + 1 AS next_maint_id 
-- FROM MAINTENANCE_RECORD 
-- WHERE Equipment_ID = %s;

-- Q7.2: Insert Maintenance Record
-- INSERT INTO MAINTENANCE_RECORD (Equipment_ID, Maintenance_ID, Maintenance_Date, Maintenance_Type, Staff_ID, Notes)
-- VALUES (%s, %s, %s, %s, %s, %s);

-- Q7.3: View all maintenance logs with Staff and Equipment details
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
ORDER BY mr.Maintenance_Date DESC, mr.Equipment_ID ASC, mr.Maintenance_ID DESC;

-- ----------------------------------------------------------------------------
-- 8. DEDICATED REPORTS QUERIES
-- ----------------------------------------------------------------------------

-- Report 1: Members without completed induction grouped per coach
SELECT 
    c.Coach_ID,
    cp.Name AS coach_name,
    COUNT(m.Member_ID) AS uninducted_count,
    GROUP_CONCAT(CONCAT(mp.Name, ' (', m.Enrollment_No, ')') SEPARATOR ', ') AS member_names
FROM COACH c
JOIN PERSON cp ON c.Coach_ID = cp.Person_ID
JOIN MEMBER m ON c.Coach_ID = m.Coach_ID
LEFT JOIN INDUCTION i ON m.Member_ID = i.Member_ID AND i.Status = 'Completed'
WHERE i.Induction_ID IS NULL
GROUP BY c.Coach_ID, cp.Name;

-- Report 2: Workout plans followed per member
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
ORDER BY m.Member_ID, mwp.Start_Date DESC;

-- Report 3: Coaches available by Specialization
SELECT 
    cs.Specialization,
    COUNT(c.Coach_ID) AS coach_count,
    GROUP_CONCAT(p.Name SEPARATOR ', ') AS coaches
FROM COACH_SPECIALIZATION cs
JOIN COACH c ON cs.Coach_ID = c.Coach_ID
JOIN PERSON p ON c.Coach_ID = p.Person_ID
GROUP BY cs.Specialization
ORDER BY cs.Specialization ASC;

-- Report 4: Attendance Days per Month
SELECT 
    DATE_FORMAT(Attendance_Date, '%Y-%m') AS attendance_month,
    COUNT(DISTINCT Attendance_Date) AS gym_operating_days,
    COUNT(Attendance_ID) AS total_checkins,
    COUNT(DISTINCT Member_ID) AS unique_active_members
FROM ATTENDANCE
GROUP BY DATE_FORMAT(Attendance_Date, '%Y-%m')
ORDER BY attendance_month DESC;
