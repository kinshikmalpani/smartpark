// ═══════════════════════════════════════
// ADMIN PAGES
// ═══════════════════════════════════════

async function renderAdminDashboard() {
  setTitle('Admin Dashboard');
  const c = document.getElementById('content');
  c.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
  try {
    const [stats, slotsData] = await Promise.all([api.dashboardStats(), api.slotStats()]);

    c.innerHTML = `
    <div class="page-header" style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px">
      <div><h2>Admin Dashboard</h2><p>Real-time parking management</p></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn-secondary btn-sm" onclick="exportData()">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>
          Export Data
        </button>
        <button class="btn-primary btn-sm" onclick="manualAssignModal()">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
          Manual Assignment
        </button>
      </div>
    </div>

    <div class="stats-grid stagger">
      <div class="stat-card" style="--card-color:var(--accent);--card-color-dim:var(--accent-dim)">
        <div class="stat-icon">🅿️</div>
        <div class="stat-label">Current Occupancy</div>
        <div class="stat-value">${slotsData.occupied}<span style="font-size:16px;opacity:0.4">/${slotsData.total}</span></div>
        <div class="stat-delta"><span class="${slotsData.occupied > slotsData.total/2 ? 'up' : ''}">${stats.occupancy_pct}% occupied</span></div>
      </div>
      <div class="stat-card" style="--card-color:var(--green);--card-color-dim:var(--green-dim)">
        <div class="stat-icon">💰</div>
        <div class="stat-label">Today's Revenue</div>
        <div class="stat-value" style="font-size:22px">${formatCur(stats.revenue_today)}</div>
        <div class="stat-delta">Month: ${formatCur(stats.revenue_month)}</div>
      </div>
      <div class="stat-card" style="--card-color:var(--purple);--card-color-dim:var(--purple-dim)">
        <div class="stat-icon">🚘</div>
        <div class="stat-label">Vehicles Today</div>
        <div class="stat-value">${stats.vehicles_today}</div>
        <div class="stat-delta">${stats.total_users} total users</div>
      </div>
      <div class="stat-card" style="--card-color:var(--red);--card-color-dim:var(--red-dim)">
        <div class="stat-icon">🚫</div>
        <div class="stat-label">Blacklisted</div>
        <div class="stat-value">${stats.blacklisted}</div>
        <div class="stat-delta">vehicles flagged</div>
      </div>
    </div>

    <div class="card-grid-2">
      <div class="card">
        <div class="card-header">
          <div><div class="card-title">Revenue Trend</div><div class="card-sub">Last 7 days</div></div>
        </div>
        ${renderBarChart(stats.trend || [])}
      </div>
      <div class="card">
        <div class="card-header">
          <div><div class="card-title">Slot Status</div></div>
        </div>
        ${renderDonut([
          { label: 'Available', value: slotsData.available || 0, color: 'var(--green)' },
          { label: 'Occupied', value: slotsData.occupied || 0, color: 'var(--red)' },
          { label: 'Reserved', value: slotsData.reserved || 0, color: 'var(--amber)' },
          { label: 'Maintenance', value: slotsData.maintenance || 0, color: 'var(--text-muted)' },
        ])}
      </div>
    </div>`;

    window.manualAssignModal = () => {
      openModal('Manual Assignment', `
        <div class="form-group"><label>Action</label>
          <select id="ma-action"><option value="entry">Entry</option><option value="exit">Exit</option></select>
        </div>
        <div class="form-group"><label>License Plate</label>
          <input type="text" id="ma-plate" placeholder="KA01AB1234" style="text-transform:uppercase">
        </div>`, async () => {
        const plate = document.getElementById('ma-plate').value.toUpperCase().trim();
        const action = document.getElementById('ma-action').value;
        if (!plate) throw new Error('Plate required');
        const result = await api.alprSimulate(plate, action);
        const msg = action === 'entry'
          ? `Entry logged — Slot ${result.slot || 'N/A'} assigned`
          : `Exit logged — Fee: ${formatCur(result.fee)}`;
        showAlert(msg, 'success');
        renderAdminDashboard();
      }, 'Process');
    };

    window.exportData = () => showAlert('Export feature: connect to /api/reports/revenue for CSV download', 'info');

  } catch(e) { c.innerHTML = `<div class="alert alert-error">${e.message}</div>`; }
}

async function renderLiveOccupancy() {
  setTitle('Live Occupancy');
  const c = document.getElementById('content');
  c.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
  try {
    const data = await api.getSlots();
    const slots = data.slots || [];
    const floors = [...new Set(slots.map(s => s.floor))].sort();
    const zones = [...new Set(slots.map(s => s.zone))].sort();
    let activeFloor = 'all';

    const available = slots.filter(s => s.status === 'available').length;
    const occupied = slots.filter(s => s.status === 'occupied').length;

    function renderOccupancyGrid(floorFilter) {
      const filtered = floorFilter === 'all' ? slots : slots.filter(s => s.floor === floorFilter);
      return `<div class="slot-grid">${filtered.map(slot => `
        <div class="slot-item ${slot.status}" title="${slot.slot_number} · ${slot.slot_type} · ${slot.status}">
          <span style="font-size:15px">${slot.status === 'available' ? '🟢' : slot.status === 'occupied' ? '🔴' : slot.status === 'reserved' ? '🟡' : '⚙️'}</span>
          <span class="slot-num">${slot.slot_number}</span>
          <span class="slot-type-badge">${slot.slot_type}</span>
        </div>`).join('')}</div>`;
    }

    c.innerHTML = `
    <div class="page-header"><h2>Live Occupancy</h2>
      <p>${available} available · ${occupied} occupied · ${slots.length} total</p>
    </div>

    <div class="stats-grid stagger" style="grid-template-columns:repeat(4,1fr)">
      <div class="stat-card" style="--card-color:var(--green);--card-color-dim:var(--green-dim)">
        <div class="stat-label">Available</div><div class="stat-value">${available}</div>
      </div>
      <div class="stat-card" style="--card-color:var(--red);--card-color-dim:var(--red-dim)">
        <div class="stat-label">Occupied</div><div class="stat-value">${occupied}</div>
      </div>
      <div class="stat-card" style="--card-color:var(--amber);--card-color-dim:var(--amber-dim)">
        <div class="stat-label">Reserved</div><div class="stat-value">${slots.filter(s=>s.status==='reserved').length}</div>
      </div>
      <div class="stat-card" style="--card-color:var(--text-muted);--card-color-dim:rgba(255,255,255,0.04)">
        <div class="stat-label">Maintenance</div><div class="stat-value">${slots.filter(s=>s.status==='maintenance').length}</div>
      </div>
    </div>

    <div class="card">
      <div class="slot-filters">
        <span style="font-size:12px;color:var(--text-muted);font-weight:600;letter-spacing:.06em">FLOOR:</span>
        <button class="filter-btn active" id="occ-all" onclick="filterOcc('all')">All</button>
        ${floors.map(f => `<button class="filter-btn" id="occ-${f}" onclick="filterOcc('${f}')">Floor ${f}</button>`).join('')}
        <button class="btn-secondary btn-sm" style="margin-left:auto" onclick="renderLiveOccupancy()">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"/></svg>
          Refresh
        </button>
      </div>
      <div class="slot-legend">
        <div class="legend-item"><div class="legend-dot" style="background:var(--green)"></div>Available</div>
        <div class="legend-item"><div class="legend-dot" style="background:var(--red)"></div>Occupied</div>
        <div class="legend-item"><div class="legend-dot" style="background:var(--amber)"></div>Reserved</div>
        <div class="legend-item"><div class="legend-dot" style="background:var(--text-muted)"></div>Maintenance</div>
      </div>
      <div id="occ-grid">${renderOccupancyGrid('all')}</div>
    </div>`;

    window.filterOcc = (floor) => {
      activeFloor = floor;
      document.querySelectorAll('[id^="occ-"]').forEach(b => b.classList.remove('active'));
      document.getElementById(`occ-${floor}`).classList.add('active');
      document.getElementById('occ-grid').innerHTML = renderOccupancyGrid(floor);
    };

  } catch(e) { c.innerHTML = `<div class="alert alert-error">${e.message}</div>`; }
}

async function renderEntryExitLogs() {
  setTitle('Entry / Exit Logs');
  const c = document.getElementById('content');
  let currentPage = 1;

  async function load(page) {
    c.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
    try {
      const [sessData, alprData] = await Promise.all([
        api.getSessions(page),
        api.alprLogs(1)
      ]);
      const sessions = sessData.sessions || [];

      c.innerHTML = `
      <div class="page-header"><h2>Entry / Exit Logs</h2><p>${sessData.total} sessions total</p></div>

      <div class="card">
        <div class="card-header">
          <div class="card-title">All Parking Sessions</div>
          <div style="display:flex;gap:10px">
            <div class="search-wrap">
              <svg class="search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
              <input type="text" placeholder="Search plate..." id="log-search" style="width:180px" oninput="filterLogs(this.value)">
            </div>
          </div>
        </div>
        <div id="logs-table-wrap">
          <div class="table-wrap"><table>
            <thead><tr><th>Session</th><th>Plate</th><th>Owner</th><th>Slot</th><th>Entry</th><th>Exit</th><th>Duration</th><th>Fee</th><th>Status</th></tr></thead>
            <tbody id="logs-tbody">${sessions.map(s => `
              <tr data-plate="${(s.license_plate||'').toLowerCase()}">
                <td class="mono fs-12">#${s.session_id}</td>
                <td><span class="badge badge-blue mono">${s.license_plate || '—'}</span></td>
                <td class="fs-12">${s.owner_name || '—'}</td>
                <td class="mono fw-600">${s.slot_number || '—'}</td>
                <td class="fs-12 text-muted">${formatDt(s.entry_time)}</td>
                <td class="fs-12 text-muted">${s.exit_time ? formatDt(s.exit_time) : '<span class="badge badge-green">Active</span>'}</td>
                <td>${s.duration ? s.duration.toFixed(1)+'h' : '—'}</td>
                <td class="fw-600">${formatCur(s.fee_amount)}</td>
                <td>${statusBadge(s.payment_status === 'paid' ? 'paid' : s.exit_time ? 'completed' : 'active')}</td>
              </tr>`).join('')}
            </tbody>
          </table></div>
        </div>
        ${renderPagination(page, sessData.pages || 1, 'loadLogsPage')}
      </div>`;
    } catch(e) { c.innerHTML = `<div class="alert alert-error">${e.message}</div>`; }
  }

  window.loadLogsPage = (p) => { currentPage = p; load(p); };
  window.filterLogs = (q) => {
    document.querySelectorAll('#logs-tbody tr').forEach(row => {
      const plate = row.dataset.plate || '';
      row.style.display = plate.includes(q.toLowerCase()) ? '' : 'none';
    });
  };
  load(1);
}

async function renderManageSlots() {
  setTitle('Manage Slots');
  const c = document.getElementById('content');
  c.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
  try {
    const data = await api.getSlots();
    const slots = data.slots || [];

    c.innerHTML = `
    <div class="page-header" style="display:flex;justify-content:space-between;align-items:flex-start">
      <div><h2>Manage Slots</h2><p>${slots.length} parking slots</p></div>
      <button class="btn-primary" onclick="addSlotModal()">+ Add Slot</button>
    </div>
    <div class="card">
      <div class="table-wrap"><table>
        <thead><tr><th>Slot #</th><th>Type</th><th>Floor</th><th>Zone</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>${slots.map(s => `
          <tr>
            <td class="mono fw-600">${s.slot_number}</td>
            <td><span class="badge badge-blue">${s.slot_type}</span></td>
            <td>${s.floor}</td>
            <td>${s.zone}</td>
            <td>${statusBadge(s.status)}</td>
            <td>
              <div style="display:flex;gap:6px">
                <button class="btn-secondary btn-xs" onclick="editSlotModal(${s.slot_id},'${s.slot_number}','${s.slot_type}','${s.floor}','${s.zone}','${s.status}')">Edit</button>
                <button class="btn-danger btn-xs" onclick="deleteSlot(${s.slot_id},'${s.slot_number}')">Delete</button>
              </div>
            </td>
          </tr>`).join('')}
        </tbody>
      </table></div>
    </div>`;

    window.addSlotModal = () => {
      openModal('Add New Slot', `
        <div class="form-row">
          <div class="form-group"><label>Slot Number</label><input type="text" id="as-num" placeholder="GA01"></div>
          <div class="form-group"><label>Type</label>
            <select id="as-type"><option value="4W">4-Wheeler</option><option value="2W">2-Wheeler</option><option value="EV">Electric</option></select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Floor</label><input type="text" id="as-floor" placeholder="G" maxlength="2"></div>
          <div class="form-group"><label>Zone</label><input type="text" id="as-zone" placeholder="A" maxlength="2"></div>
        </div>`, async () => {
        const num = document.getElementById('as-num').value.trim().toUpperCase();
        if (!num) throw new Error('Slot number required');
        await api.createSlot({ slot_number: num, slot_type: document.getElementById('as-type').value, floor: document.getElementById('as-floor').value.toUpperCase(), zone: document.getElementById('as-zone').value.toUpperCase() });
        showAlert('Slot created!', 'success');
        renderManageSlots();
      }, 'Create Slot');
    };

    window.editSlotModal = (id, num, type, floor, zone, status) => {
      openModal(`Edit Slot ${num}`, `
        <div class="form-group"><label>Status</label>
          <select id="es-status">
            ${['available','occupied','reserved','maintenance'].map(s => `<option value="${s}" ${s===status?'selected':''}>${s}</option>`).join('')}
          </select>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Type</label>
            <select id="es-type">${['4W','2W','EV'].map(t => `<option value="${t}" ${t===type?'selected':''}>${t}</option>`).join('')}</select>
          </div>
          <div class="form-group"><label>Zone</label><input type="text" id="es-zone" value="${zone}"></div>
        </div>`, async () => {
        await api.updateSlot(id, { status: document.getElementById('es-status').value, slot_type: document.getElementById('es-type').value, zone: document.getElementById('es-zone').value.toUpperCase() });
        showAlert('Slot updated', 'success');
        renderManageSlots();
      }, 'Save');
    };

    window.deleteSlot = async (id, num) => {
      if (!confirm(`Delete slot ${num}?`)) return;
      try { await api.deleteSlot(id); showAlert('Slot deleted', 'info'); renderManageSlots(); }
      catch(e) { showAlert(e.message, 'error'); }
    };
  } catch(e) { c.innerHTML = `<div class="alert alert-error">${e.message}</div>`; }
}

async function renderSearchVehicles() {
  setTitle('Search Vehicles');
  const c = document.getElementById('content');

  async function search(q = '') {
    const data = await api.getVehicles(q);
    const vehicles = data.vehicles || [];
    document.getElementById('veh-results').innerHTML = vehicles.length === 0
      ? `<div class="empty-state"><p>No vehicles found</p></div>`
      : `<div class="table-wrap"><table>
          <thead><tr><th>Plate</th><th>Type</th><th>Color</th><th>Owner</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>${vehicles.map(v => `
            <tr>
              <td><span class="mono fw-600">${v.license_plate}</span></td>
              <td>${v.vehicle_type}</td>
              <td>${v.color || '—'}</td>
              <td>${v.owner_name || '—'}</td>
              <td>${v.is_blacklisted ? '<span class="badge badge-red">Blacklisted</span>' : '<span class="badge badge-green">Active</span>'}</td>
              <td>
                <div style="display:flex;gap:6px">
                  <button class="btn-secondary btn-xs" onclick="alprEntry('${v.license_plate}')">Entry</button>
                  <button class="btn-secondary btn-xs" onclick="alprExit('${v.license_plate}')">Exit</button>
                  ${!v.is_blacklisted ? `<button class="btn-danger btn-xs" onclick="blacklistVehicle(${v.vehicle_id},'${v.license_plate}')">Blacklist</button>` : ''}
                </div>
              </td>
            </tr>`).join('')}
          </tbody></table></div>`;
  }

  c.innerHTML = `
  <div class="page-header"><h2>Search Vehicles</h2></div>
  <div class="card" style="margin-bottom:16px">
    <div class="search-wrap">
      <svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
      <input type="text" id="veh-search" placeholder="Search by license plate..." style="width:100%;padding-left:38px" oninput="searchVehicles(this.value)">
    </div>
  </div>
  <div class="card"><div id="veh-results"><div class="loading"><div class="spinner"></div></div></div></div>`;

  window.searchVehicles = (q) => search(q);
  window.alprEntry = async (plate) => {
    try { const r = await api.alprSimulate(plate, 'entry'); showAlert(r.action === 'entry_logged' ? `Entry: Slot ${r.slot}` : r.reason || r.action, r.action === 'entry_logged' ? 'success' : 'warn'); search(''); }
    catch(e) { showAlert(e.message, 'error'); }
  };
  window.alprExit = async (plate) => {
    try { const r = await api.alprSimulate(plate, 'exit'); showAlert(r.action === 'exit_logged' ? `Exit: Fee ${formatCur(r.fee)}` : r.reason || r.action, 'success'); search(''); }
    catch(e) { showAlert(e.message, 'error'); }
  };
  window.blacklistVehicle = (id, plate) => {
    openModal(`Blacklist ${plate}`, `
      <div class="form-group"><label>Reason</label>
        <textarea id="bl-reason" rows="3" placeholder="Reason for blacklisting..." style="width:100%;background:var(--bg-surface);border:1px solid var(--border2);border-radius:8px;color:var(--text-primary);padding:10px;font-family:var(--font-body);resize:vertical"></textarea>
      </div>`, async () => {
      await api.addBlacklist({ vehicle_id: id, reason: document.getElementById('bl-reason').value });
      showAlert('Vehicle blacklisted', 'warn');
      search('');
    }, 'Blacklist', 'btn-danger');
  };
  search('');
}

async function renderRevenueReports() {
  setTitle('Revenue Reports');
  const c = document.getElementById('content');
  c.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
  try {
    const [stats, revenue] = await Promise.all([api.dashboardStats(), api.revenueReport()]);
    c.innerHTML = `
    <div class="page-header"><h2>Revenue Reports</h2></div>
    <div class="stats-grid stagger">
      <div class="stat-card" style="--card-color:var(--green);--card-color-dim:var(--green-dim)">
        <div class="stat-icon">📅</div><div class="stat-label">Today</div>
        <div class="stat-value" style="font-size:20px">${formatCur(stats.revenue_today)}</div>
      </div>
      <div class="stat-card" style="--card-color:var(--accent);--card-color-dim:var(--accent-dim)">
        <div class="stat-icon">📆</div><div class="stat-label">This Month</div>
        <div class="stat-value" style="font-size:20px">${formatCur(stats.revenue_month)}</div>
      </div>
      <div class="stat-card" style="--card-color:var(--purple);--card-color-dim:var(--purple-dim)">
        <div class="stat-icon">🚘</div><div class="stat-label">Vehicles Today</div>
        <div class="stat-value">${stats.vehicles_today}</div>
      </div>
    </div>
    <div class="card-grid-2">
      <div class="card">
        <div class="card-header"><div><div class="card-title">Monthly Revenue</div><div class="card-sub">Last 6 months</div></div></div>
        ${renderBarChart(revenue.monthly || [])}
      </div>
      <div class="card">
        <div class="card-header"><div><div class="card-title">Daily Trend</div><div class="card-sub">Last 7 days</div></div></div>
        ${renderBarChart(stats.trend || [])}
      </div>
    </div>`;
  } catch(e) { c.innerHTML = `<div class="alert alert-error">${e.message}</div>`; }
}

async function renderBlacklist() {
  setTitle('Blacklist');
  const c = document.getElementById('content');
  c.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
  try {
    const data = await api.getBlacklist();
    const items = data.blacklist || [];
    c.innerHTML = `
    <div class="page-header" style="display:flex;justify-content:space-between;align-items:flex-start">
      <div><h2>Blacklisted Vehicles</h2><p>${items.length} vehicles flagged</p></div>
    </div>
    <div class="card">
      ${items.length === 0
        ? '<div class="empty-state"><p>No blacklisted vehicles</p></div>'
        : `<div class="table-wrap"><table>
          <thead><tr><th>Plate</th><th>Reason</th><th>Date</th><th>Status</th><th></th></tr></thead>
          <tbody>${items.map(b => `
            <tr>
              <td><span class="mono fw-600 text-red">${b.license_plate || '—'}</span></td>
              <td>${b.reason || '—'}</td>
              <td class="fs-12 text-muted">${formatDt(b.blacklisted_at)}</td>
              <td>${statusBadge(b.status)}</td>
              <td><button class="btn-success btn-xs" onclick="removeBlacklist(${b.blacklist_id})">Remove</button></td>
            </tr>`).join('')}
          </tbody></table></div>`}
    </div>`;
    window.removeBlacklist = async (id) => {
      if (!confirm('Remove from blacklist?')) return;
      try { await api.removeBlacklist(id); showAlert('Removed from blacklist', 'success'); renderBlacklist(); }
      catch(e) { showAlert(e.message, 'error'); }
    };
  } catch(e) { c.innerHTML = `<div class="alert alert-error">${e.message}</div>`; }
}

async function renderUserManagement() {
  setTitle('User Management');
  const c = document.getElementById('content');
  c.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
  try {
    const data = await api.getUsers();
    const users = data.users || [];
    c.innerHTML = `
    <div class="page-header"><h2>User Management</h2><p>${users.length} users registered</p></div>
    <div class="card">
      <div style="margin-bottom:14px">
        <div class="search-wrap">
          <svg class="search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          <input type="text" placeholder="Search users..." id="user-search" style="width:100%" oninput="filterUsers(this.value)">
        </div>
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Vehicles</th><th>Joined</th><th>Status</th><th>Action</th></tr></thead>
        <tbody id="users-tbody">${users.map(u => `
          <tr data-search="${(u.name + u.email).toLowerCase()}">
            <td>
              <div style="display:flex;align-items:center;gap:10px">
                <div class="user-avatar sm">${initials(u.name)}</div>
                <span class="fw-600">${u.name}</span>
              </div>
            </td>
            <td class="fs-12">${u.email}</td>
            <td class="mono fs-12">${u.phone || '—'}</td>
            <td>${u.vehicle_count}</td>
            <td class="fs-12 text-muted">${formatDt(u.created_at)}</td>
            <td>${statusBadge(u.status)}</td>
            <td>
              <button class="btn-secondary btn-xs" onclick="toggleUserStatus(${u.user_id},'${u.status}')">
                ${u.status === 'active' ? 'Suspend' : 'Activate'}
              </button>
            </td>
          </tr>`).join('')}
        </tbody>
      </table></div>
    </div>`;
    window.filterUsers = (q) => {
      document.querySelectorAll('#users-tbody tr').forEach(r => {
        r.style.display = (r.dataset.search || '').includes(q.toLowerCase()) ? '' : 'none';
      });
    };
    window.toggleUserStatus = async (id, status) => {
      const newStatus = status === 'active' ? 'inactive' : 'active';
      try { await api.updateUser(id, { status: newStatus }); showAlert(`User ${newStatus}`, 'info'); renderUserManagement(); }
      catch(e) { showAlert(e.message, 'error'); }
    };
  } catch(e) { c.innerHTML = `<div class="alert alert-error">${e.message}</div>`; }
}

async function renderALPRDetections() {
  setTitle('ALPR Detections');
  const c = document.getElementById('content');
  c.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
  try {
    const data = await api.alprLogs();
    const logs = data.logs || [];

    c.innerHTML = `
    <div class="page-header"><h2>ALPR Detections</h2><p>${data.total} total detections logged</p></div>

    <div class="card" style="margin-bottom:16px">
      <div class="card-header">
        <div class="card-title">Simulate ALPR Detection</div>
        <div class="card-sub">Test the ALPR pipeline (simulates plate detection)</div>
      </div>
      <div class="alpr-mode-tabs">
        <div class="alpr-mode-tab active" id="alpr-tab-entry" onclick="setAlprMode('entry')">🚗 Entry</div>
        <div class="alpr-mode-tab" id="alpr-tab-exit" onclick="setAlprMode('exit')">🏁 Exit</div>
      </div>
      <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end">
        <div class="form-group" style="flex:1;min-width:180px;margin-bottom:0">
          <label>License Plate</label>
          <input type="text" id="alpr-plate" placeholder="KA01AB1234" style="text-transform:uppercase" oninput="this.value=this.value.toUpperCase()">
        </div>
        <button class="btn-primary" onclick="runALPR()">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M20.94 13a8.97 8.97 0 0 1-4.7 5.18M3.06 11a8.97 8.97 0 0 1 4.7-5.18M20.94 11a8.97 8.97 0 0 0-4.7-5.18M3.06 13a8.97 8.97 0 0 0 4.7 5.18"/></svg>
          Process
        </button>
      </div>
      <div id="alpr-result" style="margin-top:14px"></div>
    </div>

    <div class="card">
      <div class="card-header"><div class="card-title">Detection Logs</div></div>
      ${logs.length === 0
        ? '<div class="empty-state"><p>No detections yet</p></div>'
        : `<div class="table-wrap"><table>
          <thead><tr><th>ID</th><th>Plate</th><th>Confidence</th><th>Match</th><th>Action</th><th>Time</th></tr></thead>
          <tbody>${logs.map(l => `
            <tr>
              <td class="mono fs-12">#${l.alpr_id}</td>
              <td><span class="mono fw-600 badge badge-blue">${l.detected_plate_text}</span></td>
              <td>
                <div>${Math.round((l.confidence_score||0)*100)}%</div>
                <div class="confidence-bar" style="width:80px">
                  <div class="confidence-fill" style="width:${Math.round((l.confidence_score||0)*100)}%"></div>
                </div>
              </td>
              <td>${l.matched ? `<span class="badge badge-green">✓ ${l.owner||'Known'}</span>` : '<span class="badge badge-gray">Unknown</span>'}</td>
              <td><span class="badge ${l.action_taken==='entry'?'badge-green':'badge-amber'}">${l.action_taken}</span></td>
              <td class="fs-12 text-muted">${formatDt(l.detection_time)}</td>
            </tr>`).join('')}
          </tbody></table></div>`}
    </div>`;

    let alprMode = 'entry';
    window.setAlprMode = (mode) => {
      alprMode = mode;
      document.getElementById('alpr-tab-entry').classList.toggle('active', mode === 'entry');
      document.getElementById('alpr-tab-exit').classList.toggle('active', mode === 'exit');
    };
    window.runALPR = async () => {
      const plate = document.getElementById('alpr-plate').value.toUpperCase().trim();
      if (!plate) { showAlert('Enter a license plate', 'warn'); return; }
      const resDiv = document.getElementById('alpr-result');
      resDiv.innerHTML = '<div class="loading" style="padding:16px"><div class="spinner"></div></div>';
      try {
        const r = await api.alprSimulate(plate, alprMode);
        const conf = Math.round((r.confidence || 0) * 100);
        resDiv.innerHTML = `
          <div class="alert alert-${r.action.includes('logged') ? 'success' : r.action === 'blocked' ? 'error' : 'warn'}">
            <div><strong>Plate:</strong> <span class="mono">${r.plate}</span></div>
            <div><strong>Confidence:</strong> ${conf}%</div>
            <div class="confidence-bar" style="width:200px;margin:6px 0"><div class="confidence-fill" style="width:${conf}%"></div></div>
            <div><strong>Match:</strong> ${r.matched ? `✓ ${r.owner}` : '✗ Unknown vehicle'}</div>
            <div><strong>Result:</strong> ${r.action.replace(/_/g,' ')}${r.slot ? ` → Slot ${r.slot}` : ''}${r.fee ? ` · Fee ${formatCur(r.fee)}` : ''}${r.reason ? ` · ${r.reason}` : ''}</div>
          </div>`;
        setTimeout(() => renderALPRDetections(), 1500);
      } catch(e) { resDiv.innerHTML = `<div class="alert alert-error">${e.message}</div>`; }
    };
  } catch(e) { c.innerHTML = `<div class="alert alert-error">${e.message}</div>`; }
}

async function renderAdminSettings() {
  setTitle('Settings');
  const c = document.getElementById('content');
  c.innerHTML = `
  <div class="page-header"><h2>System Settings</h2></div>
  <div class="card-grid-2">
    <div class="card">
      <div class="card-header"><div class="card-title">Pricing Configuration</div></div>
      <div class="form-group"><label>4-Wheeler Rate (₹/hr)</label><input type="number" value="40" id="rate-4w"></div>
      <div class="form-group"><label>2-Wheeler Rate (₹/hr)</label><input type="number" value="20" id="rate-2w"></div>
      <div class="form-group"><label>EV Rate (₹/hr)</label><input type="number" value="30" id="rate-ev"></div>
      <button class="btn-primary" onclick="showAlert('Pricing saved (demo)', 'success')">Save Pricing</button>
    </div>
    <div class="card">
      <div class="card-header"><div class="card-title">System Info</div></div>
      <div style="display:flex;flex-direction:column;gap:12px;font-size:13px">
        <div style="display:flex;justify-content:space-between"><span class="text-muted">Backend</span><span class="badge badge-green">Flask Running</span></div>
        <div style="display:flex;justify-content:space-between"><span class="text-muted">Database</span><span class="badge badge-green">SQLite Connected</span></div>
        <div style="display:flex;justify-content:space-between"><span class="text-muted">ALPR Engine</span><span class="badge badge-amber">Simulation Mode</span></div>
        <div style="display:flex;justify-content:space-between"><span class="text-muted">Version</span><span class="mono">SmartPark v1.0</span></div>
      </div>
      <div class="alert alert-info" style="margin-top:16px">
        To enable real ALPR, install OpenCV + YOLO + EasyOCR and point the ALPR endpoint to your model.
      </div>
    </div>
  </div>`;
}
