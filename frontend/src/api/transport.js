// ══════════════════════════════════════════════════════════════
// L'API DU CENTRE SIGPC — une autre autorité, un autre client
//
// Même principe que api/mairie.js : le poste du centre SIGPC parle
// directement à transport-service, sans passer par la passerelle du
// guichet. Sa session est distincte de celle du guichet et de la mairie —
// autre clé de stockage, autre jeton, autre émetteur.
// ══════════════════════════════════════════════════════════════
const BASE = import.meta.env.VITE_TRANSPORT_API || 'http://localhost:3007/api/transport';
const CLE_SESSION = 'transport_session';

export function lireSession() {
  try { return JSON.parse(localStorage.getItem(CLE_SESSION) || 'null'); } catch { return null; }
}
export function ecrireSession(s) {
  if (s) localStorage.setItem(CLE_SESSION, JSON.stringify(s));
  else localStorage.removeItem(CLE_SESSION);
}

let quandExpire = null;
export function surExpiration(fn) { quandExpire = fn; }

async function appel(methode, chemin, corps = null) {
  const s = lireSession();
  const headers = { 'Content-Type': 'application/json' };
  if (s?.token) headers.Authorization = `Bearer ${s.token}`;
  let res;
  try {
    res = await fetch(`${BASE}${chemin}`, { method: methode, headers, body: corps ? JSON.stringify(corps) : undefined });
  } catch {
    return { ok: false, status: 0, data: { message: 'Centre SIGPC injoignable' } };
  }
  let data = {};
  try { data = await res.json(); } catch { /* corps vide */ }
  if (res.status === 401 && chemin !== '/auth/login' && quandExpire) quandExpire(data.message);
  return { ok: res.ok, status: res.status, data };
}

/** Une pièce : binaire, vérifiée côté serveur. Rend une URL locale, ou l'erreur. */
async function piece(dossierId, pieceId) {
  const s = lireSession();
  try {
    const res = await fetch(`${BASE}/dossiers/${dossierId}/pieces/${pieceId}`, {
      headers: { Authorization: `Bearer ${s?.token || ''}` },
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return { ok: false, status: res.status, message: data.message || `HTTP ${res.status}` };
    }
    return { ok: true, url: URL.createObjectURL(await res.blob()) };
  } catch {
    return { ok: false, status: 0, message: 'Centre SIGPC injoignable' };
  }
}

export const Transport = {
  connexion:   (email, password) => appel('POST', '/auth/login', { email, password }),
  moi:         ()                => appel('GET', '/auth/moi'),
  tableau:     ()                => appel('GET', '/tableau-de-bord'),

  dossiers:    (statut)          => appel('GET', `/dossiers${statut ? `?statut=${statut}` : ''}`),
  dossier:     (id)              => appel('GET', `/dossiers/${id}`),
  piece,
  instruire:   (id, corps)       => appel('POST', `/dossiers/${id}/instruire`, corps || {}),
  transmettre: (id)              => appel('POST', `/dossiers/${id}/transmettre`, {}),
  rejeter:     (id, motif)       => appel('POST', `/dossiers/${id}/rejeter`, { motif }),
  renvoyer:    (id, motif)       => appel('POST', `/dossiers/${id}/renvoyer`, { motif }),
  signer:      (id)              => appel('POST', `/dossiers/${id}/signer`, {}),

  actes:       ()                => appel('GET', '/actes'),
  revoquer:    (id, motif)       => appel('POST', `/actes/${id}/revoquer`, { motif }),
  retablir:    (id, motif)       => appel('DELETE', `/actes/${id}/revoquer`, { motif }),

  agents:        ()               => appel('GET', '/agents'),
  creerAgent:    (agent)          => appel('POST', '/agents', agent),
  basculerAgent: (id)             => appel('PATCH', `/agents/${id}/actif`),

  maSignature:          ()       => appel('GET', '/moi/signature'),
  definirMaSignature:   (image)  => appel('PUT', '/moi/signature', { image }),
  supprimerMaSignature: ()       => appel('DELETE', '/moi/signature'),
};
