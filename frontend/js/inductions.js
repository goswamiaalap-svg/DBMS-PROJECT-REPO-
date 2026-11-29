let inductionsList = [];

document.addEventListener('DOMContentLoaded', async () => {
    renderNavbar('inductions');
    await loadInductions();

    document.getElementById('filter-induction-status').addEventListener('change', applyInductionFilter);
    document.getElementById('search-induction').addEventListener('input', applyInductionFilter);
});

async function loadInductions() {
    try {
        const res = await api.get('/inductions');
        if (res.success && res.data) {
            inductionsList = res.data;
            renderInductionsTable(inductionsList);
        }
    } catch (err) {
        console.error('Failed to load inductions:', err);
        showToast('Error loading inductions: ' + err.message, 'danger');
    }
}

function applyInductionFilter() {
    const status = document.getElementById('filter-induction-status').value;
    const query = document.getElementById('search-induction').value.toLowerCase().trim();

    const filtered = inductionsList.filter(i => {
        const matchStatus = !status || i.Status === status;
        const matchQuery = !query || 
            (i.member_name && i.member_name.toLowerCase().includes(query)) ||
            (i.Enrollment_No && i.Enrollment_No.toLowerCase().includes(query)) ||
            (i.coach_name && i.coach_name.toLowerCase().includes(query));
        return matchStatus && matchQuery;
    });

    renderInductionsTable(filtered);
}

function renderInductionsTable(list) {
    const tbody = document.getElementById('inductions-tbody');
    if (!list || list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center py-4 text-muted">No inductions found.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(i => {
        let badge = 'badge-warning';
        if (i.Status === 'Completed') badge = 'badge-active';
        if (i.Status === 'Missed') badge = 'badge-danger';

        return `
            <tr>
                <td class="fw-semibold text-white">#${i.Induction_ID}</td>
                <td class="text-white">${i.Induction_Date}</td>
                <td>
                    <div class="fw-semibold text-white">${i.member_name}</div>
                    <small class="text-muted">Enrollment: ${i.Enrollment_No} (ID: ${i.Member_ID})</small>
                </td>
                <td>
                    <span class="text-white">${i.coach_name}</span>
                    <div class="small text-muted">Coach ID: ${i.Coach_ID}</div>
                </td>
                <td><span class="badge ${badge} px-2 py-1">${i.Status}</span></td>
                <td>
                    ${i.Status === 'Completed' 
                        ? '<span class="text-success small"><i class="bi bi-check-circle-fill me-1"></i>Cleared for Gym Equipment</span>'
                        : '<span class="text-danger small"><i class="bi bi-x-circle-fill me-1"></i>Equipment Usage Blocked</span>'}
                </td>
                <td class="text-end">
                    <div class="btn-group btn-group-sm">
                        <button class="btn btn-outline-success ${i.Status === 'Completed' ? 'disabled' : ''}" 
                                onclick="updateInductionStatus(${i.Induction_ID}, 'Completed')" 
                                title="Mark Completed">
                            <i class="bi bi-check-lg"></i>
                        </button>
                        <button class="btn btn-outline-warning ${i.Status === 'Scheduled' ? 'disabled' : ''}" 
                                onclick="updateInductionStatus(${i.Induction_ID}, 'Scheduled')" 
                                title="Set Scheduled">
                            <i class="bi bi-clock"></i>
                        </button>
                        <button class="btn btn-outline-danger ${i.Status === 'Missed' ? 'disabled' : ''}" 
                                onclick="updateInductionStatus(${i.Induction_ID}, 'Missed')" 
                                title="Mark Missed">
                            <i class="bi bi-x-lg"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

async function updateInductionStatus(inductionId, newStatus) {
    try {
        const res = await api.put(`/inductions/${inductionId}/status`, { status: newStatus });
        if (res.success) {
            showToast(res.message, 'success');
            await loadInductions();
        }
    } catch (err) {
        showToast('Failed to update status: ' + err.message, 'danger');
    }
}
