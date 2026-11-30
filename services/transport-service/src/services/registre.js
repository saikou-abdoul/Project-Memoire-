// ══════════════════════════════════════════════════════════════
// LE CENTRE SIGPC LIT LE REGISTRE NATIONAL
//
// Même mécanisme que la mairie — un poste de service, une clé échangée
// contre un jeton de courte durée — mais sous SA propre identité :
// `service-transport-conakry`. Droit CONSULTATION uniquement : le
// transport ne déclare rien au registre (ni naissance, ni décès, ni
// mariage), il ne fait que lire une identité pour confirmer son
// existence et son âge.
// ══════════════════════════════════════════════════════════════
const BASE        = process.env.REGISTRE_URL || 'http://registre-national:3005';
const IDENTIFIANT = process.env.REGISTRE_SERVICE_ID || 'service-transport-conakry';
const CLE         = (process.env.REGISTRE_SERVICE_CLE || '').trim();

class RegistreIndisponible extends Error {}

let jeton = null;
let expire = 0;

async function _session() {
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
    jeton = null;
    return _lire(chemin, false);
  }
  if (!reponse.ok) throw new RegistreIndisponible(`Registre : HTTP ${reponse.status}`);
  return reponse.json();
}

/**
 * L'identité civile et la filiation d'un UIN, ou `null` si personne n'est
 * enrôlé sous cet identifiant.
 */
const identiteParUin = (uin) => _lire(`/v1/registre/identite/${encodeURIComponent(uin)}`);

module.exports = { identiteParUin, RegistreIndisponible, IDENTIFIANT };
