let progressChart = null;
let membersList = [];
let coachesList = [];

document.addEventListener('DOMContentLoaded', async () => {
    renderNavbar('fitness');
    await Promise.all([loadMembersDropdown(), loadCoachesDropdown()]);
    await loadFitnessRecords();

    document.getElementById('filter-member').addEventListener('change', () => {
        loadFitnessRecords();
    });

    document.getElementById('form-add-fitness').addEventListener('submit', handleAddFitnessRecord);
});

async function loadMembersDropdown() {
    try {
        const res = await api.get('/members');
        if (res.success && res.data) {
            membersList = res.data;
            const options = membersList.map(m => `<option value="${m.Member_ID}">${m.Name} (${m.Enrollment_No})</option>`).join('');
            
            document.getElementById('add-fit-member').innerHTML = '<option value="">-- Choose Member --</option>' + options;
            document.getElementById('filter-member').innerHTML = '<option value="">All Members</option>' + options;
        }
    } catch (err) {
        console.error('Failed to load members:', err);
    }
}

async function loadCoachesDropdown() {
    try {
        const res = await api.get('/coaches');
        if (res.success && res.data) {
            coachesList = res.data;
            document.getElementById('add-fit-coach').innerHTML = '<option value="">-- Supervising Coach --</option>' + 
                coachesList.map(c => `<option value="${c.Coach_ID}">${c.Name}</option>`).join('');
        }
    } catch (err) {
        console.error('Failed to load coaches:', err);
    }
}

async function loadFitnessRecords() {
    const memberId = document.getElementById('filter-member').value;
    const url = memberId ? `/fitness?member_id=${memberId}` : '/fitness';

    try {
        const res = await api.get(url);
        if (res.success && res.data) {
            renderFitnessTable(res.data);
            updateProgressChart(res.data, memberId);
        }
    } catch (err) {
        console.error('Failed to load fitness data:', err);
        showToast('Error loading fitness records: ' + err.message, 'danger');
    }
}

function renderFitnessTable(records) {
    const tbody = document.getElementById('fitness-tbody');
    if (!records || records.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-muted">No fitness evaluations on file.</td></tr>`;
        return;
    }

    tbody.innerHTML = records.map(r => {
        let bmiBadge = 'badge-active';
        if (r.BMI_Category === 'Underweight') bmiBadge = 'badge-warning';
        if (r.BMI_Category === 'Overweight' || r.BMI_Category === 'Obese') bmiBadge = 'badge-danger';

        return `
            <tr>
                <td class="text-white small">${r.Record_Date}</td>
                <td>
                    <div class="fw-semibold text-white">${r.Member_Name}</div>
                    <small class="text-muted">${r.Enrollment_No}</small>
                </td>
                <td class="text-white">${r.Weight} kg</td>
                <td class="text-white">${r.Height} m</td>
                <td class="fw-bold text-info">${r.BMI}</td>
                <td><span class="badge ${bmiBadge}">${r.BMI_Category}</span></td>
                <td>${r.Body_Fat !== null ? r.Body_Fat + '%' : '<span class="text-muted">-</span>'}</td>
                <td class="small text-muted">${r.Coach_Name}</td>
            </tr>
        `;
    }).join('');
}

function updateProgressChart(records, memberId) {
    const ctx = document.getElementById('fitness-progress-chart').getContext('2d');
    
    // Sort chronological for graph display
    const sorted = [...records].reverse();
    const labels = sorted.map(r => `${r.Record_Date} (${r.Member_Name.split(' ')[0]})`);
    const bmiData = sorted.map(r => r.BMI);
    const weightData = sorted.map(r => r.Weight);

    if (progressChart) {
        progressChart.destroy();
    }

    progressChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels.length ? labels : ['No records'],
            datasets: [
                {
                    label: 'Derived BMI',
                    data: bmiData.length ? bmiData : [0],
                    borderColor: '#06b6d4',
                    backgroundColor: 'rgba(6, 182, 212, 0.15)',
                    tension: 0.3,
                    yAxisID: 'y'
                },
                {
                    label: 'Weight (kg)',
                    data: weightData.length ? weightData : [0],
                    borderColor: '#f59e0b',
                    backgroundColor: 'rgba(245, 158, 11, 0.1)',
                    borderDash: [5, 5],
                    tension: 0.3,
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            scales: {
                x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
                y: {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    title: { display: true, text: 'BMI', color: '#06b6d4' },
                    ticks: { color: '#94a3b8' },
                    grid: { color: 'rgba(255,255,255,0.05)' }
                },
                y1: {
                    type: 'linear',
                    display: true,
                    position: 'right',
                    title: { display: true, text: 'Weight (kg)', color: '#f59e0b' },
                    ticks: { color: '#94a3b8' },
                    grid: { drawOnChartArea: false }
                }
            },
            plugins: {
                legend: { labels: { color: '#e2e8f0' } }
            }
        }
    });
}

async function handleAddFitnessRecord(e) {
    e.preventDefault();
    const payload = {
        member_id: parseInt(document.getElementById('add-fit-member').value),
        coach_id: parseInt(document.getElementById('add-fit-coach').value),
        record_date: document.getElementById('add-fit-date').value || undefined,
        weight: parseFloat(document.getElementById('add-fit-weight').value),
        height: parseFloat(document.getElementById('add-fit-height').value),
        body_fat: document.getElementById('add-fit-fat').value ? parseFloat(document.getElementById('add-fit-fat').value) : null
    };

    try {
        const res = await api.post('/fitness', payload);
        if (res.success) {
            showToast('Fitness evaluation recorded! BMI calculated dynamically.', 'success');
            document.getElementById('form-add-fitness').reset();
            await loadFitnessRecords();
        }
    } catch (err) {
        showToast('Error: ' + err.message, 'danger');
    }
}
