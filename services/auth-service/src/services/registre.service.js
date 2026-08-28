// ══════════════════════════════════════════════════════════════
// Accès au registre national
//
// Le registre est une autorité distincte : la plateforme s'y authentifie
// avec ses propres identifiants de service, et chaque consultation y est
// journalisée avec son demandeur.
//
// Ce service ne sert QUE au parcours de connexion directe par code à
// usage unique, où le citoyen présente lui-même son identifiant national
// à la plateforme. Un parcours passant par e-Signet n'en a pas besoin :
// il reçoit un pseudonyme, et c'est précisément le but.
// ══════════════════════════════════════════════════════════════
const axios = require('axios');

const BASE        = process.env.REGISTRE_URL || 'http://host.docker.internal:3005';
const IDENTIFIANT = process.env.REGISTRE_SERVICE_ID  || 'service-guichet';
const CLE         = process.env.REGISTRE_SERVICE_CLE || '';

let jeton = null;
let expire = 0;

async function _session() {
  // Le jeton est réutilisé tant qu'il vaut : ouvrir une session par appel
  // remplirait le journal du registre de bruit.
  if (jeton && Date.now() < expire - 60_000) return jeton;
  if (!CLE) throw new Error('REGISTRE_SERVICE_CLE absente');

  const { data } = await axios.post(`${BASE}/v1/registre/session`,
    { identifiant: IDENTIFIANT, cle: CLE },
    { headers: { 'Content-Type': 'application/json' }, timeout: 8000 });

  jeton  = data.jeton;
  expire = new Date(data.expire_le).getTime();
  return jeton;
}

/**
 * Rend l'identité civile attachée à un identifiant national, ou `null`
 * si personne n'est enrôlé sous cet identifiant.
 */
async function identiteParUin(uin) {
  try {
    const t = await _session();
    const { data } = await axios.get(
      `${BASE}/v1/registre/identite/${encodeURIComponent(uin)}`,
      { headers: { Authorization: `Bearer ${t}` }, timeout: 8000 });
    return data;
  } catch (err) {
    if (err.response?.status === 404) return null;      // pas enrôlé
    if (err.response?.status === 401) {
      // Jeton périmé ou clé changée : une seule reprise, sans boucler.
      jeton = null;
      throw new Error('Registre : authentification refusée');
    }
    throw new Error(`Registre injoignable : ${err.message}`);
  }
}

async function disponible() {
  try {
    const { data } = await axios.get(`${BASE}/health`, { timeout: 4000 });
    return data?.statut === 'up';
  } catch {
    return false;
  }
}

module.exports = { identiteParUin, disponible };
