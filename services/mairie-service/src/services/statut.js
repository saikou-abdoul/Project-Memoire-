// ══════════════════════════════════════════════════════════════
// LA LISTE DE RÉVOCATION DE LA MAIRIE (W3C Bitstring Status List)
//
// Même procédé que la liste de l'État : un bit par acte, la liste entière
// téléchargée par le vérificateur, qui n'avoue donc jamais quel acte il
// contrôle. Mais c'est la MAIRIE qui la signe : une liste signée par un
// autre que l'émetteur de l'acte ne prouverait rien.
//
// Elle couvre deux familles d'actes :
//   • ceux que la mairie signe elle-même (positions 65 536 et au-delà) ;
//   • ceux que le guichet a signés sous son nom avant le déplacement de la
//     clé (acte_repris, positions basses) — sans quoi leurs révocations
//     s'effaceraient.
// ══════════════════════════════════════════════════════════════
const zlib = require('zlib');
const db = require('../config/database');
const ssi = require('./ssi');

const BITS = 131072;   // taille minimale imposée par la norme

// L'adresse que portent les actes, et d'où le vérificateur lit la liste.
// Les actes antérieurs désignent l'ancienne adresse, sous /api/auth : la
// passerelle relaie les deux ici.
const URL_LISTE = process.env.MAIRIE_STATUT_URL || 'http://host.docker.internal:3000/mairie/statut/1';

function encoder(positions) {
  const octets = Buffer.alloc(BITS / 8, 0);
  for (const p of positions) {
    if (p == null || p < 0 || p >= BITS) continue;
    octets[Math.floor(p / 8)] |= 0b10000000 >> (p % 8);   // bit de poids fort d'abord
  }
  return 'u' + zlib.gzipSync(octets).toString('base64url'); // « u » : en-tête multibase
}

function lireBit(liste, p) {
  const brut = liste.startsWith('u') ? liste.slice(1) : liste;
  const octets = zlib.gunzipSync(Buffer.from(brut, 'base64url'));
  return (octets[Math.floor(p / 8)] & (0b10000000 >> (p % 8))) !== 0;
}

/** Le bloc que porte un acte pour désigner sa position. */
const bloc = (position) => ({
  id: `${URL_LISTE}#${position}`,
  type: 'BitstringStatusListEntry',
  statusPurpose: 'revocation',
  statusListIndex: String(position),
  statusListCredential: URL_LISTE,
});

// La liste est signée à la demande, puis gardée une minute : la signer à
// chaque lecture ne changerait rien pour le vérificateur, et une révocation
// l'invalide aussitôt (oublier) — elle n'attend pas la fin de la minute.
let cache = null;
const oublier = () => { cache = null; };

async function liste() {
  if (cache && cache.expire > Date.now()) return cache.vc;
  const { rows } = await db.query(
    `SELECT index_statut FROM acte_delivre WHERE statut = 'REVOQUE'
     UNION ALL
     SELECT index_statut FROM acte_repris  WHERE statut = 'REVOQUE'`);
  const vc = await ssi.signerListe({
    id: URL_LISTE,
    sujet: { id: `${URL_LISTE}#list`, type: 'BitstringStatusList', statusPurpose: 'revocation',
             encodedList: encoder(rows.map((r) => r.index_statut)) },
  });
  cache = { vc, expire: Date.now() + 60_000 };
  return vc;
}

module.exports = { URL_LISTE, bloc, liste, oublier, encoder, lireBit };
