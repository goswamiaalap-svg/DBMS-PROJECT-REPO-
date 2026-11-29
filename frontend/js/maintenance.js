let equipmentList = [];
let staffList = [];
let maintenanceRecords = [];

document.addEventListener('DOMContentLoaded', async () => {
    renderNavbar('maintenance');
    await Promise.all([loadEquipmentDropdown(), loadStaffDropdown()]);
    await loadMaintenanceRecords();

    document.getElementById('filter-equipment').addEventListener('change', () => {
        loadMaintenanceRecords();
    });

    document.getElementById('form-add-maintenance').addEventListener('submit', handleAddMaintenance);
});

async function loadEquipmentDropdown() {
    try {
        const res = await api.get('/equipment');
        if (res.success && res.data) {
            equipmentList = res.data;
            const options = equipmentList.map(e => `<option value="${e.Equipment_ID}">${e.Equipment_Name} - [${e.Condition_Status}]</option>`).join('');
            
            document.getElementById('maint-equipment').innerHTML = '<option value="">-- Choose Equipment --</option>' + options;
            document.getElementById('filter-equipment').innerHTML = '<option value="">All Equipment</option>' + options;
        }
    } catch (err) {
        console.error('Failed to load equipment:', err);
    }
}

async function loadStaffDropdown() {
    try {
        const res = await api.get('/staff');
        if (res.success && res.data) {
            staffList = res.data;
            document.getElementById('maint-staff').innerHTML = '<option value="">-- Technician / Staff Member --</option>' +
                staffList.map(s => `<option value="${s.Staff_ID}">${s.Name} (${s.Designation})</option>`).join('');
        }
    } catch (err) {
        console.error('Failed to load staff:', err);
    }
}

async function loadMaintenanceRecords() {
    const eqId = document.getElementById('filter-equipment').value;
    const url = eqId ? `/maintenance?equipment_id=${eqId}` : '/maintenance';

    try {
        const res = await api.get(url);
        if (res.success && res.data) {
            maintenanceRecords = res.data;
            renderMaintenanceTable(maintenanceRecords);
        }
    } catch (err) {
        console.error('Failed to load maintenance records:', err);
        showToast('Error loading maintenance: ' + err.message, 'danger');
    }
}

function renderMaintenanceTable(list) {
    const tbody = document.getElementById('maintenance-tbody');
    if (!list || list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center py-4 text-muted">No maintenance service records on file.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(m => `
        <tr>
            <td class="fw-semibold text-white">#${m.Equipment_ID} - M${m.Maintenance_ID}</td>
            <td class="text-white small">${m.Maintenance_Date}</td>
            <td>
                <div class="fw-semibold text-white">${m.Equipment_Name}</div>
                <small class="text-muted">${m.Location}</small>
            </td>
            <td><span class="badge bg-dark border border-secondary text-warning">${m.Maintenance_Type}</span></td>
            <td>
                <div>${m.staff_name}</div>
                <small class="text-muted">Staff ID: ${m.Staff_ID}</small>
            </td>
            <td><span class="badge ${m.Condition_Status === 'Operational' ? 'badge-active' : 'badge-warning'}">${m.Condition_Status}</span></td>
            <td class="small text-muted">${m.Notes || '-'}</td>
        </tr>
    `).join('');
}

async function handleAddMaintenance(e) {
    e.preventDefault();
    const payload = {
        equipment_id: parseInt(document.getElementById('maint-equipment').value),
        staff_id: parseInt(document.getElementById('maint-staff').value),
        maintenance_type: document.getElementById('maint-type').value.trim(),
        maintenance_date: document.getElementById('maint-date').value || undefined,
        condition_status: document.getElementById('maint-condition').value,
        notes: document.getElementById('maint-notes').value.trim() || null
    };

    try {
        const res = await api.post('/maintenance', payload);
        if (res.success) {
            showToast(`Maintenance logged! Generated partial key M${res.maintenance_id} for Eq #${res.equipment_id}`, 'success');
            document.getElementById('form-add-maintenance').reset();
            await Promise.all([loadEquipmentDropdown(), loadMaintenanceRecords()]);
        }
    } catch (err) {
        showToast('Error: ' + err.message, 'danger');
    }
}
