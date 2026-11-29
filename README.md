# JKLU Gym Management System Dashboard

A complete, responsive web dashboard and relational database management system for the JK Lakshmiipat University (JKLU) Gym, built strictly according to the ER design specification.

---

## 🏛️ System Architecture & ER Design

### ISA Specialization Hierarchy
- **`PERSON`** is the superclass (`Person_ID` PK, `Name`, `DOB`, `Phone`, `College_Email` UNIQUE).
- Specialized into **`MEMBER`**, **`COACH`**, and **`STAFF`** under **{disjoint, total}** constraints.
- Each subclass uses `Person_ID` directly as its primary and foreign key (`Member_ID`, `Coach_ID`, `Staff_ID` = `Person_ID`). No redundant separate surrogate keys.

### 3NF Relational Entities & Relationships
1. **Multivalued Attribute Elimination**: `COACH_SPECIALIZATION` stores multiple coaching disciplines per coach (`Coach_ID`, `Specialization`).
2. **Weak Entity**: `MAINTENANCE_RECORD` is an identifying weak entity of `EQUIPMENT`.
   - Primary Key: Composite `(Equipment_ID, Maintenance_ID)`.
   - `Maintenance_ID` is a partial key auto-numbered within the parent machine scope.
   - `ON DELETE CASCADE` removes maintenance history if equipment is deleted.
3. **Many-to-Many Relationship**: `MEMBER` $\leftrightarrow$ `WORKOUT_PLAN` through junction `MEMBER_WORKOUT_PLAN` with its own `Start_Date` attribute.
4. **Derived Attributes Expressed as Views**:
   - **`v_member_bmi_history`**: Derives $\text{BMI} = \frac{\text{Weight}}{\text{Height}^2}$ dynamically along with WHO classification (`Underweight`, `Normal`, `Overweight`, `Obese`).
   - **`v_equipment_usage_duration`**: Derives session workout duration in minutes dynamically from `Start_Time` and `End_Time`.
5. **Business Rule Enforcement**:
   - Equipment usage is strictly blocked on the backend if the member has not completed their mandatory safety `INDUCTION`.
   - Multi-step write transaction for member registration: inserts `PERSON` $\to$ `MEMBER` $\to$ queues `INDUCTION` atomically with rollback on failure.
   - Database checks: `Check_Out_Time > Check_In_Time`, `End_Time > Start_Time`, `Weight > 0`, `Height > 0`.

---

## 📁 Folder Structure

```text
jklu-gym-dashboard/
├── database/
│   ├── schema.sql        # Creates jklu_gym DB, 3NF tables, constraints, & 2 Views
│   ├── seed.sql          # Sample data (2 coaches, 2 staff, 10 members, plans, records, logs)
│   └── queries.sql       # Catalog of all parameterized production queries & reports
├── backend/
│   ├── app.py            # Flask REST API, input validation, DB transactions, static host
│   ├── requirements.txt  # Python dependencies (Flask, mysql-connector-python, python-dotenv)
│   └── .env.example      # Template for DB connection credentials
├── frontend/
│   ├── index.html        # Main analytics dashboard (KPIs, Chart.js, Alerts)
│   ├── members.html      # Member registration (transaction), directory, edit, delete
│   ├── inductions.html   # Safety orientation status updates
│   ├── fitness.html      # Evaluations, BMI view ledger, dual-axis progress chart
│   ├── attendance.html   # Front-desk check-in, check-out, live occupancy
│   ├── equipment.html    # Floor machinery condition, usage logging with induction check
│   ├── maintenance.html  # Weak entity maintenance logger & composite key ledger
│   ├── reports.html      # Interactive runner for ER analytical SQL reports
│   ├── css/
│   │   └── style.css     # JKLU Crimson/Navy custom responsive styling
│   └── js/
│       ├── api.js        # Shared fetch client, toasts, and navbar component
│       ├── dashboard.js  # Dashboard KPIs, Chart.js charts, and alert panels
│       ├── members.js    # Member transaction handler, search, and filtering
│       ├── inductions.js # Induction status updates
│       ├── fitness.js    # Fitness logging & Chart.js BMI tracker
│       ├── attendance.js # Daily check-in/out logic
│       ├── equipment.js  # Machine utilization & induction barrier check
│       ├── maintenance.js# Auto-numbering partial key maintenance logger
│       └── reports.js    # SQL report runner
└── README.md
```

---

## 🚀 Setup & Execution Guide

### Prerequisites
- **MySQL Server 8.0+** running locally or accessible via network.
- **Python 3.9+** installed.

---

### Step 1: Database Setup

Open your terminal or MySQL command line / Workbench:

#### Windows (Command Prompt or PowerShell)
```cmd
"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p < "jklu-gym-dashboard\database\schema.sql"
"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p < "jklu-gym-dashboard\database\seed.sql"
```

#### macOS / Linux
```bash
mysql -u root -p < jklu-gym-dashboard/database/schema.sql
mysql -u root -p < jklu-gym-dashboard/database/seed.sql
```

*(Enter your MySQL root password when prompted)*

---

### Step 2: Backend Configuration & Dependencies

1. Navigate to the backend directory:
   ```bash
   cd jklu-gym-dashboard/backend
   ```

2. Create a virtual environment (recommended):
   ```bash
   # Windows
   python -m venv venv
   .\venv\Scripts\activate

   # macOS / Linux
   python3 -m venv venv
   source venv/bin/activate
   ```

3. Install required Python packages:
   ```bash
   pip install -r requirements.txt
   ```

4. Configure your database credentials:
   Create a `.env` file (or set environment variables) matching your MySQL credentials:
   ```ini
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_actual_mysql_password
   DB_NAME=jklu_gym
   FLASK_PORT=5000
   FLASK_DEBUG=True
   ```

---

### Step 3: Run the Application

Start the Flask server from the `backend/` directory:

```bash
python app.py
```

The server automatically serves both the backend REST API under `/api` and the frontend interface directly:
👉 **Open your browser at:** [http://127.0.0.1:5000](http://127.0.0.1:5000)

---

## 🧪 Verification & Feature Walkthrough

| Feature | Location | ER Business Logic |
|---|---|---|
| **Live KPIs & Charts** | `index.html` | Aggregates active members, today's check-ins, pending inductions, and equipment alerts using Chart.js. |
| **Atomic Member Registration** | `members.html` | Submitting the registration form initiates a multi-step transaction creating `PERSON`, `MEMBER`, and `INDUCTION` records atomically. |
| **Induction Safety Clearance** | `inductions.html` | Toggle induction status to `Completed` or `Missed`. |
| **Induction Barrier Rule** | `equipment.html` | Attempting to log equipment usage for an uninducted member is blocked with an HTTP 403 and user warning. |
| **Derived BMI View** | `fitness.html` | Height and weight evaluations query `v_member_bmi_history` where BMI and category are computed in real-time. |
| **Front Desk Attendance** | `attendance.html` | Real-time check-in and check-out with occupancy tracking. |
| **Weak Entity Maintenance** | `maintenance.html` | Auto-numbers partial key `Maintenance_ID` per `Equipment_ID` under composite primary key `(Equipment_ID, Maintenance_ID)`. |
| **Analytical SQL Reports** | `reports.html` | Runs queries for uninducted members per coach, workout splits, BMI trends, and trainer specializations. |
| **Health Check Route** | `/api/health` | Returns real-time API uptime and MySQL connectivity status. |
