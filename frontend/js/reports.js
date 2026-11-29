document.addEventListener('DOMContentLoaded', async () => {
    renderNavbar('reports');
    
    // Load default report
    await runReport('uninducted-per-coach');

    // Tab buttons
    const buttons = document.querySelectorAll('[data-report-type]');
    buttons.forEach(btn => {
        btn.addEventListener('click', async (e) => {
            buttons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const type = btn.getAttribute('data-report-type');
            await runReport(type);
        });
    });
});

async function runReport(type) {
    const titleEl = document.getElementById('report-title');
    const descEl = document.getElementById('report-desc');
    const theadEl = document.getElementById('report-thead');
    const tbodyEl = document.getElementById('report-tbody');

    tbodyEl.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-muted"><div class="spinner-border spinner-border-sm me-2"></div>Running SQL Query...</td></tr>`;

    try {
        const res = await api.get(`/reports/${type}`);
        if (!res.success || !res.data) {
            tbodyEl.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-danger">Report generation failed.</td></tr>`;
            return;
        }

        const data = res.data;

        switch (type) {
            case 'uninducted-per-coach':
                titleEl.innerText = 'Members Without Completed Induction (Per Coach)';
                descEl.innerText = 'Aggregates all gym members grouped by their mentor coach who have not finished mandatory induction.';
                theadEl.innerHTML = `<tr><th>Coach ID</th><th>Coach Name</th><th>Uninducted Count</th><th>Members</th></tr>`;
                tbodyEl.innerHTML = data.map(r => `
                    <tr>
                        <td class="text-white">#${r.Coach_ID}</td>
                        <td class="fw-semibold text-white">${r.coach_name}</td>
                        <td><span class="badge ${r.uninducted_count > 0 ? 'badge-danger' : 'badge-active'}">${r.uninducted_count} Pending</span></td>
                        <td class="small text-muted">${r.member_names}</td>
                    </tr>
                `).join('');
                break;

            case 'plans-per-member':
                titleEl.innerText = 'Workout Plans Followed (M:N Relationship)';
                descEl.innerText = 'Details all members actively following structured workout programs designed by coaches.';
                theadEl.innerHTML = `<tr><th>Member</th><th>Plan Name</th><th>Level</th><th>Duration</th><th>Frequency</th><th>Designer Coach</th><th>Start Date</th></tr>`;
                tbodyEl.innerHTML = data.map(r => `
                    <tr>
                        <td class="fw-semibold text-white">${r.member_name} (${r.Enrollment_No})</td>
                        <td class="text-info">${r.Plan_Name}</td>
                        <td><span class="badge bg-secondary">${r.Target_Level}</span></td>
                        <td>${r.Duration_Weeks} Weeks</td>
                        <td>${r.Workout_Frequency}</td>
                        <td>${r.designer_coach}</td>
                        <td class="small text-muted">${r.Start_Date}</td>
                    </tr>
                `).join('');
                break;

            case 'bmi-trend':
                titleEl.innerText = 'Average BMI & Anthropometric Trend by Month';
                descEl.innerText = 'Monthly statistical distribution (Average, Min, Max BMI) evaluated from the fitness ledger.';
                theadEl.innerHTML = `<tr><th>Month</th><th>Avg BMI</th><th>Min BMI</th><th>Max BMI</th><th>Total Records</th></tr>`;
                tbodyEl.innerHTML = data.map(r => `
                    <tr>
                        <td class="fw-semibold text-white">${r.month}</td>
                        <td class="fw-bold text-info">${r.average_bmi}</td>
                        <td class="text-success">${r.min_bmi}</td>
                        <td class="text-warning">${r.max_bmi}</td>
                        <td><span class="badge bg-dark border border-secondary">${r.records_recorded}</span></td>
                    </tr>
                `).join('');
                break;

            case 'monthly-attendance':
                titleEl.innerText = 'Monthly Attendance Statistics';
                descEl.innerText = 'Campus gym operating days, total visits, and unique monthly active participants.';
                theadEl.innerHTML = `<tr><th>Month</th><th>Operating Days</th><th>Total Check-Ins</th><th>Unique Active Members</th></tr>`;
                tbodyEl.innerHTML = data.map(r => `
                    <tr>
                        <td class="fw-semibold text-white">${r.attendance_month}</td>
                        <td>${r.gym_operating_days} Days</td>
                        <td class="text-white">${r.total_checkins} visits</td>
                        <td><span class="badge badge-active">${r.unique_active_members} Members</span></td>
                    </tr>
                `).join('');
                break;

            case 'most-used-equipment':
                titleEl.innerText = 'Most Used Equipment & Machine Utilization';
                descEl.innerText = 'Equipment ranked by cumulative session logs and total usage minutes.';
                theadEl.innerHTML = `<tr><th>ID</th><th>Equipment Name</th><th>Location</th><th>Condition</th><th>Sessions</th><th>Total Minutes</th></tr>`;
                tbodyEl.innerHTML = data.map(r => `
                    <tr>
                        <td class="text-white">#${r.Equipment_ID}</td>
                        <td class="fw-semibold text-white">${r.Equipment_Name}</td>
                        <td class="text-muted small">${r.Location}</td>
                        <td><span class="badge ${r.Condition_Status === 'Operational' ? 'badge-active' : 'badge-danger'}">${r.Condition_Status}</span></td>
                        <td class="fw-bold text-white">${r.total_sessions}</td>
                        <td class="text-info">${r.total_duration_minutes} mins</td>
                    </tr>
                `).join('');
                break;

            case 'equipment-due-maintenance':
                titleEl.innerText = 'Equipment Requiring Maintenance or Inspection';
                descEl.innerText = 'Machines marked Needs Service/Under Maintenance or with no service logged in > 60 days.';
                theadEl.innerHTML = `<tr><th>ID</th><th>Equipment Name</th><th>Location</th><th>Current Condition</th><th>Last Serviced</th><th>Days Elapsed</th></tr>`;
                tbodyEl.innerHTML = data.map(r => `
                    <tr>
                        <td class="text-white">#${r.Equipment_ID}</td>
                        <td class="fw-semibold text-white">${r.Equipment_Name}</td>
                        <td class="text-muted small">${r.Location}</td>
                        <td><span class="badge badge-danger">${r.Condition_Status}</span></td>
                        <td>${r.last_serviced_on || '<span class="text-danger">Never Logged</span>'}</td>
                        <td class="text-warning fw-bold">${r.days_since_last_service > 900 ? 'Overdue' : r.days_since_last_service + ' days'}</td>
                    </tr>
                `).join('');
                break;

            case 'coaches-by-specialization':
                titleEl.innerText = 'Coaches Available by Specialization';
                descEl.innerText = 'Multivalued COACH_SPECIALIZATION 3NF table query mapping available trainer expertise.';
                theadEl.innerHTML = `<tr><th>Specialization Domain</th><th>Available Coaches</th><th>Coach Names</th></tr>`;
                tbodyEl.innerHTML = data.map(r => `
                    <tr>
                        <td class="fw-semibold text-white"><i class="bi bi-patch-check-fill text-danger me-2"></i>${r.Specialization}</td>
                        <td><span class="badge bg-secondary">${r.coach_count} Trainers</span></td>
                        <td class="text-info">${r.coaches}</td>
                    </tr>
                `).join('');
                break;
        }

    } catch (err) {
        tbodyEl.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-danger">Error: ${err.message}</td></tr>`;
    }
}
