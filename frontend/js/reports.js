/**
 * Executive SQL Reports & Analytics Client
 * Handles on-demand fetching, client-side caching (60s), shimmering skeletons,
 * retry states, CSV export, and View SQL viewer.
 */

let currentReportType = 'uninducted-per-coach';
let currentReportData = [];
let currentReportSql = '';
const reportsCache = {};

document.addEventListener('DOMContentLoaded', async () => {
    renderNavbar('reports');

    // Tab buttons
    const buttons = document.querySelectorAll('[data-report-type]');
    buttons.forEach(btn => {
        btn.addEventListener('click', async (e) => {
            if (btn.classList.contains('active')) return;
            buttons.forEach(b => {
                b.classList.remove('active');
                const spinner = b.querySelector('.spinner-border');
                if (spinner) spinner.remove();
            });
            btn.classList.add('active');
            currentReportType = btn.getAttribute('data-report-type');
            await runReport(currentReportType, btn);
        });
    });

    // Retry Button
    const retryBtn = document.getElementById('btn-retry');
    if (retryBtn) {
        retryBtn.addEventListener('click', async () => {
            const activeBtn = document.querySelector(`[data-report-type="${currentReportType}"]`);
            delete reportsCache[currentReportType];
            await runReport(currentReportType, activeBtn);
        });
    }

    // Export CSV Button
    const exportBtn = document.getElementById('btn-export-csv');
    if (exportBtn) {
        exportBtn.addEventListener('click', exportCsv);
    }

    // Copy SQL Button
    const copySqlBtn = document.getElementById('btn-copy-sql');
    if (copySqlBtn) {
        copySqlBtn.addEventListener('click', () => {
            if (!currentReportSql) return;
            navigator.clipboard.writeText(currentReportSql);
            showToast('SQL query copied to clipboard!', 'success');
        });
    }

    // Load initial default report on demand
    const initialBtn = document.querySelector(`[data-report-type="${currentReportType}"]`);
    await runReport(currentReportType, initialBtn);
});

function showSkeleton(cols = 4, rows = 5) {
    const theadEl = document.getElementById('report-thead');
    const tbodyEl = document.getElementById('report-tbody');
    const errorContainer = document.getElementById('error-container');
    const tableContainer = document.getElementById('table-container');

    errorContainer.classList.add('d-none');
    tableContainer.classList.remove('d-none');

    let skeletonHeader = '<tr>';
    for (let c = 0; c < cols; c++) {
        skeletonHeader += `<th><div class="skeleton-box" style="width: 70%;"></div></th>`;
    }
    skeletonHeader += '</tr>';
    theadEl.innerHTML = skeletonHeader;

    let skeletonRows = '';
    for (let r = 0; r < rows; r++) {
        skeletonRows += '<tr class="skeleton-row">';
        for (let c = 0; c < cols; c++) {
            skeletonRows += `<td><div class="skeleton-box" style="width: ${Math.floor(Math.random() * 40 + 50)}%;"></div></td>`;
        }
        skeletonRows += '</tr>';
    }
    tbodyEl.innerHTML = skeletonRows;
}

async function runReport(type, activeTabBtn) {
    const titleEl = document.getElementById('report-title');
    const descEl = document.getElementById('report-desc');
    const theadEl = document.getElementById('report-thead');
    const tbodyEl = document.getElementById('report-tbody');
    const resultChip = document.getElementById('result-chip');
    const sqlCodeDisplay = document.getElementById('sql-code-display');
    const errorContainer = document.getElementById('error-container');
    const errorMsg = document.getElementById('error-message');
    const tableContainer = document.getElementById('table-container');

    // Add spinner to active tab
    if (activeTabBtn) {
        const existingSpinner = activeTabBtn.querySelector('.spinner-border');
        if (!existingSpinner) {
            const spinner = document.createElement('span');
            spinner.className = 'spinner-border spinner-border-sm ms-2';
            spinner.setAttribute('role', 'status');
            activeTabBtn.appendChild(spinner);
        }
    }

    // Set Report Titles & Meta
    const meta = getReportMeta(type);
    titleEl.innerText = meta.title;
    descEl.innerText = meta.desc;

    showSkeleton(meta.colCount, 5);
    const startTime = performance.now();

    try {
        let res;
        const now = Date.now();
        if (reportsCache[type] && now - reportsCache[type].timestamp < 60000) {
            res = reportsCache[type].data;
        } else {
            res = await api.get(`/reports/${type}`);
            reportsCache[type] = { data: res, timestamp: now };
        }

        const elapsedMs = Math.round(performance.now() - startTime);

        if (!res.success || !res.data) {
            throw new Error(res.error || 'Server returned invalid response');
        }

        currentReportData = res.data;
        currentReportSql = res.sql || '';
        sqlCodeDisplay.innerText = currentReportSql || '-- SQL unavailable';

        // Update result chip
        resultChip.innerText = `${currentReportData.length} rows - ${elapsedMs} ms`;
        resultChip.classList.remove('d-none');

        // Render Table Headers & Body
        renderReportTable(type, currentReportData, theadEl, tbodyEl);

    } catch (err) {
        tableContainer.classList.add('d-none');
        errorContainer.classList.remove('d-none');
        errorMsg.innerText = err.message;
        resultChip.classList.add('d-none');
        console.error('Report error:', err);
    } finally {
        if (activeTabBtn) {
            const spinner = activeTabBtn.querySelector('.spinner-border');
            if (spinner) spinner.remove();
        }
    }
}

function getReportMeta(type) {
    switch (type) {
        case 'uninducted-per-coach':
            return {
                title: 'Members Without Completed Induction (Per Coach)',
                desc: 'Aggregates gym members grouped by their assigned mentor coach who have not finished mandatory induction.',
                colCount: 4
            };
        case 'plans-per-member':
            return {
                title: 'Workout Plans Followed (M:N Relationship)',
                desc: 'Details members actively following structured workout programs designed by coaches.',
                colCount: 7
            };
        case 'bmi-trend':
            return {
                title: 'Average BMI & Anthropometric Trend by Month',
                desc: 'Monthly statistical distribution (Average, Min, Max BMI) evaluated dynamically from the fitness ledger.',
                colCount: 5
            };
        case 'monthly-attendance':
            return {
                title: 'Monthly Attendance Statistics',
                desc: 'Campus gym operating days, total visits, and unique monthly active participants.',
                colCount: 4
            };
        case 'most-used-equipment':
            return {
                title: 'Most Used Equipment & Machine Utilization',
                desc: 'Equipment ranked by cumulative session logs and total usage duration in minutes.',
                colCount: 6
            };
        case 'equipment-due-maintenance':
            return {
                title: 'Equipment Requiring Maintenance or Inspection',
                desc: 'Machines marked Needs Service/Under Maintenance or with no service logged in > 60 days.',
                colCount: 6
            };
        case 'coaches-by-specialization':
            return {
                title: 'Coaches Available by Specialization Domain',
                desc: 'Multivalued COACH_SPECIALIZATION 3NF table query mapping available trainer expertise.',
                colCount: 3
            };
        default:
            return { title: 'SQL Report', desc: 'Analytical query results', colCount: 4 };
    }
}

function renderReportTable(type, data, theadEl, tbodyEl) {
    if (data.length === 0) {
        theadEl.innerHTML = `<tr><th>Results</th></tr>`;
        tbodyEl.innerHTML = `<tr><td class="text-center py-4 text-muted">No records found matching this report.</td></tr>`;
        return;
    }

    switch (type) {
        case 'uninducted-per-coach':
            theadEl.innerHTML = `<tr><th>Coach ID</th><th>Coach Name</th><th class="num-col">Pending Count</th><th>Member Names</th></tr>`;
            tbodyEl.innerHTML = data.map(r => `
                <tr>
                    <td class="tabular-nums">#${r.Coach_ID}</td>
                    <td class="fw-semibold">${r.coach_name}</td>
                    <td class="num-col"><span class="badge ${r.uninducted_count > 0 ? 'badge-warning' : 'badge-active'}">${r.uninducted_count} Pending</span></td>
                    <td class="text-muted small">${r.member_names}</td>
                </tr>
            `).join('');
            break;

        case 'plans-per-member':
            theadEl.innerHTML = `<tr><th>Member</th><th>Plan Name</th><th>Level</th><th class="num-col">Duration</th><th>Frequency</th><th>Designer Coach</th><th>Start Date</th></tr>`;
            tbodyEl.innerHTML = data.map(r => `
                <tr>
                    <td class="fw-semibold">${r.member_name} <span class="text-muted small">(${r.Enrollment_No})</span></td>
                    <td class="fw-medium">${r.Plan_Name}</td>
                    <td><span class="badge badge-secondary">${r.Target_Level}</span></td>
                    <td class="num-col tabular-nums">${r.Duration_Weeks} wks</td>
                    <td>${r.Workout_Frequency}</td>
                    <td>${r.designer_coach}</td>
                    <td class="text-muted small tabular-nums">${r.Start_Date}</td>
                </tr>
            `).join('');
            break;

        case 'bmi-trend':
            theadEl.innerHTML = `<tr><th>Month</th><th class="num-col">Avg BMI</th><th class="num-col">Min BMI</th><th class="num-col">Max BMI</th><th class="num-col">Total Records</th></tr>`;
            tbodyEl.innerHTML = data.map(r => `
                <tr>
                    <td class="fw-semibold tabular-nums">${r.month}</td>
                    <td class="num-col fw-bold tabular-nums">${r.average_bmi}</td>
                    <td class="num-col tabular-nums text-muted">${r.min_bmi}</td>
                    <td class="num-col tabular-nums text-muted">${r.max_bmi}</td>
                    <td class="num-col"><span class="badge badge-secondary tabular-nums">${r.records_recorded}</span></td>
                </tr>
            `).join('');
            break;

        case 'monthly-attendance':
            theadEl.innerHTML = `<tr><th>Month</th><th class="num-col">Operating Days</th><th class="num-col">Total Check-Ins</th><th class="num-col">Unique Active</th></tr>`;
            tbodyEl.innerHTML = data.map(r => `
                <tr>
                    <td class="fw-semibold tabular-nums">${r.attendance_month}</td>
                    <td class="num-col tabular-nums">${r.gym_operating_days} days</td>
                    <td class="num-col tabular-nums font-semibold">${r.total_checkins} visits</td>
                    <td class="num-col"><span class="badge badge-active tabular-nums">${r.unique_active_members} members</span></td>
                </tr>
            `).join('');
            break;

        case 'most-used-equipment':
            theadEl.innerHTML = `<tr><th>ID</th><th>Equipment Name</th><th>Location</th><th>Condition</th><th class="num-col">Sessions</th><th class="num-col">Total Minutes</th></tr>`;
            tbodyEl.innerHTML = data.map(r => `
                <tr>
                    <td class="tabular-nums">#${r.Equipment_ID}</td>
                    <td class="fw-semibold">${r.Equipment_Name}</td>
                    <td class="text-muted small">${r.Location}</td>
                    <td><span class="badge ${r.Condition_Status === 'Operational' ? 'badge-active' : 'badge-danger'}">${r.Condition_Status}</span></td>
                    <td class="num-col tabular-nums fw-semibold">${r.total_sessions}</td>
                    <td class="num-col tabular-nums">${r.total_duration_minutes} mins</td>
                </tr>
            `).join('');
            break;

        case 'equipment-due-maintenance':
            theadEl.innerHTML = `<tr><th>ID</th><th>Equipment Name</th><th>Location</th><th>Current Condition</th><th>Last Serviced</th><th class="num-col">Days Elapsed</th></tr>`;
            tbodyEl.innerHTML = data.map(r => `
                <tr>
                    <td class="tabular-nums">#${r.Equipment_ID}</td>
                    <td class="fw-semibold">${r.Equipment_Name}</td>
                    <td class="text-muted small">${r.Location}</td>
                    <td><span class="badge ${r.Condition_Status === 'Operational' ? 'badge-warning' : 'badge-danger'}">${r.Condition_Status}</span></td>
                    <td class="tabular-nums">${r.last_serviced_on || '<span class="text-danger">Never</span>'}</td>
                    <td class="num-col tabular-nums fw-bold">${r.days_since_last_service > 900 ? 'Overdue' : r.days_since_last_service + ' d'}</td>
                </tr>
            `).join('');
            break;

        case 'coaches-by-specialization':
            theadEl.innerHTML = `<tr><th>Specialization Domain</th><th class="num-col">Trainer Count</th><th>Coach Names</th></tr>`;
            tbodyEl.innerHTML = data.map(r => `
                <tr>
                    <td class="fw-semibold">${r.Specialization}</td>
                    <td class="num-col"><span class="badge badge-secondary tabular-nums">${r.coach_count} Trainers</span></td>
                    <td class="fw-medium">${r.coaches}</td>
                </tr>
            `).join('');
            break;
    }
}

function exportCsv() {
    if (!currentReportData || currentReportData.length === 0) {
        showToast('No data to export.', 'warning');
        return;
    }

    const headers = Object.keys(currentReportData[0]);
    const csvRows = [headers.join(',')];

    for (const row of currentReportData) {
        const values = headers.map(header => {
            const val = row[header] === null || row[header] === undefined ? '' : String(row[header]);
            const escaped = val.replace(/"/g, '""');
            return `"${escaped}"`;
        });
        csvRows.push(values.join(','));
    }

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', `${currentReportType}_report.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('Report exported as CSV successfully!', 'success');
}
