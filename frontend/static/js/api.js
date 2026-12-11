// ─── API Configuration ─────────────────────────────────────────────────────
const API_BASE = '';  // same origin

const api = {
  token: null,

  setToken(t) { this.token = t; localStorage.setItem('sp_token', t); },
  clearToken() { this.token = null; localStorage.removeItem('sp_token'); localStorage.removeItem('sp_user'); localStorage.removeItem('sp_role'); },
  loadToken() { this.token = localStorage.getItem('sp_token'); return this.token; },

  async request(method, path, body = null, isFormData = false) {
    const headers = {};
    if (this.token) headers['Authorization'] = `Bearer ${this.token}`;
    if (!isFormData) headers['Content-Type'] = 'application/json';

    const opts = { method, headers };
    if (body) opts.body = isFormData ? body : JSON.stringify(body);

    try {
      const res = await fetch(API_BASE + '/api' + path, opts);
      const data = await res.json();
      if (!res.ok) throw { status: res.status, message: data.error || data.message || 'Request failed', data };
      return data;
    } catch (err) {
      if (err.status === 401) {
        api.clearToken();
        showAuth();
      }
      throw err;
    }
  },

  get(path) { return this.request('GET', path); },
  post(path, body) { return this.request('POST', path, body); },
  put(path, body) { return this.request('PUT', path, body); },
  patch(path, body) { return this.request('PATCH', path, body); },
  delete(path) { return this.request('DELETE', path); },

  // Auth
  login: (email, password, role) => api.post('/auth/login', { email, password, role }),
  register: (data) => api.post('/auth/register', data),
  me: () => api.get('/auth/me'),

  // Slots
  getSlots: (params = '') => api.get('/slots/' + (params ? '?' + params : '')),
  slotStats: () => api.get('/slots/stats'),
  createSlot: (data) => api.post('/slots/', data),
  updateSlot: (id, data) => api.put(`/slots/${id}`, data),
  deleteSlot: (id) => api.delete(`/slots/${id}`),

  // Sessions
  getSessions: (page = 1) => api.get(`/sessions/?page=${page}`),
  getActiveSessions: () => api.get('/sessions/active'),
  manualEntry: (plate) => api.post('/sessions/entry', { license_plate: plate }),
  manualExit: (plate) => api.post('/sessions/exit', { license_plate: plate }),
  paySession: (id, method) => api.post(`/sessions/${id}/pay`, { method }),

  // ALPR
  alprSimulate: (plate, action) => api.post('/alpr/simulate', { plate, action }),
  alprLogs: (page = 1) => api.get(`/alpr/logs?page=${page}`),

  // Users
  getUsers: (search = '') => api.get(`/users/?search=${search}`),
  updateUser: (id, data) => api.put(`/users/${id}`, data),

  // Vehicles
  getVehicles: (search = '') => api.get(`/vehicles/?search=${search}`),
  addVehicle: (data) => api.post('/vehicles/', data),
  deleteVehicle: (id) => api.delete(`/vehicles/${id}`),

  // Reports
  dashboardStats: () => api.get('/reports/dashboard'),
  userDashboard: () => api.get('/reports/user-dashboard'),
  revenueReport: () => api.get('/reports/revenue'),

  // Reservations
  getReservations: () => api.get('/reservations/'),
  createReservation: (data) => api.post('/reservations/', data),
  cancelReservation: (id) => api.patch(`/reservations/${id}/cancel`),

  // Blacklist
  getBlacklist: () => api.get('/blacklist/'),
  addBlacklist: (data) => api.post('/blacklist/', data),
  removeBlacklist: (id) => api.delete(`/blacklist/${id}`),

  // Notifications
  getNotifications: () => api.get('/notifications/'),
  readAllNotifications: () => api.patch('/notifications/read-all'),

  // Payments
  getPayments: () => api.get('/payments/'),
};
