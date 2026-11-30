// ══════════════════════════════════════════════════════════════
// SIGNATURE DES ÉCHANGES ENTRE LA MAIRIE ET LE GUICHET
//
// Chaque requête entre les deux autorités est signée par HMAC-SHA256, et
// aucune clé ne voyage jamais sur le réseau. Une « clé de service » envoyée
// en en-tête aurait suffi à authentifier — mais quiconque l'aurait captée
// une fois aurait pu tout falsifier ensuite. Ici, ce qui circule est une
// signature, valable pour CE message, à CE moment, sur CE chemin.
//
// Deux clés distinctes, une par sens :
//   CLE_GUICHET_VERS_MAIRIE   le guichet signe ses dépôts, la mairie vérifie ;
//   CLE_MAIRIE_VERS_GUICHET   la mairie signe ses événements, le guichet vérifie.
// Une seule clé pour les deux sens permettrait à qui la vole d'un côté de se
// faire passer pour l'autre.
//
// Ce qui est signé :  horodatage \n MÉTHODE \n chemin \n corps
// — le chemin en fait partie : sans lui, une signature valide pour la
// lecture du dossier A le serait aussi pour le dossier B.
//
// ⚠ Même code dans services/demandes-service/src/services/partenaire.signature.js.
// ══════════════════════════════════════════════════════════════
const crypto = require('crypto');

// Au-delà de cinq minutes, un message est refusé : un message capté ne peut
// pas être rejoué plus tard. En deçà, c'est l'idempotence qui l'empêche de
// produire un second effet.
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

/** Les en-têtes d'une requête signée. */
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

/** { ok } ou { ok: false, code, raison } — jamais d'exception. */
function verifier(secret, { horodatage, signature, methode, chemin, corps }) {
  if (!secret) return { ok: false, code: 503, raison: 'Partenariat non configuré' };
  const h = Number(horodatage);
  if (!Number.isInteger(h)) return { ok: false, code: 401, raison: 'Horodatage absent' };
  if (Math.abs(Date.now() / 1000 - h) > FENETRE_S) {
    return { ok: false, code: 401, raison: 'Message périmé ou daté du futur' };
  }
  const attendue = Buffer.from(signer(secret, h, methode, chemin, corps));
  const recue = Buffer.from(String(signature || ''));
  // Comparaison à temps constant : une comparaison ordinaire s'arrête au
  // premier caractère faux, et sa durée dirait combien étaient justes.
  if (attendue.length !== recue.length || !crypto.timingSafeEqual(attendue, recue)) {
    return { ok: false, code: 401, raison: 'Signature invalide' };
  }
  return { ok: true };
}

module.exports = { cle, signer, entetes, verifier, FENETRE_S };
