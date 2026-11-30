// ══════════════════════════════════════════════════════════════
// COUCHE API — Registre national (port 3005)
//
// Volontairement séparée de `api/index.js`, qui passe par la passerelle
// du guichet. Le registre est une autorité distincte : le navigateur lui
// parle directement, et l'image du visage ne transite jamais par les
// serveurs de la plateforme, qui n'ont aucune raison de la voir.
// ══════════════════════════════════════════════════════════════
const BASE = import.meta.env.VITE_REGISTRE_BASE || 'http://localhost:3005';
const V1 = `${BASE}/v1/registre`;

// Le jeton de poste vit à part de celui du guichet : ce sont deux
// autorités, et une session ouverte sur l'une n'ouvre rien sur l'autre.
const CLE_JETON = 'registre_jeton';
export const jetonPoste = () => localStorage.getItem(CLE_JETON);
const enteteAuth = () => {
  const j = jetonPoste();
  return j ? { Authorization: `Bearer ${j}` } : {};
};

async function json(methode, chemin, corps = null) {
  const options = { method: methode, headers: { ...enteteAuth() } };
  if (corps) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(corps);
  }
  const res = await fetch(`${V1}${chemin}`, options);
  let data = {};
  try { data = await res.json(); } catch { /* réponse vide */ }
  return { ok: res.ok, status: res.status, data };
}

async function fichier(chemin, blob, nom = 'capture.jpg') {
  const fd = new FormData();
  fd.append('fichier', blob, nom);
  const res = await fetch(`${V1}${chemin}`, {
    method: 'POST', body: fd, headers: { ...enteteAuth() },
  });
  let data = {};
  try { data = await res.json(); } catch { /* réponse vide */ }
  return { ok: res.ok, status: res.status, data };
}

export const Registre = {
  // Un poste échange sa clé contre un jeton de courte durée. Le nom de
  // l'agent n'est plus transmis en paramètre : il vient du jeton, et le
  // journal du registre enregistre celui-là.
  async ouvrirSession(identifiant, cle) {
    const r = await json('POST', '/session', { identifiant, cle });
    if (r.ok && r.data.jeton) localStorage.setItem(CLE_JETON, r.data.jeton);
    return r;
  },
  fermerSession: () => localStorage.removeItem(CLE_JETON),

  // État du service : quel modèle, l'anti-usurpation est-elle active ?
  async sante() {
    try {
      const res = await fetch(`${BASE}/health`);
      return { ok: res.ok, data: await res.json() };
    } catch {
      return { ok: false, data: null };
    }
  },

  // Ouvre un dossier. Aucun identifiant n'est attribué à ce stade.
  ouvrirDossier: (identite) => json('POST', '/individus', identite),

  // Envoie la photo. Le registre détecte, contrôle l'usurpation, mesure
  // la qualité — et refuse avec un motif lisible plutôt qu'un score seul.
  capturer: (id, blob) => fichier(`/individus/${id}/capture`, blob),

  // Extrait le gabarit et efface l'image dans la même opération.
  extraire: (id) => json('POST', `/individus/${id}/gabarit`),

  // Compare à tous les gabarits enregistrés : doublon, litige ou nouveau.
  dedupliquer: (id) => json('POST', `/individus/${id}/dedupliquer`),

  // La filiation d'un acte de naissance — père, mère, déclarant. Remplace
  // entièrement ce qui existait : reposer la filiation efface l'ancienne.
  poserFiliation: (id, filiation) => json('PUT', `/individus/${id}/filiation`, filiation),

  litiges: () => json('GET', '/litiges'),
  trancher: (dedupId, decision, agent) =>
    json('POST', `/litiges/${dedupId}/trancher`, { decision, agent }),

  individus: (statut) =>
    json('GET', `/individus${statut ? `?statut=${statut}` : ''}`),
  journal: (id) => json('GET', `/individus/${id}/journal`),
  etalonnage: () => json('GET', '/etalonnage'),
};

export default Registre;
