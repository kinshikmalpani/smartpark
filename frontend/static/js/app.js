// ═══════════════════════════════════════
// MAIN APP — ROUTING & AUTH
// ═══════════════════════════════════════

let currentRole = null;
let loginRole = 'user';

const USER_NAV = [
  { section: 'Main', items: [
    { id: 'dashboard', label: 'Dashboard', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>` },
    { id: 'book', label: 'Book Slot', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>` },
    { id: 'reservations', label: 'Reservations', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>` },
    { id: 'history', label: 'History', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>` },
  ]},
  { section: 'Account', items: [
    { id: 'payments', label: 'Payments', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="4" width="22" height="16" rx="2"/><path d="M1 10h22"/></svg>` },
    { id: 'profile', label: 'Profile', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z"/></svg>` },
  ]}
];

const ADMIN_NAV = [
  { section: 'Overview', items: [
    { id: 'dashboard', label: 'Dashboard', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>` },
    { id: 'live', label: 'Live Occupancy', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v4l3 3"/></svg>` },
    { id: 'logs', label: 'Entry/Exit Logs', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6"/></svg>` },
  ]},
  { section: 'Management', items: [
    { id: 'slots', label: 'Manage Slots', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/></svg>` },
    { id: 'alpr', label: 'ALPR Detections', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>` },
    { id: 'vehicles', label: 'Search Vehicles', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>` },
    { id: 'users', label: 'User Management', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>` },
  ]},
  { section: 'Reports', items: [
    { id: 'reports', label: 'Revenue Reports', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>` },
    { id: 'blacklist', label: 'Blacklist', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>` },
    { id: 'settings', label: 'Settings', icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>` },
  ]}
];

function buildNav(role) {
  const nav = document.getElementById('sidebar-nav');
  const items = role === 'admin' ? ADMIN_NAV : USER_NAV;
  nav.innerHTML = items.map(section => `
    <div class="nav-section">
      <div class="nav-section-label">${section.section}</div>
      ${section.items.map(item => `
        <div class="nav-item" id="nav-${item.id}" onclick="navigateTo('${item.id}')">
          ${item.icon} ${item.label}
        </div>`).join('')}
    </div>`).join('');
}

let currentPage = '';
function navigateTo(page) {
  currentPage = page;
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  const navEl = document.getElementById(`nav-${page}`);
  if (navEl) navEl.classList.add('active');

  if (currentRole === 'admin') {
    const pages = {
      dashboard: renderAdminDashboard,
      live: renderLiveOccupancy,
      logs: renderEntryExitLogs,
      slots: renderManageSlots,
      alpr: renderALPRDetections,
      vehicles: renderSearchVehicles,
      users: renderUserManagement,
      reports: renderRevenueReports,
      blacklist: renderBlacklist,
      settings: renderAdminSettings,
    };
    if (pages[page]) pages[page]();
  } else {
    const pages = {
      dashboard: renderUserDashboard,
      book: renderBookSlot,
      history: renderUserHistory,
      reservations: renderUserReservations,
      payments: renderUserPayments,
      profile: renderUserProfile,
    };
    if (pages[page]) pages[page]();
  }

  // Close sidebar on mobile
  if (window.innerWidth <= 768) {
    document.getElementById('sidebar').classList.remove('open');
  }
}

function setTitle(title) {
  document.getElementById('page-title').textContent = title;
  document.title = `${title} — SmartPark`;
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ─── Auth ──────────────────────────────────────────────────────────────────
function setLoginRole(role) {
  loginRole = role;
  document.querySelectorAll('.tab-btn').forEach((b, i) => b.classList.toggle('active', (i === 0) === (role === 'user')));
}

async function handleLogin() {
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const errEl = document.getElementById('login-error');
  errEl.classList.add('hidden');
  if (!email || !password) { errEl.textContent = 'Email and password required'; errEl.classList.remove('hidden'); return; }
  try {
    const data = await api.login(email, password, loginRole);
    api.setToken(data.token);
    localStorage.setItem('sp_role', data.role);
    localStorage.setItem('sp_name', data.user.name);
    localStorage.setItem('sp_uid', data.user.user_id || data.user.admin_id);
    currentRole = data.role;
    initApp(data.user, data.role);
  } catch(e) {
    errEl.textContent = e.message || 'Login failed';
    errEl.classList.remove('hidden');
  }
}

async function handleRegister() {
  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const phone = document.getElementById('reg-phone').value.trim();
  const password = document.getElementById('reg-password').value;
  const errEl = document.getElementById('reg-error');
  errEl.classList.add('hidden');
  if (!name || !email || !password) { errEl.textContent = 'All fields required'; errEl.classList.remove('hidden'); return; }
  try {
    const data = await api.register({ name, email, phone, password });
    api.setToken(data.token);
    localStorage.setItem('sp_role', 'user');
    localStorage.setItem('sp_name', data.user.name);
    localStorage.setItem('sp_uid', data.user.user_id);
    currentRole = 'user';
    initApp(data.user, 'user');
  } catch(e) {
    errEl.textContent = e.message || 'Registration failed';
    errEl.classList.remove('hidden');
  }
}

function showLogin() {
  document.getElementById('login-form').classList.remove('hidden');
  document.getElementById('register-form').classList.add('hidden');
}

function showRegister() {
  document.getElementById('login-form').classList.add('hidden');
  document.getElementById('register-form').classList.remove('hidden');
}

function showAuth() {
  document.getElementById('auth-page').classList.remove('hidden');
  document.getElementById('app').classList.add('hidden');
}

function handleLogout() {
  api.clearToken();
  localStorage.removeItem('sp_role');
  localStorage.removeItem('sp_name');
  localStorage.removeItem('sp_uid');
  currentRole = null;
  showAuth();
}

function initApp(user, role) {
  document.getElementById('auth-page').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');

  const name = user.name || 'User';
  const av = initials(name);
  document.getElementById('sidebar-name').textContent = name;
  document.getElementById('sidebar-role').textContent = role === 'admin' ? 'Administrator' : 'User';
  document.getElementById('sidebar-avatar').textContent = av;
  document.getElementById('topbar-avatar').textContent = av;

  buildNav(role);
  navigateTo('dashboard');

  if (role === 'user') {
    setInterval(() => loadNotifications(), 30000);
    loadNotifications();
  }
}

// ─── Bootstrap ─────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
  const token = api.loadToken();
  const role = localStorage.getItem('sp_role');
  if (token && role) {
    try {
      const data = await api.me();
      currentRole = role;
      initApp(data.user, role);
    } catch(e) {
      api.clearToken();
      showAuth();
    }
  } else {
    showAuth();
  }
});
