// ══════════════════════════════════════════════════════════════
// SIGNATURE DES ÉCHANGES ENTRE LE TRANSPORT ET LE GUICHET
//
// Même code que services/mairie-service/src/services/signature.js et
// services/demandes-service/src/services/partenaire.signature.js :
// HMAC-SHA256, horodatage + méthode + chemin + corps, aucune clé ne
// voyage jamais sur le réseau.
// ══════════════════════════════════════════════════════════════
const crypto = require('crypto');

const FENETRE_S = 300;

function cle(nom) {
  const v = (process.env[nom] || '').trim();
  return v.length >= 32 ? v : null;
}

function chaine(horodatage, methode, chemin, corps) {
  return `${horodatage}\n${String(methode).toUpperCase()}\n${chemin}\n${corps || ''}`;
}

function signer(secret, horodatage, methode, chemin, corps) {
  return 'sha256=' + crypto.createHmac('sha256', secret)
    .update(chaine(horodatage, methode, chemin, corps)).digest('hex');
}

function entetes(secret, partenaire, methode, chemin, corps, suppl = {}) {
  const horodatage = Math.floor(Date.now() / 1000);
  return {
    'Content-Type': 'application/json',
    'X-Partenaire': partenaire,
    'X-Horodatage': String(horodatage),
    'X-Signature': signer(secret, horodatage, methode, chemin, corps),
    ...suppl,
  };
}

function verifier(secret, { horodatage, signature, methode, chemin, corps }) {
  if (!secret) return { ok: false, code: 503, raison: 'Partenariat non configuré' };
  const h = Number(horodatage);
  if (!Number.isInteger(h)) return { ok: false, code: 401, raison: 'Horodatage absent' };
  if (Math.abs(Date.now() / 1000 - h) > FENETRE_S) {
    return { ok: false, code: 401, raison: 'Message périmé ou daté du futur' };
  }
  const attendue = Buffer.from(signer(secret, h, methode, chemin, corps));
  const recue = Buffer.from(String(signature || ''));
  if (attendue.length !== recue.length || !crypto.timingSafeEqual(attendue, recue)) {
    return { ok: false, code: 401, raison: 'Signature invalide' };
  }
  return { ok: true };
}

module.exports = { cle, signer, entetes, verifier, FENETRE_S };
