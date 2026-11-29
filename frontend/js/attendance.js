let dailyAttendance = [];

document.addEventListener('DOMContentLoaded', async () => {
    renderNavbar('attendance');
    
    // Set date input to today
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('att-date-picker').value = today;

    await loadMembersDropdown();
    await loadDailyAttendance(today);

    document.getElementById('att-date-picker').addEventListener('change', (e) => {
        loadDailyAttendance(e.target.value);
    });

    document.getElementById('btn-checkin').addEventListener('click', handleCheckIn);
});

async function loadMembersDropdown() {
    try {
        const res = await api.get('/members');
        if (res.success && res.data) {
            const active = res.data.filter(m => m.Status === 'Active');
            document.getElementById('checkin-member-select').innerHTML = 
                '<option value="">-- Select Member to Check In --</option>' +
                active.map(m => `<option value="${m.Member_ID}">${m.Name} (${m.Enrollment_No})</option>`).join('');
        }
    } catch (err) {
        console.error('Failed to load members for attendance:', err);
    }
}

async function loadDailyAttendance(dateStr) {
    try {
        const res = await api.get(`/attendance/daily?date=${dateStr}`);
        if (res.success && res.data) {
            dailyAttendance = res.data;
            renderAttendanceTable(dailyAttendance);
            
            // Calculate active now vs total
            const total = dailyAttendance.length;
            const inGym = dailyAttendance.filter(a => !a.Check_Out_Time).length;
            document.getElementById('stat-total-today').innerText = total;
            document.getElementById('stat-in-gym').innerText = inGym;
        }
    } catch (err) {
        console.error('Failed to load attendance:', err);
        showToast('Error loading attendance: ' + err.message, 'danger');
    }
}

function renderAttendanceTable(list) {
    const tbody = document.getElementById('attendance-tbody');
    if (!list || list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-muted">No check-in activity recorded for selected date.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(a => {
        const isInGym = !a.Check_Out_Time;
        return `
            <tr>
                <td class="fw-semibold text-white">#${a.Attendance_ID}</td>
                <td>
                    <div class="fw-semibold text-white">${a.member_name}</div>
                    <small class="text-muted">Enrollment: ${a.Enrollment_No}</small>
                </td>
                <td class="text-white"><i class="bi bi-box-arrow-in-right text-success me-1"></i>${a.Check_In_Time}</td>
                <td>
                    ${a.Check_Out_Time 
                        ? `<span class="text-white"><i class="bi bi-box-arrow-right text-danger me-1"></i>${a.Check_Out_Time}</span>` 
                        : '<span class="badge badge-active px-2 py-1"><i class="bi bi-record-fill me-1"></i>In Gym</span>'}
                </td>
                <td>
                    ${isInGym 
                        ? '<span class="badge bg-success-subtle text-success border border-success-subtle">Workout in Progress</span>' 
                        : '<span class="badge bg-secondary">Session Completed</span>'}
                </td>
                <td class="text-end">
                    ${isInGym 
                        ? `<button class="btn btn-sm btn-outline-warning" onclick="handleCheckOut(${a.Attendance_ID})">
                             <i class="bi bi-door-closed me-1"></i>Check Out
                           </button>` 
                        : '<span class="small text-muted">Finished</span>'}
                </td>
            </tr>
        `;
    }).join('');
}

async function handleCheckIn() {
    const memberId = document.getElementById('checkin-member-select').value;
    if (!memberId) {
        showToast('Please select a member to check in', 'warning');
        return;
    }

    try {
        const res = await api.post('/attendance/checkin', { member_id: parseInt(memberId) });
        if (res.success) {
            showToast(res.message, 'success');
            const currentDate = document.getElementById('att-date-picker').value;
            await loadDailyAttendance(currentDate);
        }
    } catch (err) {
        showToast(err.message, 'danger');
    }
}

async function handleCheckOut(attendanceId) {
    try {
        const res = await api.post('/attendance/checkout', { attendance_id: attendanceId });
        if (res.success) {
            showToast(res.message, 'success');
            const currentDate = document.getElementById('att-date-picker').value;
            await loadDailyAttendance(currentDate);
        }
    } catch (err) {
        showToast(err.message, 'danger');
    }
}
