-- ============================================================================
-- JKLU GYM MANAGEMENT SYSTEM - DATABASE SCHEMA
-- Target Database: MySQL 8.0+
-- Database Name: jklu_gym
-- ============================================================================

CREATE DATABASE IF NOT EXISTS jklu_gym
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE jklu_gym;

-- Drop views if existing
DROP VIEW IF EXISTS v_member_bmi_history;
DROP VIEW IF EXISTS v_equipment_usage_duration;

-- Drop tables in reverse topological dependency order
DROP TABLE IF EXISTS MAINTENANCE_RECORD;
DROP TABLE IF EXISTS EQUIPMENT_USAGE;
DROP TABLE IF EXISTS ATTENDANCE;
DROP TABLE IF EXISTS FITNESS_RECORD;
DROP TABLE IF EXISTS MEMBER_WORKOUT_PLAN;
DROP TABLE IF EXISTS WORKOUT_PLAN;
DROP TABLE IF EXISTS INDUCTION;
DROP TABLE IF EXISTS COACH_SPECIALIZATION;
DROP TABLE IF EXISTS MEMBER;
DROP TABLE IF EXISTS COACH;
DROP TABLE IF EXISTS STAFF;
DROP TABLE IF EXISTS EQUIPMENT;
DROP TABLE IF EXISTS PERSON;

-- ============================================================================
-- 1. BASE ENTITY: PERSON (Superclass)
-- ============================================================================
CREATE TABLE PERSON (
    Person_ID INT AUTO_INCREMENT PRIMARY KEY,
    Name VARCHAR(100) NOT NULL,
    DOB DATE NOT NULL,
    Phone VARCHAR(20) NOT NULL,
    College_Email VARCHAR(120) NOT NULL UNIQUE,
    Created_At TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_person_email CHECK (College_Email LIKE '%@%')
) ENGINE=InnoDB;

-- ============================================================================
-- 2. SPECIALIZATION SUBCLASSES (ISA disjoint, total: Member_ID, Coach_ID, Staff_ID = Person_ID)
-- ============================================================================

-- STAFF Subclass
CREATE TABLE STAFF (
    Staff_ID INT PRIMARY KEY,
    Designation VARCHAR(100) NOT NULL,
    CONSTRAINT fk_staff_person FOREIGN KEY (Staff_ID)
        REFERENCES PERSON(Person_ID)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- COACH Subclass
CREATE TABLE COACH (
    Coach_ID INT PRIMARY KEY,
    CONSTRAINT fk_coach_person FOREIGN KEY (Coach_ID)
        REFERENCES PERSON(Person_ID)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- Multivalued attribute for COACH: Specialization table (1NF/3NF compliance)
CREATE TABLE COACH_SPECIALIZATION (
    Coach_ID INT NOT NULL,
    Specialization VARCHAR(80) NOT NULL,
    PRIMARY KEY (Coach_ID, Specialization),
    CONSTRAINT fk_spec_coach FOREIGN KEY (Coach_ID)
        REFERENCES COACH(Coach_ID)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- MEMBER Subclass
CREATE TABLE MEMBER (
    Member_ID INT PRIMARY KEY,
    Enrollment_No VARCHAR(30) NOT NULL UNIQUE,
    Registration_Date DATE NOT NULL,
    Status ENUM('Active', 'Inactive', 'Suspended') NOT NULL DEFAULT 'Active',
    Experience_Level ENUM('Beginner', 'Intermediate', 'Advanced') NOT NULL DEFAULT 'Beginner',
    Coach_ID INT NOT NULL,
    Registered_By INT NOT NULL,
    CONSTRAINT fk_member_person FOREIGN KEY (Member_ID)
        REFERENCES PERSON(Person_ID)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_member_coach FOREIGN KEY (Coach_ID)
        REFERENCES COACH(Coach_ID)
        ON UPDATE CASCADE,
    CONSTRAINT fk_member_staff FOREIGN KEY (Registered_By)
        REFERENCES STAFF(Staff_ID)
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================================
-- 3. WORKOUT PLANS & JUNCTIONS
-- ============================================================================
CREATE TABLE WORKOUT_PLAN (
    Plan_ID INT AUTO_INCREMENT PRIMARY KEY,
    Plan_Name VARCHAR(120) NOT NULL,
    Target_Level ENUM('Beginner', 'Intermediate', 'Advanced') NOT NULL,
    Duration_Weeks INT NOT NULL,
    Workout_Frequency VARCHAR(80) NOT NULL, -- e.g., '3 days/week', '5 days/week'
    Coach_ID INT NOT NULL,
    CONSTRAINT chk_plan_duration CHECK (Duration_Weeks > 0),
    CONSTRAINT fk_plan_coach FOREIGN KEY (Coach_ID)
        REFERENCES COACH(Coach_ID)
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- Member M:N Workout Plan junction table with Start_Date
CREATE TABLE MEMBER_WORKOUT_PLAN (
    Member_ID INT NOT NULL,
    Plan_ID INT NOT NULL,
    Start_Date DATE NOT NULL,
    PRIMARY KEY (Member_ID, Plan_ID),
    CONSTRAINT fk_mwp_member FOREIGN KEY (Member_ID)
        REFERENCES MEMBER(Member_ID)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_mwp_plan FOREIGN KEY (Plan_ID)
        REFERENCES WORKOUT_PLAN(Plan_ID)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================================
-- 4. INDUCTIONS
-- ============================================================================
CREATE TABLE INDUCTION (
    Induction_ID INT AUTO_INCREMENT PRIMARY KEY,
    Induction_Date DATE NOT NULL,
    Status ENUM('Scheduled', 'Completed', 'Missed') NOT NULL DEFAULT 'Scheduled',
    Member_ID INT NOT NULL,
    Coach_ID INT NOT NULL,
    CONSTRAINT fk_induction_member FOREIGN KEY (Member_ID)
        REFERENCES MEMBER(Member_ID)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_induction_coach FOREIGN KEY (Coach_ID)
        REFERENCES COACH(Coach_ID)
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================================
-- 5. FITNESS RECORDS
-- Note: Weight in kg, Height in meters. BMI is derived via view.
-- ============================================================================
CREATE TABLE FITNESS_RECORD (
    Record_ID INT AUTO_INCREMENT PRIMARY KEY,
    Record_Date DATE NOT NULL,
    Weight DECIMAL(5, 2) NOT NULL, -- Weight in kg (e.g. 72.50)
    Height DECIMAL(4, 2) NOT NULL, -- Height in meters (e.g. 1.75)
    Body_Fat DECIMAL(4, 1) NULL,   -- Percentage (e.g. 18.5)
    Member_ID INT NOT NULL,
    Coach_ID INT NOT NULL,
    CONSTRAINT chk_fit_weight CHECK (Weight > 0.0),
    CONSTRAINT chk_fit_height CHECK (Height > 0.0),
    CONSTRAINT chk_fit_fat CHECK (Body_Fat IS NULL OR (Body_Fat >= 0.0 AND Body_Fat <= 100.0)),
    CONSTRAINT fk_fit_member FOREIGN KEY (Member_ID)
        REFERENCES MEMBER(Member_ID)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_fit_coach FOREIGN KEY (Coach_ID)
        REFERENCES COACH(Coach_ID)
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================================
-- 6. ATTENDANCE
-- ============================================================================
CREATE TABLE ATTENDANCE (
    Attendance_ID INT AUTO_INCREMENT PRIMARY KEY,
    Attendance_Date DATE NOT NULL,
    Check_In_Time TIME NOT NULL,
    Check_Out_Time TIME NULL,
    Member_ID INT NOT NULL,
    CONSTRAINT chk_att_times CHECK (Check_Out_Time IS NULL OR Check_Out_Time > Check_In_Time),
    CONSTRAINT fk_att_member FOREIGN KEY (Member_ID)
        REFERENCES MEMBER(Member_ID)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================================
-- 7. EQUIPMENT & USAGE
-- ============================================================================
CREATE TABLE EQUIPMENT (
    Equipment_ID INT AUTO_INCREMENT PRIMARY KEY,
    Equipment_Name VARCHAR(100) NOT NULL,
    Location VARCHAR(100) NOT NULL,
    Condition_Status ENUM('Operational', 'Needs Service', 'Under Maintenance', 'Decommissioned') NOT NULL DEFAULT 'Operational'
) ENGINE=InnoDB;

CREATE TABLE EQUIPMENT_USAGE (
    Usage_ID INT AUTO_INCREMENT PRIMARY KEY,
    Usage_Date DATE NOT NULL,
    Start_Time TIME NOT NULL,
    End_Time TIME NOT NULL,
    Member_ID INT NOT NULL,
    Equipment_ID INT NOT NULL,
    CONSTRAINT chk_usage_times CHECK (End_Time > Start_Time),
    CONSTRAINT fk_use_member FOREIGN KEY (Member_ID)
        REFERENCES MEMBER(Member_ID)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_use_equipment FOREIGN KEY (Equipment_ID)
        REFERENCES EQUIPMENT(Equipment_ID)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================================
-- 8. MAINTENANCE RECORD (Weak Entity of EQUIPMENT)
-- Primary Key is (Equipment_ID, Maintenance_ID)
-- Maintenance_ID is a partial key within the parent equipment scope.
-- ============================================================================
CREATE TABLE MAINTENANCE_RECORD (
    Equipment_ID INT NOT NULL,
    Maintenance_ID INT NOT NULL,
    Maintenance_Date DATE NOT NULL,
    Maintenance_Type VARCHAR(100) NOT NULL, -- e.g., 'Routine Lubrication', 'Belt Replacement', 'Cable Inspection'
    Staff_ID INT NOT NULL,
    Notes TEXT NULL,
    PRIMARY KEY (Equipment_ID, Maintenance_ID),
    CONSTRAINT fk_maint_equipment FOREIGN KEY (Equipment_ID)
        REFERENCES EQUIPMENT(Equipment_ID)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_maint_staff FOREIGN KEY (Staff_ID)
        REFERENCES STAFF(Staff_ID)
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================================
-- 9. VIEWS
-- ============================================================================

-- View 1: Member BMI History (Derived BMI = Weight / (Height^2))
CREATE OR REPLACE VIEW v_member_bmi_history AS
SELECT 
    fr.Record_ID,
    fr.Member_ID,
    p.Name AS Member_Name,
    m.Enrollment_No,
    fr.Coach_ID,
    cp.Name AS Coach_Name,
    fr.Record_Date,
    fr.Weight,
    fr.Height,
    fr.Body_Fat,
    ROUND(fr.Weight / (fr.Height * fr.Height), 2) AS BMI,
    CASE 
        WHEN (fr.Weight / (fr.Height * fr.Height)) < 18.5 THEN 'Underweight'
        WHEN (fr.Weight / (fr.Height * fr.Height)) BETWEEN 18.5 AND 24.9 THEN 'Normal'
        WHEN (fr.Weight / (fr.Height * fr.Height)) BETWEEN 25.0 AND 29.9 THEN 'Overweight'
        ELSE 'Obese'
    END AS BMI_Category
FROM FITNESS_RECORD fr
JOIN MEMBER m ON fr.Member_ID = m.Member_ID
JOIN PERSON p ON m.Member_ID = p.Person_ID
JOIN COACH c ON fr.Coach_ID = c.Coach_ID
JOIN PERSON cp ON c.Coach_ID = cp.Person_ID;

-- View 2: Equipment Usage Duration (Derived Duration in minutes)
CREATE OR REPLACE VIEW v_equipment_usage_duration AS
SELECT 
    eu.Usage_ID,
    eu.Usage_Date,
    eu.Start_Time,
    eu.End_Time,
    TIMESTAMPDIFF(MINUTE, 
        CAST(CONCAT(eu.Usage_Date, ' ', eu.Start_Time) AS DATETIME), 
        CAST(CONCAT(eu.Usage_Date, ' ', eu.End_Time) AS DATETIME)
    ) AS Duration_Minutes,
    eu.Member_ID,
    p.Name AS Member_Name,
    m.Enrollment_No,
    eu.Equipment_ID,
    e.Equipment_Name,
    e.Location,
    e.Condition_Status
FROM EQUIPMENT_USAGE eu
JOIN MEMBER m ON eu.Member_ID = m.Member_ID
JOIN PERSON p ON m.Member_ID = p.Person_ID
JOIN EQUIPMENT e ON eu.Equipment_ID = e.Equipment_ID;
