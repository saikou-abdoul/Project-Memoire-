// ══════════════════════════════════════════════════════════════
// L'API DE LA MAIRIE — une autre autorité, un autre client
//
// Le poste de la mairie parle DIRECTEMENT à mairie-service, sans passer par
// la passerelle du guichet : c'est une autre autorité, avec ses propres
// comptes. Sa session est donc distincte de celle du guichet — autre clé de
// stockage, autre jeton, autre émetteur. Être connecté au guichet ne donne
// aucun droit à la mairie, et réciproquement.
// ══════════════════════════════════════════════════════════════
const BASE = import.meta.env.VITE_MAIRIE_API || 'http://localhost:3006/api/mairie';
const CLE_SESSION = 'mairie_session';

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
    return { ok: false, status: 0, data: { message: 'Mairie injoignable' } };
  }
  let data = {};
  try { data = await res.json(); } catch { /* corps vide */ }
  // Session expirée ou compte désactivé : on ne laisse pas l'écran
  // continuer comme si de rien n'était.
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
    return { ok: false, status: 0, message: 'Mairie injoignable' };
  }
}

export const Mairie = {
  connexion:     (email, password) => appel('POST', '/auth/login', { email, password }),
  moi:           ()               => appel('GET', '/auth/moi'),
  tableau:       ()               => appel('GET', '/tableau-de-bord'),

  dossiers:      (statut)         => appel('GET', `/dossiers${statut ? `?statut=${statut}` : ''}`),
  dossier:       (id)             => appel('GET', `/dossiers/${id}`),
  piece,
  instruire:     (id)             => appel('POST', `/dossiers/${id}/instruire`, {}),
  transmettre:   (id, justification) => appel('POST', `/dossiers/${id}/transmettre`, justification ? { justification } : {}),
  rejeter:       (id, motif)      => appel('POST', `/dossiers/${id}/rejeter`, { motif }),
  renvoyer:      (id, motif)      => appel('POST', `/dossiers/${id}/renvoyer`, { motif }),
  signer:        (id)             => appel('POST', `/dossiers/${id}/signer`, {}),

  actes:         ()               => appel('GET', '/actes'),
  revoquer:      (id, motif)      => appel('POST', `/actes/${id}/revoquer`, { motif }),
  retablir:      (id, motif)      => appel('DELETE', `/actes/${id}/revoquer`, { motif }),
  revoquerRepris:(index, motif)   => appel('POST', `/actes-repris/${index}/revoquer`, { motif }),
  retablirRepris:(index, motif)   => appel('DELETE', `/actes-repris/${index}/revoquer`, { motif }),

  maSignature:        ()          => appel('GET', '/moi/signature'),
  definirMaSignature: (image)     => appel('PUT', '/moi/signature', { image }),
  supprimerMaSignature: ()        => appel('DELETE', '/moi/signature'),

  agents:        ()               => appel('GET', '/agents'),
  creerAgent:    (agent)          => appel('POST', '/agents', agent),
  basculerAgent: (id)             => appel('PATCH', `/agents/${id}/actif`),
  abandonnes:    ()               => appel('GET', '/evenements/abandonnes'),
  relancer:      (id)             => appel('POST', `/evenements/${id}/relancer`, {}),
};
