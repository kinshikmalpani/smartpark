// ═══════════════════════════════════════
// USER PAGES
// ═══════════════════════════════════════

async function renderUserDashboard() {
  setTitle('Dashboard');
  const c = document.getElementById('content');
  c.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;

  try {
    const [stats, slotsData, active] = await Promise.all([
      api.userDashboard(),
      api.slotStats(),
      api.getActiveSessions()
    ]);

    const activeSession = active.sessions && active.sessions[0];

    c.innerHTML = `
    <div class="page-header">
      <h2>Welcome back, ${localStorage.getItem('sp_name') || 'User'}</h2>
      <p>Monitor your parking activity</p>
    </div>

    ${activeSession ? `
    <div class="active-session-card fade-in">
      <div class="live-dot">PARKED NOW</div>
      <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px;">
        <div>
          <div style="font-family:var(--font-display);font-size:22px;font-weight:700;margin-bottom:4px;">
            Slot ${activeSession.slot_number}
          </div>
          <div style="font-size:13px;color:var(--text-secondary)">
            <span class="mono">${activeSession.license_plate}</span> &nbsp;·&nbsp;
            Entry: ${formatDt(activeSession.entry_time)}
          </div>
        </div>
        <div style="text-align:right">
          <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px;">RUNNING TIME</div>
          <div id="running-timer" style="font-family:var(--font-mono);font-size:18px;font-weight:600;color:var(--accent)">--:--</div>
        </div>
      </div>
    </div>
    ` : ''}

    <div class="stats-grid stagger">
      <div class="stat-card" style="--card-color:var(--accent);--card-color-dim:var(--accent-dim)">
        <div class="stat-icon">🚗</div>
        <div class="stat-label">Active Sessions</div>
        <div class="stat-value">${stats.active_sessions || 0}</div>
        <div class="stat-delta">${stats.vehicle_count} vehicles registered</div>
      </div>
      <div class="stat-card" style="--card-color:var(--green);--card-color-dim:var(--green-dim)">
        <div class="stat-icon">🅿️</div>
        <div class="stat-label">Available Slots</div>
        <div class="stat-value">${slotsData.available || 0}</div>
        <div class="stat-delta">of ${slotsData.total || 0} total</div>
      </div>
      <div class="stat-card" style="--card-color:var(--purple);--card-color-dim:var(--purple-dim)">
        <div class="stat-icon">💰</div>
        <div class="stat-label">Total Spent</div>
        <div class="stat-value">${formatCur(stats.total_spent)}</div>
        <div class="stat-delta">${stats.total_sessions} sessions total</div>
      </div>
      <div class="stat-card" style="--card-color:var(--amber);--card-color-dim:var(--amber-dim)">
        <div class="stat-icon">🔔</div>
        <div class="stat-label">Notifications</div>
        <div class="stat-value">${stats.unread_notifications || 0}</div>
        <div class="stat-delta">unread messages</div>
      </div>
    </div>

    <div class="card-grid-2">
      <div class="card">
        <div class="card-header">
          <div><div class="card-title">Slot Availability</div><div class="card-sub">Real-time status</div></div>
        </div>
        ${renderDonut([
          { label: 'Available', value: slotsData.available || 0, color: 'var(--green)' },
          { label: 'Occupied', value: slotsData.occupied || 0, color: 'var(--red)' },
          { label: 'Reserved', value: slotsData.reserved || 0, color: 'var(--amber)' },
        ])}
      </div>
      <div class="card">
        <div class="card-header">
          <div><div class="card-title">Quick Actions</div></div>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px">
          <button class="btn-primary full-width" onclick="navigateTo('book')">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
            Book a Slot
          </button>
          <button class="btn-secondary full-width" onclick="navigateTo('history')">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
            View History
          </button>
          <button class="btn-secondary full-width" onclick="navigateTo('reservations')">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
            My Reservations
          </button>
        </div>
      </div>
    </div>`;

    // Running timer
    if (activeSession) {
      const timerEl = document.getElementById('running-timer');
      const entryTime = new Date(activeSession.entry_time);
      const tick = () => {
        const diff = Math.floor((Date.now() - entryTime) / 1000);
        const h = Math.floor(diff / 3600).toString().padStart(2,'0');
        const m = Math.floor((diff % 3600) / 60).toString().padStart(2,'0');
        const s = (diff % 60).toString().padStart(2,'0');
        if (timerEl) timerEl.textContent = `${h}:${m}:${s}`;
      };
      tick();
      const interval = setInterval(() => {
        if (!document.getElementById('running-timer')) { clearInterval(interval); return; }
        tick();
      }, 1000);
    }
  } catch(e) {
    c.innerHTML = `<div class="alert alert-error">Failed to load dashboard: ${e.message}</div>`;
  }
}

async function renderBookSlot() {
  setTitle('Book a Slot');
  const c = document.getElementById('content');
  c.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;

  try {
    const [slotsData, vehiclesData] = await Promise.all([
      api.getSlots(),
      api.getVehicles()
    ]);

    let selectedSlot = null;
    let activeFloor = 'all';
    let activeZone = 'all';

    const floors = [...new Set(slotsData.slots.map(s => s.floor))].sort();
    const zones = [...new Set(slotsData.slots.map(s => s.zone))].sort();

    function renderGrid(floorFilter, zoneFilter) {
      const filtered = slotsData.slots.filter(s =>
        (floorFilter === 'all' || s.floor === floorFilter) &&
        (zoneFilter === 'all' || s.zone === zoneFilter)
      );
      if (!filtered.length) return '<p class="text-muted" style="padding:20px;text-align:center">No slots match filter</p>';
      return `<div class="slot-grid">${filtered.map(slot => `
        <div class="slot-item ${slot.status} ${selectedSlot === slot.slot_id ? 'selected' : ''}"
             onclick="selectSlot(${slot.slot_id}, '${slot.status}', '${slot.slot_number}')"
             title="Slot ${slot.slot_number} · ${slot.slot_type} · ${slot.status}">
          <span style="font-size:16px">${slot.status === 'available' ? '🟢' : slot.status === 'occupied' ? '🔴' : slot.status === 'reserved' ? '🟡' : '⚙️'}</span>
          <span class="slot-num">${slot.slot_number}</span>
          <span class="slot-type-badge">${slot.slot_type}</span>
        </div>`).join('')}</div>`;
    }

    c.innerHTML = `
    <div class="page-header">
      <h2>Book a Parking Slot</h2>
      <p>Select an available slot and reserve it</p>
    </div>

    <div class="slot-legend">
      <div class="legend-item"><div class="legend-dot" style="background:var(--green)"></div>Available</div>
      <div class="legend-item"><div class="legend-dot" style="background:var(--red)"></div>Occupied</div>
      <div class="legend-item"><div class="legend-dot" style="background:var(--amber)"></div>Reserved</div>
      <div class="legend-item"><div class="legend-dot" style="background:var(--text-muted)"></div>Maintenance</div>
    </div>

    <div class="card">
      <div class="slot-filters">
        <span style="font-size:12px;color:var(--text-muted);font-weight:600;letter-spacing:.06em">FLOOR:</span>
        <button class="filter-btn active" id="floor-all" onclick="filterSlots('floor','all')">All</button>
        ${floors.map(f => `<button class="filter-btn" id="floor-${f}" onclick="filterSlots('floor','${f}')">Floor ${f}</button>`).join('')}
        <span style="font-size:12px;color:var(--text-muted);font-weight:600;letter-spacing:.06em;margin-left:8px">ZONE:</span>
        <button class="filter-btn active" id="zone-all" onclick="filterSlots('zone','all')">All</button>
        ${zones.map(z => `<button class="filter-btn" id="zone-${z}" onclick="filterSlots('zone','${z}')">Zone ${z}</button>`).join('')}
      </div>
      <div id="slot-grid-container">${renderGrid('all', 'all')}</div>
    </div>

    <div class="card hidden" id="booking-form">
      <div class="card-header">
        <div><div class="card-title">Reserve Slot <span id="selected-slot-name" class="text-accent mono"></span></div></div>
        <button class="btn-secondary btn-sm" onclick="clearSlotSelection()">Clear Selection</button>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Select Vehicle</label>
          <select id="book-vehicle">
            ${vehiclesData.vehicles.length
              ? vehiclesData.vehicles.map(v => `<option value="${v.vehicle_id}">${v.license_plate} (${v.vehicle_type})</option>`).join('')
              : '<option value="">No vehicles — add one in Profile</option>'
            }
          </select>
        </div>
        <div class="form-group">
          <label>Slot ID (auto)</label>
          <input type="text" id="selected-slot-id-display" readonly style="background:var(--bg-hover)">
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Start Date & Time</label>
          <input type="datetime-local" id="book-start">
        </div>
        <div class="form-group">
          <label>End Date & Time</label>
          <input type="datetime-local" id="book-end">
        </div>
      </div>
      <div id="fee-preview" style="margin-bottom:16px"></div>
      <button class="btn-primary" onclick="submitReservation()">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12l5 5L20 7"/></svg>
        Confirm Reservation
      </button>
    </div>`;

    // Set default datetime
    const now = new Date();
    const pad = n => n.toString().padStart(2,'0');
    const fmt = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    document.getElementById('book-start').value = fmt(now);
    const later = new Date(now.getTime() + 2 * 3600000);
    document.getElementById('book-end').value = fmt(later);

    // Expose filter function
    window.filterSlots = (type, val) => {
      if (type === 'floor') {
        activeFloor = val;
        document.querySelectorAll('[id^="floor-"]').forEach(b => b.classList.remove('active'));
        document.getElementById(`floor-${val}`).classList.add('active');
      } else {
        activeZone = val;
        document.querySelectorAll('[id^="zone-"]').forEach(b => b.classList.remove('active'));
        document.getElementById(`zone-${val}`).classList.add('active');
      }
      document.getElementById('slot-grid-container').innerHTML = renderGrid(activeFloor, activeZone);
    };

    window.selectSlot = (id, status, num) => {
      if (status !== 'available') {
        showAlert(`Slot ${num} is ${status}`, 'warn');
        return;
      }
      selectedSlot = id;
      document.getElementById('selected-slot-name').textContent = num;
      document.getElementById('selected-slot-id-display').value = num;
      document.getElementById('booking-form').classList.remove('hidden');
      document.getElementById('slot-grid-container').innerHTML = renderGrid(activeFloor, activeZone);
      document.getElementById('booking-form').scrollIntoView({ behavior: 'smooth' });

      // Fee preview
      const updateFee = () => {
        const start = new Date(document.getElementById('book-start').value);
        const end = new Date(document.getElementById('book-end').value);
        const hours = Math.max((end - start) / 3600000, 0);
        const fee = hours * 40;
        document.getElementById('fee-preview').innerHTML = hours > 0
          ? `<div class="alert alert-info">Estimated fee: <strong>${formatCur(fee)}</strong> for ${hours.toFixed(1)} hours at ₹40/hr</div>`
          : '';
      };
      document.getElementById('book-start').addEventListener('change', updateFee);
      document.getElementById('book-end').addEventListener('change', updateFee);
      updateFee();
    };

    window.clearSlotSelection = () => {
      selectedSlot = null;
      document.getElementById('booking-form').classList.add('hidden');
      document.getElementById('slot-grid-container').innerHTML = renderGrid(activeFloor, activeZone);
    };

    window.submitReservation = async () => {
      if (!selectedSlot) return;
      const vehicleId = document.getElementById('book-vehicle').value;
      const start = document.getElementById('book-start').value;
      const end = document.getElementById('book-end').value;
      if (!vehicleId || !start || !end) { showAlert('Please fill all fields', 'warn'); return; }
      if (new Date(end) <= new Date(start)) { showAlert('End time must be after start', 'warn'); return; }
      try {
        await api.createReservation({ slot_id: selectedSlot, vehicle_id: vehicleId, start, end });
        showAlert('Reservation confirmed!', 'success');
        setTimeout(() => navigateTo('reservations'), 1200);
      } catch(e) { showAlert(e.message, 'error'); }
    };

  } catch(e) {
    c.innerHTML = `<div class="alert alert-error">Error: ${e.message}</div>`;
  }
}

async function renderUserHistory() {
  setTitle('Parking History');
  const c = document.getElementById('content');
  let currentPage = 1;

  async function load(page) {
    c.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
    try {
      const data = await api.getSessions(page);
      const sessions = data.sessions || [];

      c.innerHTML = `
      <div class="page-header">
        <h2>Parking History</h2>
        <p>${data.total || 0} sessions total</p>
      </div>
      <div class="card">
        ${sessions.length === 0
          ? `<div class="empty-state"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg><p>No parking sessions yet</p></div>`
          : `<div class="table-wrap"><table>
            <thead><tr><th>Slot</th><th>Vehicle</th><th>Entry</th><th>Exit</th><th>Duration</th><th>Fee</th><th>Status</th><th></th></tr></thead>
            <tbody>${sessions.map(s => `
              <tr>
                <td><span class="mono fw-600">${s.slot_number || '—'}</span></td>
                <td><span class="mono">${s.license_plate || '—'}</span></td>
                <td class="text-muted fs-12">${formatDt(s.entry_time)}</td>
                <td class="text-muted fs-12">${s.exit_time ? formatDt(s.exit_time) : '<span class="badge badge-green">Active</span>'}</td>
                <td>${s.duration ? s.duration.toFixed(1)+'h' : '—'}</td>
                <td class="fw-600">${formatCur(s.fee_amount)}</td>
                <td>${statusBadge(s.payment_status === 'paid' ? 'paid' : s.exit_time ? 'completed' : 'active')}</td>
                <td>${s.exit_time && s.payment_status !== 'paid'
                  ? `<button class="btn-success btn-xs" onclick="paySession(${s.session_id})">Pay Now</button>`
                  : ''}</td>
              </tr>`).join('')}
            </tbody></table></div>
          ${renderPagination(page, data.pages || 1, 'loadHistoryPage')}`
        }
      </div>`;
    } catch(e) {
      c.innerHTML = `<div class="alert alert-error">${e.message}</div>`;
    }
  }

  window.loadHistoryPage = (p) => { currentPage = p; load(p); };
  window.paySession = async (id) => {
    openModal('Pay Parking Fee', `
      <div class="form-group"><label>Payment Method</label>
      <select id="pay-method">
        <option value="cash">Cash</option>
        <option value="upi">UPI</option>
        <option value="card">Card</option>
      </select></div>`, async () => {
      const method = document.getElementById('pay-method').value;
      await api.paySession(id, method);
      showAlert('Payment successful!', 'success');
      load(currentPage);
    }, 'Pay Now');
  };
  load(1);
}

async function renderUserReservations() {
  setTitle('My Reservations');
  const c = document.getElementById('content');
  c.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
  try {
    const data = await api.getReservations();
    const rs = data.reservations || [];
    c.innerHTML = `
    <div class="page-header"><h2>My Reservations</h2><p>${rs.length} reservations</p></div>
    <div class="card">
      ${rs.length === 0
        ? `<div class="empty-state"><p>No reservations yet. <a onclick="navigateTo('book')" style="color:var(--accent);cursor:pointer">Book a slot</a></p></div>`
        : `<div class="table-wrap"><table>
          <thead><tr><th>Slot</th><th>Vehicle</th><th>Start</th><th>End</th><th>Status</th><th></th></tr></thead>
          <tbody>${rs.map(r => `
            <tr>
              <td><span class="mono fw-600">${r.slot_number}</span></td>
              <td><span class="mono">${r.license_plate}</span></td>
              <td class="fs-12 text-muted">${formatDt(r.reservation_start)}</td>
              <td class="fs-12 text-muted">${formatDt(r.reservation_end)}</td>
              <td>${statusBadge(r.status)}</td>
              <td>${r.status === 'pending'
                ? `<button class="btn-danger btn-xs" onclick="cancelRes(${r.reservation_id})">Cancel</button>`
                : ''}</td>
            </tr>`).join('')}
          </tbody></table></div>`}
    </div>`;
    window.cancelRes = async (id) => {
      if (!confirm('Cancel this reservation?')) return;
      try { await api.cancelReservation(id); showAlert('Reservation cancelled', 'info'); renderUserReservations(); }
      catch(e) { showAlert(e.message, 'error'); }
    };
  } catch(e) { c.innerHTML = `<div class="alert alert-error">${e.message}</div>`; }
}

async function renderUserPayments() {
  setTitle('Payments');
  const c = document.getElementById('content');
  c.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
  try {
    const data = await api.getPayments();
    const payments = data.payments || [];
    const total = payments.reduce((a, p) => a + (p.amount || 0), 0);
    c.innerHTML = `
    <div class="page-header"><h2>Payment History</h2><p>Total paid: ${formatCur(total)}</p></div>
    <div class="card">
      ${payments.length === 0
        ? '<div class="empty-state"><p>No payments yet</p></div>'
        : `<div class="table-wrap"><table>
          <thead><tr><th>Session</th><th>Amount</th><th>Method</th><th>Date</th><th>Status</th></tr></thead>
          <tbody>${payments.map(p => `
            <tr>
              <td>#${p.session_id}</td>
              <td class="fw-600 text-green">${formatCur(p.amount)}</td>
              <td>${p.payment_method}</td>
              <td class="fs-12 text-muted">${formatDt(p.payment_time)}</td>
              <td>${statusBadge(p.transaction_status)}</td>
            </tr>`).join('')}
          </tbody></table></div>`}
    </div>`;
  } catch(e) { c.innerHTML = `<div class="alert alert-error">${e.message}</div>`; }
}

async function renderUserProfile() {
  setTitle('Profile & Settings');
  const uid = localStorage.getItem('sp_uid');
  const c = document.getElementById('content');
  c.innerHTML = `<div class="loading"><div class="spinner"></div></div>`;
  try {
    const [userData, vehiclesData] = await Promise.all([
      api.me(),
      api.getVehicles()
    ]);
    const user = userData.user;
    const vehicles = vehiclesData.vehicles || [];

    c.innerHTML = `
    <div class="page-header"><h2>Profile & Settings</h2></div>
    <div class="card-grid-2">
      <div class="card">
        <div class="card-header"><div class="card-title">Personal Info</div></div>
        <div class="form-group"><label>Full Name</label><input type="text" id="prof-name" value="${user.name || ''}"></div>
        <div class="form-group"><label>Email</label><input type="email" value="${user.email || ''}" readonly style="opacity:0.6"></div>
        <div class="form-group"><label>Phone</label><input type="tel" id="prof-phone" value="${user.phone || ''}"></div>
        <div class="form-group"><label>New Password (leave blank to keep)</label><input type="password" id="prof-pass" placeholder="••••••••"></div>
        <button class="btn-primary" onclick="saveProfile()">Save Changes</button>
      </div>
      <div class="card">
        <div class="card-header">
          <div class="card-title">My Vehicles</div>
          <button class="btn-secondary btn-sm" onclick="addVehicleModal()">+ Add</button>
        </div>
        <div id="vehicle-list">
          ${vehicles.length === 0
            ? '<div class="empty-state"><p>No vehicles registered</p></div>'
            : vehicles.map(v => `
              <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--border)">
                <div>
                  <div class="mono fw-600">${v.license_plate}</div>
                  <div class="fs-12 text-muted">${v.vehicle_type} · ${v.color || 'N/A'}</div>
                </div>
                <div style="display:flex;align-items:center;gap:8px">
                  ${v.is_blacklisted ? '<span class="badge badge-red">Blacklisted</span>' : ''}
                  <button class="btn-danger btn-xs" onclick="removeVehicle(${v.vehicle_id})">Remove</button>
                </div>
              </div>`).join('')}
        </div>
      </div>
    </div>`;

    window.saveProfile = async () => {
      try {
        const payload = {
          name: document.getElementById('prof-name').value,
          phone: document.getElementById('prof-phone').value
        };
        const pass = document.getElementById('prof-pass').value;
        if (pass) payload.password = pass;
        await api.updateUser(uid, payload);
        showAlert('Profile updated!', 'success');
      } catch(e) { showAlert(e.message, 'error'); }
    };

    window.addVehicleModal = () => {
      openModal('Add Vehicle', `
        <div class="form-group"><label>License Plate</label><input type="text" id="add-plate" placeholder="KA01AB1234" style="text-transform:uppercase"></div>
        <div class="form-row">
          <div class="form-group"><label>Type</label>
            <select id="add-type"><option value="4W">4-Wheeler</option><option value="2W">2-Wheeler</option><option value="EV">Electric</option></select>
          </div>
          <div class="form-group"><label>Color</label><input type="text" id="add-color" placeholder="White"></div>
        </div>`, async () => {
        const plate = document.getElementById('add-plate').value.toUpperCase().trim();
        if (!plate) throw new Error('License plate required');
        await api.addVehicle({ license_plate: plate, vehicle_type: document.getElementById('add-type').value, color: document.getElementById('add-color').value });
        showAlert('Vehicle added!', 'success');
        renderUserProfile();
      }, 'Add Vehicle');
    };

    window.removeVehicle = async (id) => {
      if (!confirm('Remove this vehicle?')) return;
      try { await api.deleteVehicle(id); showAlert('Removed', 'info'); renderUserProfile(); }
      catch(e) { showAlert(e.message, 'error'); }
    };
  } catch(e) { c.innerHTML = `<div class="alert alert-error">${e.message}</div>`; }
}
