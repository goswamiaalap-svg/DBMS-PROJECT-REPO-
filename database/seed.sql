-- ============================================================================
-- JKLU GYM MANAGEMENT SYSTEM - SEED DATA
-- Target Database: jklu_gym
-- Realistic dataset: 2 Coaches, 2 Staff, 10 Members, Workout Plans,
-- Multi-month Fitness records, Attendance, Equipment, Usage & Maintenance.
-- ============================================================================

USE jklu_gym;

-- Clear any existing rows cleanly
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE MAINTENANCE_RECORD;
TRUNCATE TABLE EQUIPMENT_USAGE;
TRUNCATE TABLE ATTENDANCE;
TRUNCATE TABLE FITNESS_RECORD;
TRUNCATE TABLE MEMBER_WORKOUT_PLAN;
TRUNCATE TABLE WORKOUT_PLAN;
TRUNCATE TABLE INDUCTION;
TRUNCATE TABLE COACH_SPECIALIZATION;
TRUNCATE TABLE MEMBER;
TRUNCATE TABLE COACH;
TRUNCATE TABLE STAFF;
TRUNCATE TABLE EQUIPMENT;
TRUNCATE TABLE PERSON;
SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- 1. SEED PERSONS
-- Person_ID 1..2: Staff
-- Person_ID 3..4: Coaches
-- Person_ID 5..14: Members
-- ============================================================================
INSERT INTO PERSON (Person_ID, Name, DOB, Phone, College_Email) VALUES
-- Staff
(1, 'Vikram Rathore', '1988-04-12', '9829011223', 'vikram.rathore@jklu.edu.in'),
(2, 'Sunita Sharma',  '1992-09-25', '9829044556', 'sunita.sharma@jklu.edu.in'),
-- Coaches
(3, 'Rajesh Shekhawat', '1985-07-15', '9829123456', 'rajesh.coach@jklu.edu.in'),
(4, 'Ananya Sen',       '1990-11-20', '9829234567', 'ananya.coach@jklu.edu.in'),
-- Members
(5,  'Aarav Sharma',     '2003-03-14', '9876500001', 'aarav.sharma@jklu.edu.in'),
(6,  'Priya Patel',      '2004-07-22', '9876500002', 'priya.patel@jklu.edu.in'),
(7,  'Rohan Mehta',      '2002-12-05', '9876500003', 'rohan.mehta@jklu.edu.in'),
(8,  'Sneha Gupta',      '2003-09-18', '9876500004', 'sneha.gupta@jklu.edu.in'),
(9,  'Kabir Singh',      '2001-05-30', '9876500005', 'kabir.singh@jklu.edu.in'),
(10, 'Ishita Roy',       '2004-01-11', '9876500006', 'ishita.roy@jklu.edu.in'),
(11, 'Devendra Verma',   '2002-08-19', '9876500007', 'devendra.verma@jklu.edu.in'),
(12, 'Meera Joshi',      '2003-10-03', '9876500008', 'meera.joshi@jklu.edu.in'),
(13, 'Arjun Choudhary',  '2004-04-28', '9876500009', 'arjun.choudhary@jklu.edu.in'),
(14, 'Tanvi Kulkarni',   '2003-06-15', '9876500010', 'tanvi.kulkarni@jklu.edu.in');

-- ============================================================================
-- 2. SEED STAFF
-- ============================================================================
INSERT INTO STAFF (Staff_ID, Designation) VALUES
(1, 'Gym Manager & Operations Lead'),
(2, 'Front Desk & Facilities Supervisor');

-- ============================================================================
-- 3. SEED COACHES & SPECIALIZATIONS
-- ============================================================================
INSERT INTO COACH (Coach_ID) VALUES
(3),
(4);

INSERT INTO COACH_SPECIALIZATION (Coach_ID, Specialization) VALUES
(3, 'Strength & Conditioning'),
(3, 'Powerlifting'),
(3, 'Functional Hypertrophy'),
(4, 'Cardio Endurance'),
(4, 'Calisthenics & Mobility'),
(4, 'HIIT Training');

-- ============================================================================
-- 4. SEED MEMBERS
-- Status: Active, Inactive, Suspended
-- Level: Beginner, Intermediate, Advanced
-- Coaches: 3 (Rajesh) or 4 (Ananya)
-- Registered By: 1 (Vikram) or 2 (Sunita)
-- ============================================================================
INSERT INTO MEMBER (Member_ID, Enrollment_No, Registration_Date, Status, Experience_Level, Coach_ID, Registered_By) VALUES
(5,  '2022BTECH001', '2024-01-10', 'Active',    'Beginner',     3, 1),
(6,  '2022BTECH045', '2024-01-12', 'Active',    'Intermediate', 4, 1),
(7,  '2021BBA012',   '2024-02-01', 'Active',    'Advanced',     3, 2),
(8,  '2023BDES019',  '2024-02-15', 'Active',    'Beginner',     4, 1),
(9,  '2021BTECH088', '2024-03-01', 'Active',    'Intermediate', 3, 2),
(10, '2023BTECH104', '2024-03-10', 'Active',    'Beginner',     4, 2),
(11, '2022BBA055',   '2024-04-05', 'Active',    'Intermediate', 3, 1),
(12, '2022BDES031',  '2024-04-18', 'Inactive',  'Beginner',     4, 2),
(13, '2024BTECH015', '2024-05-02', 'Active',    'Beginner',     3, 1),
(14, '2023BBA072',   '2024-05-15', 'Active',    'Intermediate', 4, 2);

-- ============================================================================
-- 5. SEED WORKOUT PLANS & MEMBER_WORKOUT_PLAN
-- ============================================================================
INSERT INTO WORKOUT_PLAN (Plan_ID, Plan_Name, Target_Level, Duration_Weeks, Workout_Frequency, Coach_ID) VALUES
(1, 'Foundational Full Body Circuit', 'Beginner',     6,  '3 days/week', 3),
(2, 'Push-Pull-Legs Hypertrophy Split', 'Intermediate', 10, '5 days/week', 3),
(3, 'High Intensity Cardio & Conditioning', 'Intermediate', 8, '4 days/week', 4),
(4, 'Elite Powerlifting Protocol',    'Advanced',    12, '4 days/week', 3),
(5, 'Mobility & Core Endurance',      'Beginner',     6,  '3 days/week', 4);

INSERT INTO MEMBER_WORKOUT_PLAN (Member_ID, Plan_ID, Start_Date) VALUES
(5, 1, '2024-01-15'),
(6, 3, '2024-01-20'),
(7, 4, '2024-02-05'),
(8, 5, '2024-02-20'),
(9, 2, '2024-03-05'),
(10, 1, '2024-03-15'),
(11, 2, '2024-04-10'),
(12, 5, '2024-04-22'),
(13, 1, '2024-05-08'),
(14, 3, '2024-05-20');

-- ============================================================================
-- 6. SEED INDUCTIONS
-- Member 13 and 14 intentionally have Pending/Scheduled or Missed to test rules
-- ============================================================================
INSERT INTO INDUCTION (Induction_ID, Induction_Date, Status, Member_ID, Coach_ID) VALUES
(1,  '2024-01-12', 'Completed', 5,  3),
(2,  '2024-01-15', 'Completed', 6,  4),
(3,  '2024-02-03', 'Completed', 7,  3),
(4,  '2024-02-18', 'Completed', 8,  4),
(5,  '2024-03-03', 'Completed', 9,  3),
(6,  '2024-03-12', 'Completed', 10, 4),
(7,  '2024-04-08', 'Completed', 11, 3),
(8,  '2024-04-20', 'Completed', 12, 4),
(9,  '2024-05-05', 'Missed',    13, 3), -- Member 13 missed induction
(10, '2024-05-18', 'Scheduled', 14, 4); -- Member 14 scheduled (pending)

-- ============================================================================
-- 7. SEED FITNESS RECORDS (Progressive multi-month data for trend charts)
-- Height in meters, Weight in kg
-- ============================================================================
INSERT INTO FITNESS_RECORD (Record_ID, Record_Date, Weight, Height, Body_Fat, Member_ID, Coach_ID) VALUES
-- Aarav Sharma (5) - Normal range progressing
(1,  '2024-01-15', 78.50, 1.76, 23.5, 5, 3),
(2,  '2024-02-16', 76.80, 1.76, 22.0, 5, 3),
(3,  '2024-03-18', 75.20, 1.76, 20.8, 5, 3),
(4,  '2024-04-20', 73.90, 1.76, 19.5, 5, 3),

-- Priya Patel (6) - Normal range
(5,  '2024-01-20', 58.00, 1.63, 24.2, 6, 4),
(6,  '2024-02-22', 56.80, 1.63, 23.0, 6, 4),
(7,  '2024-03-25', 55.50, 1.63, 22.1, 6, 4),
(8,  '2024-04-28', 54.80, 1.63, 21.4, 6, 4),

-- Rohan Mehta (7) - Heavy/Overweight powerlifter
(9,  '2024-02-10', 92.50, 1.78, 25.4, 7, 3),
(10, '2024-03-12', 91.00, 1.78, 24.0, 7, 3),
(11, '2024-04-15', 89.80, 1.78, 23.1, 7, 3),

-- Sneha Gupta (8) - Underweight category for alert testing (< 18.5 BMI)
(12, '2024-02-22', 44.00, 1.62, 17.0, 8, 4),
(13, '2024-03-24', 45.20, 1.62, 17.5, 8, 4),
(14, '2024-04-25', 46.00, 1.62, 17.8, 8, 4),

-- Kabir Singh (9) - High BMI (> 28.0) for alert testing
(15, '2024-03-08', 96.00, 1.80, 27.5, 9, 3),
(16, '2024-04-10', 94.50, 1.80, 26.2, 9, 3),

-- Ishita Roy (10) - Normal
(17, '2024-03-18', 52.00, 1.60, 22.0, 10, 4),
(18, '2024-04-20', 51.50, 1.60, 21.5, 10, 4),

-- Devendra Verma (11) - Normal
(19, '2024-04-12', 71.00, 1.74, 19.8, 11, 3);

-- ============================================================================
-- 8. SEED EQUIPMENT
-- ============================================================================
INSERT INTO EQUIPMENT (Equipment_ID, Equipment_Name, Location, Condition_Status) VALUES
(1, 'Commercial Treadmill T-800',  'Cardio Zone A',        'Operational'),
(2, 'Elliptical Cross-Trainer E2', 'Cardio Zone A',        'Operational'),
(3, 'Olympic Power Cage & Barbell','Free Weights Zone',    'Operational'),
(4, 'Dual Cable Pulley Crossover', 'Resistance Zone',      'Needs Service'),
(5, 'Leg Press & Hack Squat 45deg','Lower Body Machines',  'Operational'),
(6, 'Seated Chest Press Machine',  'Upper Body Machines',  'Under Maintenance'),
(7, 'Concept 2 RowErg Rower',      'Functional Cross Zone','Operational'),
(8, 'Adjustable Dumbbell Set #1',  'Free Weights Zone',    'Operational');

-- ============================================================================
-- 9. SEED ATTENDANCE (Recent days including today's date for dashboard KPIs)
-- ============================================================================
INSERT INTO ATTENDANCE (Attendance_ID, Attendance_Date, Check_In_Time, Check_Out_Time, Member_ID) VALUES
-- Past 3 weeks sessions
(1,  CURDATE() - INTERVAL 12 DAY, '07:15:00', '08:30:00', 5),
(2,  CURDATE() - INTERVAL 12 DAY, '08:00:00', '09:10:00', 6),
(3,  CURDATE() - INTERVAL 11 DAY, '17:30:00', '19:00:00', 7),
(4,  CURDATE() - INTERVAL 11 DAY, '18:15:00', '19:25:00', 9),
(5,  CURDATE() - INTERVAL 10 DAY, '07:00:00', '08:15:00', 5),
(6,  CURDATE() - INTERVAL 10 DAY, '08:10:00', '09:20:00', 8),
(7,  CURDATE() - INTERVAL 9 DAY,  '17:00:00', '18:30:00', 10),
(8,  CURDATE() - INTERVAL 8 DAY,  '06:45:00', '08:00:00', 6),
(9,  CURDATE() - INTERVAL 8 DAY,  '18:00:00', '19:30:00', 7),
(10, CURDATE() - INTERVAL 7 DAY,  '07:30:00', '08:45:00', 5),
(11, CURDATE() - INTERVAL 6 DAY,  '17:15:00', '18:40:00', 9),
(12, CURDATE() - INTERVAL 5 DAY,  '08:00:00', '09:15:00', 6),
(13, CURDATE() - INTERVAL 4 DAY,  '18:30:00', '20:00:00', 7),
(14, CURDATE() - INTERVAL 4 DAY,  '07:15:00', '08:30:00', 11),
(15, CURDATE() - INTERVAL 3 DAY,  '17:00:00', '18:15:00', 8),
(16, CURDATE() - INTERVAL 2 DAY,  '06:50:00', '08:10:00', 5),
(17, CURDATE() - INTERVAL 2 DAY,  '18:00:00', '19:20:00', 9),
(18, CURDATE() - INTERVAL 1 DAY,  '07:30:00', '08:45:00', 6),
(19, CURDATE() - INTERVAL 1 DAY,  '17:45:00', '19:00:00', 10),
(20, CURDATE() - INTERVAL 1 DAY,  '18:15:00', '19:40:00', 7),
-- Today's attendance (Active check-ins and completed)
(21, CURDATE(),                   '07:00:00', '08:20:00', 5),
(22, CURDATE(),                   '07:45:00', '09:00:00', 6),
(23, CURDATE(),                   '11:30:00', NULL,       7), -- Currently in gym
(24, CURDATE(),                   '12:00:00', NULL,       9); -- Currently in gym

-- ============================================================================
-- 10. SEED EQUIPMENT USAGE (Only by members with completed inductions)
-- ============================================================================
INSERT INTO EQUIPMENT_USAGE (Usage_ID, Usage_Date, Start_Time, End_Time, Member_ID, Equipment_ID) VALUES
(1,  CURDATE() - INTERVAL 5 DAY, '07:15:00', '07:45:00', 5, 1),
(2,  CURDATE() - INTERVAL 5 DAY, '07:50:00', '08:25:00', 5, 3),
(3,  CURDATE() - INTERVAL 4 DAY, '08:05:00', '08:40:00', 6, 2),
(4,  CURDATE() - INTERVAL 4 DAY, '08:45:00', '09:10:00', 6, 7),
(5,  CURDATE() - INTERVAL 3 DAY, '18:35:00', '19:30:00', 7, 3),
(6,  CURDATE() - INTERVAL 3 DAY, '19:35:00', '20:00:00', 7, 5),
(7,  CURDATE() - INTERVAL 2 DAY, '17:20:00', '18:00:00', 9, 8),
(8,  CURDATE() - INTERVAL 2 DAY, '18:05:00', '18:40:00', 9, 4),
(9,  CURDATE() - INTERVAL 1 DAY, '07:35:00', '08:15:00', 5, 1),
(10, CURDATE() - INTERVAL 1 DAY, '08:20:00', '08:50:00', 5, 8),
(11, CURDATE() - INTERVAL 1 DAY, '18:20:00', '19:10:00', 7, 3),
(12, CURDATE(),                  '07:10:00', '07:40:00', 5, 1);

-- ============================================================================
-- 11. SEED MAINTENANCE RECORDS (Weak Entity of EQUIPMENT)
-- Primary Key is (Equipment_ID, Maintenance_ID)
-- ============================================================================
INSERT INTO MAINTENANCE_RECORD (Equipment_ID, Maintenance_ID, Maintenance_Date, Maintenance_Type, Staff_ID, Notes) VALUES
(1, 1, '2024-01-15', 'Belt Lubrication & Alignment',   1, 'Applied high-grade silicone lubricant.'),
(1, 2, '2024-03-20', 'Motor Drive Roller Check',       1, 'Inspected bearings, tension within spec.'),
(2, 1, '2024-02-10', 'Resistance Mechanism Calibration', 2, 'Magnetic resistance calibrated.'),
(3, 1, '2024-01-08', 'Safety Pins & Uprights Check',   1, 'All safety catches torqued.'),
(3, 2, '2024-04-05', 'Barbell Knurling Cleaning',      2, 'Disinfected and brushed oxidation off bar.'),
(4, 1, '2024-02-15', 'Cable Tension Inspection',       1, 'Slight fraying noted on left pulley.'),
(6, 1, '2024-04-12', 'Hydraulic Seat Bushing Repair',  2, 'Awaiting new bushing pin from manufacturer.'),
(7, 1, '2024-03-01', 'Flywheel & Chain Greasing',      1, 'Chain lubricated with mineral oil.');
