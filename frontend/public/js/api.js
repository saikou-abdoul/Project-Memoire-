// ── Configuration API ─────────────────────────────────────────
const API_BASE = 'http://localhost:3000/api';

async function apiCall(method, endpoint, body = null, auth = true) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = localStorage.getItem('token');
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);

  const res  = await fetch(`${API_BASE}${endpoint}`, options);
  const data = await res.json();

  if (!res.ok && res.status === 401) {
    logout();
    throw new Error('Session expirée');
  }

  return { ok: res.ok, status: res.status, data };
}

// ── Auth ──────────────────────────────────────────────────────
const Auth = {
  requestOtp:   (uin)              => apiCall('POST', '/auth/otp/request',  { uin },          false),
  validateOtp:  (uin, otp)         => apiCall('POST', '/auth/otp/validate', { uin, otp },     false),
  loginAgent:   (email, password)  => apiCall('POST', '/auth/login',        { email, password }, false),
  getProfile:   ()                 => apiCall('GET',  '/auth/profile'),
};

// ── Demandes ──────────────────────────────────────────────────
const Demandes = {
  getCatalogue:      ()      => apiCall('GET', '/demandes/catalogue',        null, false),
  getServiceDetail:  (code)  => apiCall('GET', `/demandes/catalogue/${code}`, null, false),

  // Soumission multipart/form-data (avec fichiers)
  soumettreFormData: async (formData) => {
    const token = localStorage.getItem('token');
    const res   = await fetch(`${API_BASE}/demandes`, {
      method:  'POST',
      headers: { 'Authorization': `Bearer ${token}` },
      body:    formData,   // pas de Content-Type → le navigateur gère le boundary
    });
    const data = await res.json();
    return { ok: res.ok, status: res.status, data };
  },
  soumettre:      (type_service_id, metadata) => apiCall('POST', '/demandes', { type_service_id, metadata }),
  mesDemandes:    ()                    => apiCall('GET',   '/demandes/mes-demandes'),
  suivre:         (numero)              => apiCall('GET',   `/demandes/${numero}`),
  lister:              (params = '') => apiCall('GET',   `/demandes?${params}`),
  getDetail:           (id)         => apiCall('GET',   `/demandes/${id}/detail`),
  documentUrl:         (id)         => `${API_BASE}/demandes/${id}/document`,
  traiter:             (id, a, m)   => apiCall('PATCH', `/demandes/${id}/traiter`, { action: a, motif_rejet: m }),
  traiterAvecDoc:      (id, formData) => {
    const token = localStorage.getItem('token');
    return fetch(`${API_BASE}/demandes/${id}/traiter`, {
      method: 'PATCH', headers: { Authorization: `Bearer ${token}` }, body: formData,
    }).then(r => r.json().then(d => ({ ok: r.ok, data: d })));
  },
  statistiques:        ()           => apiCall('GET',   '/demandes/admin/stats'),
  statistiquesDetails: ()           => apiCall('GET',   '/demandes/stats/details'),
  fichierUrl:          (filename)   => `${API_BASE}/demandes/fichiers/${filename}`,
};

// ── Wallet SSI ────────────────────────────────────────────────
const Wallet = {
  get:               ()             => apiCall('GET',   '/auth/wallet'),
  updateProfil:      (data)         => apiCall('PATCH', '/auth/profil', data),
  toggleConsentement:(code)         => apiCall('PATCH', `/auth/consentements/${code}`),
  updateChamps:      (code, champs) => apiCall('PATCH', `/auth/consentements/${code}/champs`, { champs }),
};

// ── Pré-inscriptions ──────────────────────────────────────────
const PreInscriptions = {
  soumettre:  (data) => apiCall('POST',  '/auth/pre-inscription',              data,   false),
  lister:     (s='') => apiCall('GET',   `/auth/pre-inscriptions${s?'?statut='+s:''}`),
  traiter:    (id, action, motif) => apiCall('PATCH', `/auth/pre-inscriptions/${id}/traiter`, { action, motif_rejet: motif }),
};

// ── Gestion agents (admin) ────────────────────────────────────
const Agents = {
  lister:         (params = '')   => apiCall('GET',   `/auth/agents?${params}`),
  creer:          (data)          => apiCall('POST',  '/auth/agents', data),
  toggleStatut:   (id)            => apiCall('PATCH', `/auth/agents/${id}/statut`),
  resetPassword:  (id)            => apiCall('PATCH', `/auth/agents/${id}/reset-password`),
};

// ── Session ───────────────────────────────────────────────────
function saveSession(token, user, role) {
  localStorage.setItem('token', token);
  localStorage.setItem('user',  JSON.stringify(user));
  localStorage.setItem('role',  role);
}

function getSession() {
  return {
    token: localStorage.getItem('token'),
    user:  JSON.parse(localStorage.getItem('user') || 'null'),
    role:  localStorage.getItem('role'),
  };
}

function logout() {
  localStorage.clear();
  // showAuth() est défini dans app.js (même scope global)
  if (typeof showAuth === 'function') showAuth();
  else { window.location.hash = '#/login'; window.location.reload(); }
}

// ── Utils ─────────────────────────────────────────────────────
function formatDate(dt) {
  if (!dt) return '—';
  return new Date(dt).toLocaleString('fr-GN', { dateStyle: 'medium', timeStyle: 'short' });
}

function badgeStatut(statut) {
  const map = {
    EN_ATTENTE: ['badge-attente', '⏳ En attente'],
    EN_COURS:   ['badge-cours',   '🔄 En cours'],
    VALIDE:     ['badge-valide',  '✅ Validé'],
    REJETE:     ['badge-rejete',  '❌ Rejeté'],
  };
  const [cls, label] = map[statut] || ['badge-attente', statut];
  return `<span class="badge ${cls}">${label}</span>`;
}

function serviceIcon(code) {
  const icons = {
    ACTE_NAISSANCE: '📜', CNI: '🪪', PASSEPORT: '🛂',
    ATTESTATION_RES: '🏠', PERMIS_CONDUIRE: '🚗',
  };
  return icons[code] || '📋';
}

function showAlert(id, type, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = `alert alert-${type} show`;
  el.textContent = msg;
  setTimeout(() => el.classList.remove('show'), 5000);
}
