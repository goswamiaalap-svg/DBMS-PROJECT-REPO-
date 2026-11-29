let membersList = [];
let coachesList = [];
let staffList = [];
let addMemberModal;
let editMemberModal;

document.addEventListener('DOMContentLoaded', async () => {
    renderNavbar('members');
    addMemberModal = new bootstrap.Modal(document.getElementById('modal-add-member'));
    editMemberModal = new bootstrap.Modal(document.getElementById('modal-edit-member'));

    await Promise.all([loadCoaches(), loadStaff()]);
    await loadMembers();

    // Event listeners
    document.getElementById('search-input').addEventListener('input', applyFilters);
    document.getElementById('filter-status').addEventListener('change', applyFilters);
    document.getElementById('filter-level').addEventListener('change', applyFilters);
    document.getElementById('filter-coach').addEventListener('change', applyFilters);

    document.getElementById('form-add-member').addEventListener('submit', handleAddMember);
    document.getElementById('form-edit-member').addEventListener('submit', handleEditMember);
});

async function loadCoaches() {
    try {
        const res = await api.get('/coaches');
        if (res.success && res.data) {
            coachesList = res.data;
            const populate = (selectId) => {
                const el = document.getElementById(selectId);
                if (!el) return;
                const current = el.value;
                el.innerHTML = '<option value="">-- Select Coach --</option>' + 
                    coachesList.map(c => `<option value="${c.Coach_ID}">${c.Name} (${c.specializations || 'Fitness'})</option>`).join('');
                if (current) el.value = current;
            };
            populate('add-coach');
            populate('edit-coach');
            
            // Filter dropdown
            const filterEl = document.getElementById('filter-coach');
            if (filterEl) {
                filterEl.innerHTML = '<option value="">All Coaches</option>' + 
                    coachesList.map(c => `<option value="${c.Coach_ID}">${c.Name}</option>`).join('');
            }
        }
    } catch (err) {
        console.error('Failed to load coaches:', err);
    }
}

async function loadStaff() {
    try {
        const res = await api.get('/staff');
        if (res.success && res.data) {
            staffList = res.data;
            const el = document.getElementById('add-staff');
            if (el) {
                el.innerHTML = '<option value="">-- Select Staff Handler --</option>' + 
                    staffList.map(s => `<option value="${s.Staff_ID}">${s.Name} (${s.Designation})</option>`).join('');
            }
        }
    } catch (err) {
        console.error('Failed to load staff:', err);
    }
}

async function loadMembers() {
    try {
        const res = await api.get('/members');
        if (res.success && res.data) {
            membersList = res.data;
            renderMembersTable(membersList);
        }
    } catch (err) {
        console.error('Failed to load members:', err);
        showToast('Error loading members: ' + err.message, 'danger');
    }
}

function applyFilters() {
    const q = document.getElementById('search-input').value.toLowerCase().trim();
    const status = document.getElementById('filter-status').value;
    const level = document.getElementById('filter-level').value;
    const coachId = document.getElementById('filter-coach').value;

    const filtered = membersList.filter(m => {
        const matchQ = !q || (m.Name && m.Name.toLowerCase().includes(q)) || 
                             (m.Enrollment_No && m.Enrollment_No.toLowerCase().includes(q)) || 
                             (m.College_Email && m.College_Email.toLowerCase().includes(q));
        const matchStatus = !status || m.Status === status;
        const matchLevel = !level || m.Experience_Level === level;
        const matchCoach = !coachId || String(m.Coach_ID) === String(coachId);
        return matchQ && matchStatus && matchLevel && matchCoach;
    });

    renderMembersTable(filtered);
}

function renderMembersTable(list) {
    const tbody = document.getElementById('members-tbody');
    if (!list || list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-muted">No members match criteria.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(m => {
        const statusBadge = m.Status === 'Active' ? 'badge-active' : (m.Status === 'Suspended' ? 'badge-danger' : 'badge-warning');
        return `
            <tr>
                <td class="fw-semibold text-white">${m.Member_ID}</td>
                <td>
                    <div class="fw-semibold text-white">${m.Name}</div>
                    <div class="small text-muted">${m.College_Email} | ${m.Phone}</div>
                </td>
                <td><span class="badge bg-dark border border-secondary">${m.Enrollment_No}</span></td>
                <td><span class="badge ${statusBadge} px-2 py-1">${m.Status}</span></td>
                <td><span class="badge bg-secondary">${m.Experience_Level}</span></td>
                <td>
                    <div>${m.coach_name}</div>
                    <small class="text-muted">Staff: ${m.staff_name}</small>
                </td>
                <td class="small text-muted">${m.Registration_Date}</td>
                <td class="text-end">
                    <button class="btn btn-sm btn-outline-info me-1" onclick="openEditModal(${m.Member_ID})">
                        <i class="bi bi-pencil"></i>
                    </button>
                    <button class="btn btn-sm btn-outline-danger" onclick="deleteMember(${m.Member_ID}, '${escapeJs(m.Name)}')">
                        <i class="bi bi-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

function escapeJs(str) {
    return (str || '').replace(/'/g, "\\'");
}

async function handleAddMember(e) {
    e.preventDefault();
    const payload = {
        name: document.getElementById('add-name').value.trim(),
        dob: document.getElementById('add-dob').value,
        phone: document.getElementById('add-phone').value.trim(),
        email: document.getElementById('add-email').value.trim(),
        enrollment_no: document.getElementById('add-enrollment').value.trim(),
        experience_level: document.getElementById('add-level').value,
        coach_id: parseInt(document.getElementById('add-coach').value),
        staff_id: parseInt(document.getElementById('add-staff').value),
        induction_date: document.getElementById('add-induction-date').value || null
    };

    try {
        const res = await api.post('/members', payload);
        if (res.success) {
            showToast('Member added & Induction scheduled in 1 transaction!', 'success');
            addMemberModal.hide();
            document.getElementById('form-add-member').reset();
            await loadMembers();
        }
    } catch (err) {
        showToast(err.message, 'danger');
    }
}

function openEditModal(memberId) {
    const member = membersList.find(m => m.Member_ID === memberId);
    if (!member) return;

    document.getElementById('edit-id').value = member.Member_ID;
    document.getElementById('edit-name').value = member.Name;
    document.getElementById('edit-phone').value = member.Phone;
    document.getElementById('edit-email').value = member.College_Email;
    document.getElementById('edit-status').value = member.Status;
    document.getElementById('edit-level').value = member.Experience_Level;
    document.getElementById('edit-coach').value = member.Coach_ID;

    editMemberModal.show();
}

async function handleEditMember(e) {
    e.preventDefault();
    const memberId = document.getElementById('edit-id').value;
    const payload = {
        name: document.getElementById('edit-name').value.trim(),
        phone: document.getElementById('edit-phone').value.trim(),
        email: document.getElementById('edit-email').value.trim(),
        status: document.getElementById('edit-status').value,
        experience_level: document.getElementById('edit-level').value,
        coach_id: parseInt(document.getElementById('edit-coach').value)
    };

    try {
        const res = await api.put(`/members/${memberId}`, payload);
        if (res.success) {
            showToast('Member details updated successfully!', 'success');
            editMemberModal.hide();
            await loadMembers();
        }
    } catch (err) {
        showToast(err.message, 'danger');
    }
}

async function deleteMember(memberId, name) {
    if (!confirm(`Are you sure you want to permanently delete member "${name}" (ID: ${memberId})?\nAll dependent records (Inductions, Attendance, Usage, Fitness) will be safely removed.`)) {
        return;
    }

    try {
        const res = await api.delete(`/members/${memberId}`);
        if (res.success) {
            showToast(res.message, 'success');
            await loadMembers();
        }
    } catch (err) {
        showToast('Failed to delete member: ' + err.message, 'danger');
    }
}
