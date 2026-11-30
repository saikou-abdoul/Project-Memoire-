// ══════════════════════════════════════════════════════════════
// LA LISTE DE RÉVOCATION DU TRANSPORT (W3C Bitstring Status List)
//
// Même procédé que la mairie, signée par le TRANSPORT : une liste signée
// par un autre que l'émetteur du permis ne prouverait rien. Pas d'actes
// repris ici — contrairement à la mairie, le transport n'a jamais eu de
// permis signés par le guichet avant son existence.
// ══════════════════════════════════════════════════════════════
const zlib = require('zlib');
const db = require('../config/database');
const ssi = require('./ssi');

const BITS = 131072;

const URL_LISTE = process.env.TRANSPORT_STATUT_URL || 'http://host.docker.internal:3000/transport/statut/1';

function encoder(positions) {
  const octets = Buffer.alloc(BITS / 8, 0);
  for (const p of positions) {
    if (p == null || p < 0 || p >= BITS) continue;
    octets[Math.floor(p / 8)] |= 0b10000000 >> (p % 8);
  }
  return 'u' + zlib.gzipSync(octets).toString('base64url');
}

function lireBit(liste, p) {
  const brut = liste.startsWith('u') ? liste.slice(1) : liste;
  const octets = zlib.gunzipSync(Buffer.from(brut, 'base64url'));
  return (octets[Math.floor(p / 8)] & (0b10000000 >> (p % 8))) !== 0;
}

const bloc = (position) => ({
  id: `${URL_LISTE}#${position}`,
  type: 'BitstringStatusListEntry',
  statusPurpose: 'revocation',
  statusListIndex: String(position),
  statusListCredential: URL_LISTE,
});

let cache = null;
const oublier = () => { cache = null; };

async function liste() {
  if (cache && cache.expire > Date.now()) return cache.vc;
  const { rows } = await db.query(`SELECT index_statut FROM acte_delivre WHERE statut = 'REVOQUE'`);
  const vc = await ssi.signerListe({
    id: URL_LISTE,
    sujet: { id: `${URL_LISTE}#list`, type: 'BitstringStatusList', statusPurpose: 'revocation',
             encodedList: encoder(rows.map((r) => r.index_statut)) },
  });
  cache = { vc, expire: Date.now() + 60_000 };
  return vc;
}

module.exports = { URL_LISTE, bloc, liste, oublier, encoder, lireBit };
