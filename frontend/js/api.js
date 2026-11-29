/**
 * JKLU Gym Dashboard - Shared API Client & UI Helpers
 */

const API_BASE = '/api';

const api = {
    async get(endpoint) {
        try {
            const res = await fetch(`${API_BASE}${endpoint}`);
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || `HTTP error ${res.status}`);
            }
            return data;
        } catch (err) {
            console.error(`API GET error on ${endpoint}:`, err);
            throw err;
        }
    },

    async post(endpoint, payload) {
        try {
            const res = await fetch(`${API_BASE}${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || `HTTP error ${res.status}`);
            }
            return data;
        } catch (err) {
            console.error(`API POST error on ${endpoint}:`, err);
            throw err;
        }
    },

    async put(endpoint, payload) {
        try {
            const res = await fetch(`${API_BASE}${endpoint}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || `HTTP error ${res.status}`);
            }
            return data;
        } catch (err) {
            console.error(`API PUT error on ${endpoint}:`, err);
            throw err;
        }
    },

    async delete(endpoint) {
        try {
            const res = await fetch(`${API_BASE}${endpoint}`, {
                method: 'DELETE'
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || `HTTP error ${res.status}`);
            }
            return data;
        } catch (err) {
            console.error(`API DELETE error on ${endpoint}:`, err);
            throw err;
        }
    }
};

/**
 * Toast notification banner for responsive feedback
 */
function showToast(message, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'position-fixed bottom-0 end-0 p-3';
        container.style.zIndex = '9999';
        document.body.appendChild(container);
    }

    const toastEl = document.createElement('div');
    const bgClass = type === 'success' ? 'bg-success text-white' : (type === 'danger' ? 'bg-danger text-white' : 'bg-warning text-dark');
    toastEl.className = `toast align-items-center ${bgClass} border-0 show shadow-lg mb-2`;
    toastEl.role = 'alert';
    toastEl.innerHTML = `
        <div class="d-flex">
            <div class="toast-body fw-medium">${message}</div>
            <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
        </div>
    `;
    container.appendChild(toastEl);
    setTimeout(() => {
        toastEl.remove();
    }, 4500);
}

/**
 * Common Navbar renderer for DRY page structure
 */
function renderNavbar(activePage) {
    const navPlaceholder = document.getElementById('navbar-placeholder');
    if (!navPlaceholder) return;

    const navLinks = [
        { id: 'dashboard', name: 'Dashboard', href: 'index.html', icon: 'bi-speedometer2' },
        { id: 'members', name: 'Members', href: 'members.html', icon: 'bi-people' },
        { id: 'inductions', name: 'Inductions', href: 'inductions.html', icon: 'bi-shield-check' },
        { id: 'fitness', name: 'Fitness & BMI', href: 'fitness.html', icon: 'bi-heart-pulse' },
        { id: 'attendance', name: 'Attendance', href: 'attendance.html', icon: 'bi-calendar-check' },
        { id: 'equipment', name: 'Equipment', href: 'equipment.html', icon: 'bi-hdd-rack' },
        { id: 'maintenance', name: 'Maintenance', href: 'maintenance.html', icon: 'bi-tools' },
        { id: 'reports', name: 'SQL Reports', href: 'reports.html', icon: 'bi-graph-up' }
    ];

    let linksHtml = navLinks.map(link => {
        const isActive = activePage === link.id ? 'active' : '';
        return `
            <li class="nav-item">
                <a class="nav-link ${isActive}" href="${link.href}">
                    <i class="bi ${link.icon} me-1"></i>${link.name}
                </a>
            </li>
        `;
    }).join('');

    navPlaceholder.innerHTML = `
        <nav class="navbar navbar-expand-lg navbar-dark navbar-jklu sticky-top py-2">
            <div class="container-fluid px-4">
                <a class="navbar-brand d-flex align-items-center gap-2" href="index.html">
                    <span class="navbar-brand-badge">JKLU</span>
                    <span class="fw-bold tracking-wide text-white">GYM SYSTEM</span>
                </a>
                <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#gymNav">
                    <span class="navbar-toggler-icon"></span>
                </button>
                <div class="collapse navbar-collapse" id="gymNav">
                    <ul class="navbar-nav ms-auto mb-2 mb-lg-0 gap-1">
                        ${linksHtml}
                    </ul>
                </div>
            </div>
        </nav>
    `;
}
