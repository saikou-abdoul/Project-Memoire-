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
  // Filiation d'un acte de naissance. Saisie par l'agent, enregistrée AU
  // REGISTRE : ce n'est pas le guichet qui fait autorité sur l'état civil.
  // L'acte tel qu'il s'imprime, avec le code qui porte sa signature.
  acte:                (id)        => apiCall('GET', `/demandes/${id}/acte`),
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
  // Paiement simulé (Mobile Money) — avant le dépôt d'un service payant.
  simulerPaiement:     (type_service_id, operateur, numero_telephone) =>
    apiCall('POST', '/demandes/paiement/simuler', { type_service_id, operateur, numero_telephone }),
};

// ── Wallet SSI ────────────────────────────────────────────────
export const Wallet = {
  get:                ()             => apiCall('GET',   '/auth/wallet'),
  updateProfil:       (data)         => apiCall('PATCH', '/auth/profil', data),
  toggleConsentement: (code)         => apiCall('PATCH', `/auth/consentements/${code}`),
  updateChamps:       (code, champs) => apiCall('PATCH', `/auth/consentements/${code}/champs`, { champs }),
  // Export de l'attestation : credential JSON-LD + QR Code PixelPass
  exporter:           ()             => apiCall('GET',   '/auth/wallet/export'),
  // Offre à scanner par un portefeuille MOBILE. À ne pas confondre avec
  // l'export ci-dessus : celui-ci PRÉSENTE l'attestation à un vérificateur,
  // celle-là la FAIT ENTRER dans un portefeuille. Deux gestes opposés.
  // Sans argument : l'attestation d'identité. Avec un identifiant de
  // document : celui-là précisément — un acte de naissance se range dans un
  // portefeuille comme le reste.
  offreMobile:        (doc)          => apiCall('GET',
    doc ? `/auth/credential-offer?document=${encodeURIComponent(doc)}`
        : '/auth/credential-offer'),
};

// ── Révocation — le geste administratif ───────────────────────
// Réservé à l'administrateur. Ce n'est pas une suppression : l'attestation
// reste en base et chez son détenteur, c'est son bit dans la liste d'état
// publiée qui passe à 1. D'où la possibilité de rétablir.
export const Revocation = {
  lister:   (uin)          => apiCall('GET',    `/auth/credentials/${encodeURIComponent(uin)}`),
  // Sans credential_id, le geste porte sur TOUTES les attestations actives
  // du citoyen. L'écran ne l'offre que comme un choix explicite.
  revoquer: (uin, corps)   => apiCall('POST',   `/auth/credentials/${encodeURIComponent(uin)}/revoquer`, corps),
  retablir: (uin, corps)   => apiCall('DELETE', `/auth/credentials/${encodeURIComponent(uin)}/revoquer`, corps),
};

// ── Vérification d'identité par un tiers (OpenID4VP) ──────────
// Publique à dessein : un vérificateur n'a pas de compte au guichet, et
// c'est le principe même — il vérifie une signature, il ne consulte rien.
export const Verification = {
  // Le type désigne le document réclamé au portefeuille — identité, acte de
  // naissance, passeport… Le serveur le contrôle et exige, à la réception,
  // que le document présenté soit bien celui-là.
  ouvrir: (demandeur, type) => apiCall('POST', '/auth/verification', { demandeur, type }, false),
  // Connexion au guichet par présentation d'attestation : le guichet
  // devient son propre vérificateur, et une présentation valide ouvre
  // une session — sans mot de passe, sans code reçu par courriel.
  connexion: ()        => apiCall('POST', '/auth/connexion-portefeuille', {}, false),
  etat:   (id)         => apiCall('GET',  `/auth/verification/${id}`, null, false),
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

// ── Gestion des comptes citoyens (admin) ───────────────────────
// Accès au portail seulement — l'identité reste celle du registre national.
// ── Administration : catalogue et partenaires (admin) ────────
export const Administration = {
  services:          ()          => apiCall('GET',   '/demandes/admin/services'),
  service:           (code)      => apiCall('GET',   `/demandes/admin/services/${code}`),
  modifierService:   (code, d)   => apiCall('PATCH', `/demandes/admin/services/${code}`, d),
  basculerService:   (code)      => apiCall('PATCH', `/demandes/admin/services/${code}/actif`),
  partenaires:       ()          => apiCall('GET',   '/demandes/admin/partenaires'),
  creerPartenaire:   (d)         => apiCall('POST',  '/demandes/admin/partenaires', d),
  modifierPartenaire: (code, d)  => apiCall('PATCH', `/demandes/admin/partenaires/${code}`, d),
  basculerPartenaire: (code)     => apiCall('PATCH', `/demandes/admin/partenaires/${code}/actif`),
  renouvelerCles:    (code)      => apiCall('POST',  `/demandes/admin/partenaires/${code}/cles`),
  supprimerPartenaire: (code)    => apiCall('DELETE', `/demandes/admin/partenaires/${code}`),
};

export const Citoyens = {
  lister:       (params='') => apiCall('GET',   `/auth/citoyens?${params}`),
  toggleStatut: (uin)       => apiCall('PATCH', `/auth/citoyens/${uin}/statut`),
};

export { API_BASE };
