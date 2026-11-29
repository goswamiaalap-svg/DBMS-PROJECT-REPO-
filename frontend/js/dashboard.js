let charts = {};

document.addEventListener('DOMContentLoaded', async () => {
    renderNavbar('dashboard');
    await loadKPIs();
    await loadCharts();
    await loadAlerts();
});

async function loadKPIs() {
    try {
        const res = await api.get('/dashboard/kpis');
        if (res.success && res.data) {
            const d = res.data;
            document.getElementById('kpi-total-members').innerText = d.total_members ?? 0;
            document.getElementById('kpi-active-members').innerText = d.active_members ?? 0;
            document.getElementById('kpi-coaches').innerText = d.total_coaches ?? 0;
            document.getElementById('kpi-equipment').innerText = d.total_equipment ?? 0;
            document.getElementById('kpi-checkins').innerText = d.checkins_today ?? 0;
            document.getElementById('kpi-pending-inductions').innerText = d.pending_inductions ?? 0;
            document.getElementById('kpi-service-equipment').innerText = d.equipment_needing_service ?? 0;
        }
    } catch (err) {
        console.error('Failed to load KPIs:', err);
    }
}

async function loadCharts() {
    try {
        const res = await api.get('/dashboard/charts');
        if (!res.success || !res.data) return;
        const d = res.data;

        // Chart 1: Attendance per day (Last 30 Days)
        const ctxAtt = document.getElementById('chart-attendance').getContext('2d');
        const attLabels = d.attendance_trend.map(r => r.Attendance_Date);
        const attValues = d.attendance_trend.map(r => r.count);
        charts.attendance = new Chart(ctxAtt, {
            type: 'line',
            data: {
                labels: attLabels.length ? attLabels : ['No recent data'],
                datasets: [{
                    label: 'Check-ins',
                    data: attValues.length ? attValues : [0],
                    borderColor: '#f43f5e',
                    backgroundColor: 'rgba(244, 63, 94, 0.15)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.35,
                    pointBackgroundColor: '#f43f5e'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
                    y: { ticks: { color: '#94a3b8', stepSize: 1 }, grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true }
                }
            }
        });

        // Chart 2: Members by Experience Level (Doughnut)
        const ctxExp = document.getElementById('chart-experience').getContext('2d');
        const expLabels = d.experience_distribution.map(r => r.Experience_Level);
        const expValues = d.experience_distribution.map(r => r.count);
        charts.experience = new Chart(ctxExp, {
            type: 'doughnut',
            data: {
                labels: expLabels.length ? expLabels : ['None'],
                datasets: [{
                    data: expValues.length ? expValues : [1],
                    backgroundColor: ['#10b981', '#f59e0b', '#800000', '#06b6d4'],
                    borderColor: '#1e293b',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'bottom', labels: { color: '#cbd5e1', boxWidth: 12 } }
                }
            }
        });

        // Chart 3: Most Used Equipment (Horizontal Bar)
        const ctxEq = document.getElementById('chart-equipment').getContext('2d');
        const eqLabels = d.most_used_equipment.map(r => r.Equipment_Name);
        const eqValues = d.most_used_equipment.map(r => r.session_count);
        charts.equipment = new Chart(ctxEq, {
            type: 'bar',
            data: {
                labels: eqLabels.length ? eqLabels : ['No usage'],
                datasets: [{
                    label: 'Sessions',
                    data: eqValues.length ? eqValues : [0],
                    backgroundColor: 'rgba(245, 158, 11, 0.85)',
                    borderRadius: 6
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { ticks: { color: '#94a3b8', stepSize: 1 }, grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true },
                    y: { ticks: { color: '#cbd5e1' }, grid: { display: false } }
                }
            }
        });

        // Chart 4: Average BMI Trend by Month (Bar + Line)
        const ctxBmi = document.getElementById('chart-bmi').getContext('2d');
        const bmiLabels = d.bmi_trend.map(r => r.record_month);
        const bmiValues = d.bmi_trend.map(r => r.avg_bmi);
        charts.bmi = new Chart(ctxBmi, {
            type: 'bar',
            data: {
                labels: bmiLabels.length ? bmiLabels : ['No records'],
                datasets: [{
                    label: 'Average BMI',
                    data: bmiValues.length ? bmiValues : [0],
                    backgroundColor: 'rgba(6, 182, 212, 0.65)',
                    borderColor: '#06b6d4',
                    borderWidth: 1,
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
                    y: { min: 15, max: 32, ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } }
                }
            }
        });

        // Chart 5: Members per Coach (Bar)
        const ctxCoach = document.getElementById('chart-coach').getContext('2d');
        const coachLabels = d.members_per_coach.map(r => r.coach_name);
        const coachValues = d.members_per_coach.map(r => r.member_count);
        charts.coach = new Chart(ctxCoach, {
            type: 'bar',
            data: {
                labels: coachLabels.length ? coachLabels : ['None'],
                datasets: [{
                    label: 'Mentees',
                    data: coachValues.length ? coachValues : [0],
                    backgroundColor: 'rgba(128, 0, 0, 0.85)',
                    borderColor: '#f43f5e',
                    borderWidth: 1,
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { ticks: { color: '#cbd5e1' }, grid: { display: false } },
                    y: { ticks: { color: '#94a3b8', stepSize: 1 }, grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true }
                }
            }
        });

    } catch (err) {
        console.error('Failed to load charts:', err);
    }
}

async function loadAlerts() {
    try {
        const res = await api.get('/dashboard/alerts');
        if (!res.success || !res.data) return;
        const d = res.data;

        // 1. BMI Alerts
        const bmiBody = document.getElementById('alert-bmi-list');
        if (!d.bmi_alerts || d.bmi_alerts.length === 0) {
            bmiBody.innerHTML = '<li class="list-group-item bg-transparent text-muted py-2">All members are within healthy BMI (18.5 - 24.9).</li>';
        } else {
            bmiBody.innerHTML = d.bmi_alerts.map(a => `
                <li class="list-group-item bg-transparent text-light border-secondary d-flex justify-content-between align-items-center py-2">
                    <div>
                        <span class="fw-semibold text-white">${a.member_name}</span>
                        <div class="text-muted small">${a.College_Email}</div>
                    </div>
                    <div class="text-end">
                        <span class="badge ${a.BMI < 18.5 ? 'badge-warning' : 'badge-danger'} px-2 py-1">BMI ${a.BMI}</span>
                        <div class="small text-muted">${a.BMI_Category}</div>
                    </div>
                </li>
            `).join('');
        }

        // 2. Equipment Maintenance Alerts
        const eqBody = document.getElementById('alert-equipment-list');
        if (!d.equipment_alerts || d.equipment_alerts.length === 0) {
            eqBody.innerHTML = '<li class="list-group-item bg-transparent text-muted py-2">All equipment operational & recently serviced.</li>';
        } else {
            eqBody.innerHTML = d.equipment_alerts.map(e => `
                <li class="list-group-item bg-transparent text-light border-secondary d-flex justify-content-between align-items-center py-2">
                    <div>
                        <span class="fw-semibold text-white">${e.Equipment_Name}</span>
                        <div class="text-muted small">${e.Location}</div>
                    </div>
                    <div class="text-end">
                        <span class="badge badge-danger px-2 py-1">${e.Condition_Status}</span>
                        <div class="small text-warning">${e.days_since_last_maint ? e.days_since_last_maint + ' days ago' : 'No service on record'}</div>
                    </div>
                </li>
            `).join('');
        }

        // 3. Pending Inductions Alerts
        const indBody = document.getElementById('alert-induction-list');
        if (!d.induction_alerts || d.induction_alerts.length === 0) {
            indBody.innerHTML = '<li class="list-group-item bg-transparent text-muted py-2">All members have completed orientation!</li>';
        } else {
            indBody.innerHTML = d.induction_alerts.map(m => `
                <li class="list-group-item bg-transparent text-light border-secondary d-flex justify-content-between align-items-center py-2">
                    <div>
                        <span class="fw-semibold text-white">${m.member_name}</span>
                        <div class="text-muted small">${m.Enrollment_No} | Coach: ${m.coach_name}</div>
                    </div>
                    <div class="text-end">
                        <span class="badge ${m.induction_status === 'Missed' ? 'badge-danger' : 'badge-warning'} px-2 py-1">${m.induction_status}</span>
                        <div class="small text-muted">${m.Induction_Date || 'Unscheduled'}</div>
                    </div>
                </li>
            `).join('');
        }

    } catch (err) {
        console.error('Failed to load alerts:', err);
    }
}
