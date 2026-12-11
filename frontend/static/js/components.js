// ─── Utility Functions ─────────────────────────────────────────────────────
function timeAgo(dt) {
  const diff = (Date.now() - new Date(dt)) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return Math.floor(diff/60) + 'm ago';
  if (diff < 86400) return Math.floor(diff/3600) + 'h ago';
  return Math.floor(diff/86400) + 'd ago';
}

function formatDt(dt) {
  if (!dt) return '—';
  const d = new Date(dt);
  return d.toLocaleDateString('en-IN') + ' ' + d.toLocaleTimeString('en-IN', {hour:'2-digit',minute:'2-digit'});
}

function formatCur(n) {
  if (!n) return '₹0';
  return '₹' + parseFloat(n).toLocaleString('en-IN', {maximumFractionDigits:0});
}

function initials(name) {
  return (name || 'U').split(' ').map(w => w[0]).join('').toUpperCase().slice(0,2);
}

function statusBadge(status) {
  const map = {
    available: 'badge-green', occupied: 'badge-red',
    reserved: 'badge-amber', maintenance: 'badge-gray',
    active: 'badge-blue', completed: 'badge-green',
    cancelled: 'badge-red', pending: 'badge-amber',
    paid: 'badge-green', unpaid: 'badge-red'
  };
  return `<span class="badge ${map[status] || 'badge-gray'}">${status}</span>`;
}

function showAlert(msg, type = 'info', container = 'content') {
  const el = document.getElementById(container);
  const icons = { success: '✓', error: '✕', info: 'ℹ', warn: '⚠' };
  const div = document.createElement('div');
  div.className = `alert alert-${type} fade-in`;
  div.innerHTML = `<span>${icons[type] || 'ℹ'}</span><span>${msg}</span>`;
  el.prepend(div);
  setTimeout(() => div.remove(), 4000);
}

function showLoading(container) {
  document.getElementById(container).innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
}

// ─── Bar Chart ─────────────────────────────────────────────────────────────
function renderBarChart(data, container) {
  const max = Math.max(...data.map(d => d.revenue || d.value || 0), 1);
  return `<div class="chart-area">
    ${data.map(d => {
      const val = d.revenue || d.value || 0;
      const pct = Math.max((val / max) * 100, 3);
      return `<div class="chart-bar-wrap">
        <div class="chart-bar" style="height:${pct}%" data-val="₹${val.toLocaleString('en-IN')}"></div>
        <div class="chart-label">${d.date || d.month || ''}</div>
      </div>`;
    }).join('')}
  </div>`;
}

// ─── Donut Chart ────────────────────────────────────────────────────────────
function renderDonut(segments) {
  const total = segments.reduce((a, s) => a + s.value, 0) || 1;
  let offset = 0;
  const r = 40, cx = 60, cy = 60, circumference = 2 * Math.PI * r;

  const paths = segments.map(seg => {
    const pct = seg.value / total;
    const dash = circumference * pct;
    const gap = circumference - dash;
    const p = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${seg.color}"
      stroke-width="14" stroke-dasharray="${dash} ${gap}"
      stroke-dashoffset="${-offset}" stroke-linecap="round"/>`;
    offset += dash;
    return p;
  });

  const legendHtml = segments.map(s =>
    `<div class="donut-legend-item">
      <div class="donut-legend-dot" style="background:${s.color}"></div>
      <span class="donut-legend-label">${s.label}</span>
      <span class="donut-legend-val">${s.value}</span>
    </div>`
  ).join('');

  return `<div class="donut-container">
    <svg class="donut-svg" viewBox="0 0 120 120">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(255,255,255,0.05)" stroke-width="14"/>
      ${paths.join('')}
      <text x="${cx}" y="${cy}" text-anchor="middle" dy="0.35em"
        fill="var(--text-primary)" font-family="var(--font-display)"
        font-size="16" font-weight="700">${total}</text>
    </svg>
    <div class="donut-legend">${legendHtml}</div>
  </div>`;
}

// ─── Modal ──────────────────────────────────────────────────────────────────
function openModal(title, bodyHtml, onConfirm, confirmText = 'Confirm', confirmClass = 'btn-primary') {
  const el = document.createElement('div');
  el.className = 'modal-overlay';
  el.id = 'modal-overlay';
  el.innerHTML = `
    <div class="modal fade-up">
      <div class="modal-header">
        <span class="modal-title">${title}</span>
        <button class="modal-close" onclick="closeModal()">✕</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      <div class="modal-footer">
        <button class="btn-secondary" onclick="closeModal()">Cancel</button>
        <button class="${confirmClass}" id="modal-confirm">${confirmText}</button>
      </div>
    </div>`;
  document.body.appendChild(el);
  if (onConfirm) {
    document.getElementById('modal-confirm').onclick = async () => {
      try { await onConfirm(); closeModal(); }
      catch(e) { alert(e.message || 'Error'); }
    };
  }
}

function closeModal() {
  const el = document.getElementById('modal-overlay');
  if (el) el.remove();
}

// ─── Pagination ─────────────────────────────────────────────────────────────
function renderPagination(page, totalPages, onPage) {
  if (totalPages <= 1) return '';
  let btns = '';
  for (let i = 1; i <= totalPages; i++) {
    btns += `<button class="page-btn ${i === page ? 'active' : ''}" onclick="(${onPage})(${i})">${i}</button>`;
  }
  return `<div class="pagination">${btns}</div>`;
}

// ─── Notification Bell ──────────────────────────────────────────────────────
async function loadNotifications() {
  try {
    const role = localStorage.getItem('sp_role');
    if (role !== 'user') return;
    const data = await api.getNotifications();
    const notifs = data.notifications || [];
    const unread = notifs.filter(n => !n.read_status).length;
    const badge = document.getElementById('notif-badge');
    if (unread > 0) { badge.textContent = unread; badge.classList.remove('hidden'); }
    else badge.classList.add('hidden');

    const list = document.getElementById('notif-list');
    if (!list) return;
    if (!notifs.length) {
      list.innerHTML = '<div class="empty-state"><p>No notifications</p></div>';
      return;
    }
    const iconMap = { entry: '🚗', exit: '🏁', payment: '💳', info: 'ℹ️', alert: '⚠️' };
    list.innerHTML = notifs.map(n => `
      <div class="notif-item ${!n.read_status ? 'unread' : ''}">
        <div class="notif-icon ${n.type}">${iconMap[n.type] || 'ℹ️'}</div>
        <div class="notif-text">
          <div class="notif-msg">${n.message}</div>
          <div class="notif-time">${timeAgo(n.sent_at)}</div>
        </div>
      </div>`).join('');
  } catch(e) {}
}

async function markAllRead() {
  try {
    await api.readAllNotifications();
    document.getElementById('notif-badge').classList.add('hidden');
    loadNotifications();
  } catch(e) {}
}

function toggleNotifications() {
  const panel = document.getElementById('notif-panel');
  panel.classList.toggle('hidden');
  if (!panel.classList.contains('hidden')) loadNotifications();
}

document.addEventListener('click', (e) => {
  const panel = document.getElementById('notif-panel');
  if (!panel) return;
  if (!panel.contains(e.target) && !e.target.closest('.notif-btn')) {
    panel.classList.add('hidden');
  }
});
