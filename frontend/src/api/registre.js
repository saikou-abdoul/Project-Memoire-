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

async function json(methode, chemin, corps = null) {
  const options = { method: methode };
  if (corps) {
    options.headers = { 'Content-Type': 'application/json' };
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
  const res = await fetch(`${V1}${chemin}`, { method: 'POST', body: fd });
  let data = {};
  try { data = await res.json(); } catch { /* réponse vide */ }
  return { ok: res.ok, status: res.status, data };
}

export const Registre = {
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
  capturer: (id, blob, agent) =>
    fichier(`/individus/${id}/capture?agent=${encodeURIComponent(agent)}`, blob),

  // Extrait le gabarit et efface l'image dans la même opération.
  extraire: (id, agent) =>
    json('POST', `/individus/${id}/gabarit?agent=${encodeURIComponent(agent)}`),

  // Compare à tous les gabarits enregistrés : doublon, litige ou nouveau.
  dedupliquer: (id, agent) =>
    json('POST', `/individus/${id}/dedupliquer?agent=${encodeURIComponent(agent)}`),

  litiges: () => json('GET', '/litiges'),
  trancher: (dedupId, decision, agent) =>
    json('POST', `/litiges/${dedupId}/trancher`, { decision, agent }),

  individus: (statut) =>
    json('GET', `/individus${statut ? `?statut=${statut}` : ''}`),
  journal: (id) => json('GET', `/individus/${id}/journal`),
  etalonnage: () => json('GET', '/etalonnage'),
};

export default Registre;
