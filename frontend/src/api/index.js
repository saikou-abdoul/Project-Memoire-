// ══════════════════════════════════════════════════════════════
// COUCHE API — communication avec l'API Gateway (port 3000)
// ══════════════════════════════════════════════════════════════
const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3000/api';

// Callback de déconnexion injecté par le contexte Auth (évite import circulaire)
let onUnauthorized = null;
export function setOnUnauthorized(fn) {
  onUnauthorized = fn;
}

async function apiCall(method, endpoint, body = null, auth = true) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = localStorage.getItem('token');
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);

  const res = await fetch(`${API_BASE}${endpoint}`, options);
  let data = {};
  try { data = await res.json(); } catch { /* réponse vide */ }

  if (!res.ok && res.status === 401) {
    if (onUnauthorized) onUnauthorized();
  }

  return { ok: res.ok, status: res.status, data };
}

// ── Auth ──────────────────────────────────────────────────────
export const Auth = {
  requestOtp:       (uin)             => apiCall('POST', '/auth/otp/request',       { uin }, false),
  validateOtp:      (uin, otp)        => apiCall('POST', '/auth/otp/validate',      { uin, otp }, false),
  validateBiometric:(uin)             => apiCall('POST', '/auth/biometric/validate', { uin, biometricData: 'MOCK_FINGERPRINT' }, false),
  loginAgent:       (email, password) => apiCall('POST', '/auth/login',             { email, password }, false),
  getProfile:       ()                => apiCall('GET',  '/auth/profile'),
  // Vérification cryptographique d'un Verifiable Credential (par UIN ou par JWT)
  verifierVC:       (payload)         => apiCall('POST', '/auth/vc/verifier',        payload, false),
  // MOSIP e-Signet — authentification OIDC réelle
  esignetUrl:       ()                => apiCall('GET',  '/auth/esignet/url',        null,    false),
  esignetCallback:  (code, state)     => apiCall('POST', '/auth/esignet/callback',   { code, state }, false),
};

// ── Demandes ──────────────────────────────────────────────────
export const Demandes = {
  getCatalogue:     ()     => apiCall('GET', '/demandes/catalogue', null, false),
  getServiceDetail: (code) => apiCall('GET', `/demandes/catalogue/${code}`, null, false),

  soumettreFormData: async (formData) => {
    const token = localStorage.getItem('token');
    const res = await fetch(`${API_BASE}/demandes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const data = await res.json();
    return { ok: res.ok, status: res.status, data };
  },

  mesDemandes:         ()         => apiCall('GET', '/demandes/mes-demandes'),
  suivre:              (numero)   => apiCall('GET', `/demandes/${numero}`),
  lister:              (params='')=> apiCall('GET', `/demandes?${params}`),
  getDetail:           (id)       => apiCall('GET', `/demandes/${id}/detail`),
  documentUrl:         (id)       => `${API_BASE}/demandes/${id}/document`,
  traiter:             (id, a, m) => apiCall('PATCH', `/demandes/${id}/traiter`, { action: a, motif_rejet: m }),
  traiterAvecDoc:      (id, formData) => {
    const token = localStorage.getItem('token');
    return fetch(`${API_BASE}/demandes/${id}/traiter`, {
      method: 'PATCH', headers: { Authorization: `Bearer ${token}` }, body: formData,
    }).then(r => r.json().then(d => ({ ok: r.ok, data: d })));
  },
  statistiques:        () => apiCall('GET', '/demandes/admin/stats'),
  statistiquesDetails: () => apiCall('GET', '/demandes/stats/details'),
  fichierUrl:          (filename) => `${API_BASE}/demandes/fichiers/${filename}`,
  assistant:           (question, history = [], role = 'CITOYEN') => apiCall('POST', '/demandes/assistant', { question, history, role }, false),
  notifications:       () => apiCall('GET', '/demandes/notifications'),
};

// ── Wallet SSI ────────────────────────────────────────────────
export const Wallet = {
  get:                ()             => apiCall('GET',   '/auth/wallet'),
  updateProfil:       (data)         => apiCall('PATCH', '/auth/profil', data),
  toggleConsentement: (code)         => apiCall('PATCH', `/auth/consentements/${code}`),
  updateChamps:       (code, champs) => apiCall('PATCH', `/auth/consentements/${code}/champs`, { champs }),
  // Export de l'attestation : credential JSON-LD + QR Code PixelPass
  exporter:           ()             => apiCall('GET',   '/auth/wallet/export'),
};

// ── Pré-inscriptions ──────────────────────────────────────────
export const PreInscriptions = {
  soumettre: (data)   => apiCall('POST', '/auth/pre-inscription', data, false),
  lister:    (s='')   => apiCall('GET',  `/auth/pre-inscriptions${s ? '?statut=' + s : ''}`),
  traiter:   (id, action, motif) => apiCall('PATCH', `/auth/pre-inscriptions/${id}/traiter`, { action, motif_rejet: motif }),
};

// ── Gestion agents (admin) ────────────────────────────────────
export const Agents = {
  lister:        (params='') => apiCall('GET',   `/auth/agents?${params}`),
  creer:         (data)      => apiCall('POST',  '/auth/agents', data),
  toggleStatut:  (id)        => apiCall('PATCH', `/auth/agents/${id}/statut`),
  resetPassword: (id)        => apiCall('PATCH', `/auth/agents/${id}/reset-password`),
};

export { API_BASE };
