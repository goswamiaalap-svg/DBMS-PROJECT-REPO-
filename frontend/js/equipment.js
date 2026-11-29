let equipmentList = [];
let membersList = [];

document.addEventListener('DOMContentLoaded', async () => {
    renderNavbar('equipment');
    await Promise.all([loadEquipment(), loadMembers()]);
    await loadUsageHistory();

    document.getElementById('form-log-usage').addEventListener('submit', handleLogUsage);
});

async function loadEquipment() {
    try {
        const res = await api.get('/equipment');
        if (res.success && res.data) {
            equipmentList = res.data;
            renderEquipmentGrid(equipmentList);

            // Populate log usage dropdown
            const el = document.getElementById('usage-equipment');
            el.innerHTML = '<option value="">-- Select Machine / Station --</option>' +
                equipmentList.map(e => `<option value="${e.Equipment_ID}">${e.Equipment_Name} (${e.Location}) - [${e.Condition_Status}]</option>`).join('');
        }
    } catch (err) {
        console.error('Failed to load equipment:', err);
        showToast('Error loading equipment: ' + err.message, 'danger');
    }
}

async function loadMembers() {
    try {
        const res = await api.get('/members');
        if (res.success && res.data) {
            membersList = res.data;
            const el = document.getElementById('usage-member');
            el.innerHTML = '<option value="">-- Choose Member --</option>' +
                membersList.map(m => `<option value="${m.Member_ID}">${m.Name} (${m.Enrollment_No})</option>`).join('');
        }
    } catch (err) {
        console.error('Failed to load members:', err);
    }
}

function renderEquipmentGrid(list) {
    const grid = document.getElementById('equipment-grid');
    if (!list || list.length === 0) {
        grid.innerHTML = '<div class="col-12 text-center text-muted py-4">No equipment registered.</div>';
        return;
    }

    grid.innerHTML = list.map(e => {
        let statusBadge = 'badge-active';
        if (e.Condition_Status === 'Needs Service') statusBadge = 'badge-warning';
        if (e.Condition_Status === 'Under Maintenance' || e.Condition_Status === 'Decommissioned') statusBadge = 'badge-danger';

        return `
            <div class="col-md-3 col-sm-6">
                <div class="jklu-card p-3 h-100 d-flex flex-column justify-content-between">
                    <div>
                        <div class="d-flex justify-content-between align-items-start mb-2">
                            <span class="badge ${statusBadge}">${e.Condition_Status}</span>
                            <span class="small text-muted">ID #${e.Equipment_ID}</span>
                        </div>
                        <h6 class="fw-bold text-white mb-1">${e.Equipment_Name}</h6>
                        <div class="small text-muted mb-2"><i class="bi bi-geo-alt me-1"></i>${e.Location}</div>
                    </div>
                    <div class="pt-2 border-top border-secondary d-flex justify-content-between align-items-center">
                        <span class="small text-muted">Usage Sessions:</span>
                        <span class="badge bg-dark border border-secondary text-light">${e.usage_count || 0}</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

async function loadUsageHistory() {
    try {
        const res = await api.get('/equipment/usage');
        if (res.success && res.data) {
            renderUsageTable(res.data);
        }
    } catch (err) {
        console.error('Failed to load equipment usage:', err);
    }
}

function renderUsageTable(list) {
    const tbody = document.getElementById('usage-tbody');
    if (!list || list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-muted">No usage logged yet.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(u => `
        <tr>
            <td class="text-white small">${u.Usage_Date}</td>
            <td class="fw-semibold text-white">${u.Equipment_Name}</td>
            <td>
                <div>${u.Member_Name}</div>
                <small class="text-muted">${u.Enrollment_No}</small>
            </td>
            <td class="text-muted small">${u.Start_Time} - ${u.End_Time}</td>
            <td><span class="badge bg-dark border border-secondary text-info fw-bold">${u.Duration_Minutes} mins</span></td>
            <td><span class="badge bg-secondary">${u.Location}</span></td>
        </tr>
    `).join('');
}

async function handleLogUsage(e) {
    e.preventDefault();
    const alertBox = document.getElementById('usage-business-rule-alert');
    alertBox.classList.add('d-none');

    const payload = {
        member_id: parseInt(document.getElementById('usage-member').value),
        equipment_id: parseInt(document.getElementById('usage-equipment').value),
        usage_date: document.getElementById('usage-date').value || undefined,
        start_time: document.getElementById('usage-start-time').value,
        end_time: document.getElementById('usage-end-time').value
    };

    try {
        const res = await api.post('/equipment/usage', payload);
        if (res.success) {
            showToast('Equipment workout session logged!', 'success');
            document.getElementById('form-log-usage').reset();
            await Promise.all([loadEquipment(), loadUsageHistory()]);
        }
    } catch (err) {
        // Render explicit business rule error if uninducted
        alertBox.innerText = err.message;
        alertBox.classList.remove('d-none');
        showToast('Operation Blocked: ' + err.message, 'danger');
    }
}
