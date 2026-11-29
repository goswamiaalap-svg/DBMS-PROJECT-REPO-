/**
 * JKLU Gym Dashboard - Shared API Client & UI Helpers
 * Optimized with AbortController 8s timeout and cached calls
 */

const API_BASE = '/api';

const api = {
    async get(endpoint, timeoutMs = 8000) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);

        try {
            const res = await fetch(`${API_BASE}${endpoint}`, {
                signal: controller.signal
            });
            clearTimeout(timer);
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || `HTTP error ${res.status}`);
            }
            return data;
        } catch (err) {
            clearTimeout(timer);
            if (err.name === 'AbortError') {
                throw new Error('Request timed out after 8 seconds. Please check your connection or retry.');
            }
            console.error(`API GET error on ${endpoint}:`, err);
            throw err;
        }
    },

    async post(endpoint, payload, timeoutMs = 8000) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);

        try {
            const res = await fetch(`${API_BASE}${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: controller.signal
            });
            clearTimeout(timer);
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || `HTTP error ${res.status}`);
            }
            return data;
        } catch (err) {
            clearTimeout(timer);
            if (err.name === 'AbortError') {
                throw new Error('Request timed out after 8 seconds. Please check your connection or retry.');
            }
            console.error(`API POST error on ${endpoint}:`, err);
            throw err;
        }
    },

    async put(endpoint, payload, timeoutMs = 8000) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);

        try {
            const res = await fetch(`${API_BASE}${endpoint}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: controller.signal
            });
            clearTimeout(timer);
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || `HTTP error ${res.status}`);
            }
            return data;
        } catch (err) {
            clearTimeout(timer);
            if (err.name === 'AbortError') {
                throw new Error('Request timed out after 8 seconds.');
            }
            console.error(`API PUT error on ${endpoint}:`, err);
            throw err;
        }
    },

    async delete(endpoint, timeoutMs = 8000) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);

        try {
            const res = await fetch(`${API_BASE}${endpoint}`, {
                method: 'DELETE',
                signal: controller.signal
            });
            clearTimeout(timer);
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || `HTTP error ${res.status}`);
            }
            return data;
        } catch (err) {
            clearTimeout(timer);
            if (err.name === 'AbortError') {
                throw new Error('Request timed out after 8 seconds.');
            }
            console.error(`API DELETE error on ${endpoint}:`, err);
            throw err;
        }
    }
};

/**
 * Toast / Alert Notification Helper
 */
function showToast(message, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'toast-container position-fixed bottom-0 end-0 p-3';
        container.style.zIndex = '9999';
        document.body.appendChild(container);
    }

    const toastEl = document.createElement('div');
    toastEl.className = `toast align-items-center text-bg-${type} border-0 show shadow-sm mb-2`;
    toastEl.setAttribute('role', 'alert');
    toastEl.setAttribute('aria-live', 'assertive');
    toastEl.setAttribute('aria-atomic', 'true');

    toastEl.innerHTML = `
        <div class="d-flex">
            <div class="toast-body d-flex align-items-center gap-2">
                <i class="bi ${type === 'success' ? 'bi-check-circle-fill' : type === 'danger' ? 'bi-exclamation-triangle-fill' : 'bi-info-circle-fill'}"></i>
                <span>${message}</span>
            </div>
            <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
        </div>
    `;

    container.appendChild(toastEl);
    setTimeout(() => {
        toastEl.classList.remove('show');
        setTimeout(() => toastEl.remove(), 200);
    }, 4000);
}

/**
 * Common Navbar renderer for DRY page structure
 * Aligned with 1200px container and responsive toggle
 */
function renderNavbar(activePage) {
    const navPlaceholder = document.getElementById('navbar-placeholder');
    if (!navPlaceholder) return;

    const navItems = [
        { id: 'dashboard', label: 'Dashboard', icon: 'bi-grid-1x2', href: 'index.html' },
        { id: 'members', label: 'Members', icon: 'bi-people', href: 'members.html' },
        { id: 'inductions', label: 'Inductions', icon: 'bi-shield-check', href: 'inductions.html' },
        { id: 'fitness', label: 'Fitness & BMI', icon: 'bi-heart-pulse', href: 'fitness.html' },
        { id: 'attendance', label: 'Attendance', icon: 'bi-calendar-check', href: 'attendance.html' },
        { id: 'equipment', label: 'Equipment', icon: 'bi-hdd-rack', href: 'equipment.html' },
        { id: 'maintenance', label: 'Maintenance', icon: 'bi-tools', href: 'maintenance.html' },
        { id: 'reports', label: 'SQL Reports', icon: 'bi-file-earmark-code', href: 'reports.html' }
    ];

    const linksHtml = navItems.map(item => `
        <li class="nav-item">
            <a class="nav-link ${activePage === item.id ? 'active' : ''}" href="${item.href}">
                <i class="bi ${item.icon} me-1"></i>${item.label}
            </a>
        </li>
    `).join('');

    navPlaceholder.innerHTML = `
        <nav class="navbar navbar-expand-lg navbar-jklu sticky-top py-2">
            <div class="site-container d-flex align-items-center justify-content-between">
                <a class="navbar-brand d-flex align-items-center gap-2" href="index.html">
                    <span class="navbar-brand-badge">JKLU</span>
                    <span class="brand-text">GYM SYSTEM</span>
                </a>
                <button class="navbar-toggler border-0 shadow-none" type="button" data-bs-toggle="collapse" data-bs-target="#gymNav" aria-controls="gymNav" aria-expanded="false" aria-label="Toggle navigation">
                    <i class="bi bi-list fs-3 text-dark"></i>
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
