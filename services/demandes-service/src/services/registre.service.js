// ══════════════════════════════════════════════════════════════
// Accès au registre national — filiation
//
// La filiation est de l'état civil, et l'état civil appartient au registre.
// L'agent du guichet la SAISIT parce que c'est lui qui reçoit la demande
// d'acte, mais ce qu'il saisit part au registre : la conserver ici
// produirait deux vérités, dont une sans autorité.
//
// Ce client est distinct de celui de l'auth-service, et c'est délibéré :
// deux services qui partageraient un module partageraient aussi ses pannes,
// et celui-ci ne fait qu'une chose.
// ══════════════════════════════════════════════════════════════
const axios = require('axios');

const BASE        = process.env.REGISTRE_URL || 'http://host.docker.internal:3005';
const IDENTIFIANT = process.env.REGISTRE_SERVICE_ID  || 'service-guichet';
const CLE         = process.env.REGISTRE_SERVICE_CLE || '';

let jeton = null;
let expire = 0;

async function _session() {
  if (jeton && Date.now() < expire - 60_000) return jeton;
  if (!CLE) throw new Error('REGISTRE_SERVICE_CLE absente');

  const { data } = await axios.post(`${BASE}/v1/registre/session`,
    { identifiant: IDENTIFIANT, cle: CLE },
    { headers: { 'Content-Type': 'application/json' }, timeout: 8000 });

  jeton  = data.jeton;
  expire = new Date(data.expire_le).getTime();
  return jeton;
}

async function _entetes() {
  return { Authorization: `Bearer ${await _session()}`,
           'Content-Type': 'application/json' };
}

/** L'identité civile complète, filiation comprise. */
async function identiteParUin(uin) {
  try {
    const { data } = await axios.get(
      `${BASE}/v1/registre/identite/${encodeURIComponent(uin)}`,
      { headers: await _entetes(), timeout: 8000 });
    return data;
  } catch (err) {
    if (err.response?.status === 404) return null;
    if (err.response?.status === 401) { jeton = null; }
    throw new Error(`Registre injoignable : ${err.message}`);
  }
}

/**
 * Enregistre la filiation au registre.
 *
 * On résout d'abord l'identifiant interne : le registre indexe ses dossiers
 * par un identifiant qui lui est propre, et n'expose l'UIN que comme clé de
 * consultation. C'est ce qui lui permet de renuméroter sans que la
 * plateforme s'en aperçoive.
 */
async function poserFiliation(uin, filiation) {
  const identite = await identiteParUin(uin);
  if (!identite?.id) throw new Error('Aucun citoyen enrôlé sous cet identifiant');

  const { data } = await axios.put(
    `${BASE}/v1/registre/individus/${identite.id}/filiation`,
    filiation, { headers: await _entetes(), timeout: 10000 });
  return data;
}

module.exports = { identiteParUin, poserFiliation };
