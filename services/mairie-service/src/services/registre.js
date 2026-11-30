// ══════════════════════════════════════════════════════════════
// LA MAIRIE LIT LE REGISTRE NATIONAL
//
// Même mécanisme que le guichet — un poste de service, une clé échangée
// contre un jeton de courte durée — mais sous SA propre identité :
// `service-mairie-conakry`. Le journal du registre distingue ainsi ce que
// la mairie a consulté de ce que le guichet a consulté.
//
// La mairie ne recopie rien de ce qu'elle lit. L'identité et la filiation
// sont relues à chaque instruction et à chaque consultation d'un dossier,
// puis n'existeront plus que dans l'acte signé (lot 4).
// ══════════════════════════════════════════════════════════════
const BASE        = process.env.REGISTRE_URL || 'http://registre-national:3005';
const IDENTIFIANT = process.env.REGISTRE_SERVICE_ID || 'service-mairie-conakry';
const CLE         = (process.env.REGISTRE_SERVICE_CLE || '').trim();

/** Erreur « le registre ne répond pas » — distincte de « personne n'est enrôlé ». */
class RegistreIndisponible extends Error {}

let jeton = null;
let expire = 0;

async function _session() {
  // Un jeton par période de validité, pas un par appel : ouvrir une session
  // à chaque lecture remplirait le journal du registre de bruit.
  if (jeton && Date.now() < expire - 60_000) return jeton;
  if (!CLE) throw new RegistreIndisponible('REGISTRE_SERVICE_CLE absente');

  let reponse;
  try {
    reponse = await fetch(`${BASE}/v1/registre/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifiant: IDENTIFIANT, cle: CLE }),
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    throw new RegistreIndisponible(`Registre injoignable : ${err.message}`);
  }
  if (!reponse.ok) throw new RegistreIndisponible(`Registre : session refusée (HTTP ${reponse.status})`);
  const data = await reponse.json();
  jeton = data.jeton;
  expire = new Date(data.expire_le).getTime();
  return jeton;
}

async function _lire(chemin, reprise = true) {
  const t = await _session();
  let reponse;
  try {
    reponse = await fetch(`${BASE}${chemin}`, {
      headers: { Authorization: `Bearer ${t}` },
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    throw new RegistreIndisponible(`Registre injoignable : ${err.message}`);
  }
  if (reponse.status === 404) return null;
  if (reponse.status === 401 && reprise) {
    // Session révoquée ou registre redémarré : une nouvelle session, une
    // seule fois — une clé réellement refusée ne doit pas faire boucler.
    jeton = null;
    return _lire(chemin, false);
  }
  if (!reponse.ok) throw new RegistreIndisponible(`Registre : HTTP ${reponse.status}`);
  return reponse.json();
}

/**
 * L'identité civile et la filiation d'un UIN, ou `null` si personne n'est
 * enrôlé sous cet identifiant. Lève RegistreIndisponible si le registre
 * ne peut pas répondre : « je ne sais pas » n'est pas « il n'existe pas ».
 */
const identiteParUin = (uin) => _lire(`/v1/registre/identite/${encodeURIComponent(uin)}`);

async function _ecrire(methode, chemin, corps) {
  const t = await _session();
  let reponse;
  try {
    reponse = await fetch(`${BASE}${chemin}`, {
      method: methode,
      headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(corps),
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    throw new RegistreIndisponible(`Registre injoignable : ${err.message}`);
  }
  if (!reponse.ok) {
    let detail = '';
    try { detail = (await reponse.json()).detail || ''; } catch { /* corps non-JSON */ }
    throw new Error(`Registre : HTTP ${reponse.status}${detail ? ` — ${detail}` : ''}`);
  }
  return reponse.json();
}

/**
 * Ouvre un dossier au registre pour un enfant qui n'y existe pas encore —
 * la déclaration de naissance (lot 8). Rend { id, statut, uin: null } :
 * aucun UIN n'est attribué avant l'enrôlement biométrique, des années plus
 * tard. Droit DECLARATION requis (jamais ENROLEMENT pour la mairie).
 */
const creerIndividu = (identite) => _ecrire('POST', '/v1/registre/individus', identite);

/**
 * Pose la filiation et les mentions de naissance détaillées d'un individu
 * fraîchement créé. Un remplacement complet — pas un ajout — mais pour un
 * individu qui vient d'être créé, il n'y a rien à écraser.
 */
const poserFiliation = (individuId, filiation) =>
  _ecrire('PUT', `/v1/registre/individus/${encodeURIComponent(individuId)}/filiation`, filiation);

/**
 * Clôture une identité déjà enrôlée par un décès. Ne la supprime ni ne la
 * modifie — seul le statut devient terminal. Droit DECES requis.
 */
const declarerDeces = (individuId, deces) =>
  _ecrire('PUT', `/v1/registre/individus/${encodeURIComponent(individuId)}/deces`, deces);

/**
 * Enregistre l'union de deux identités déjà enrôlées. Ne touche à aucune
 * des deux — seule une ligne apparaît au registre. Droit MARIAGE requis.
 * Le registre revalide tout (âge, parenté, statut matrimonial) : un rejet
 * ici est fonctionnel, pas un incident technique.
 */
const creerMariage = (mariage) => _ecrire('POST', '/v1/registre/mariages', mariage);

module.exports = {
  identiteParUin, creerIndividu, poserFiliation, declarerDeces, creerMariage,
  RegistreIndisponible, IDENTIFIANT,
};
