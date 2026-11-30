// ══════════════════════════════════════════════════════════════
// LE PAIEMENT — simulé
//
// Aucune passerelle Mobile Money n'est jointe : c'est une étude, pas un
// service en production. Le montant est celui déjà affiché au catalogue
// (types_services.cout, un texte libre comme « 150 000 GNF »), jamais
// resaisi ailleurs — deux sources pour le même chiffre finiraient par
// diverger.
// ══════════════════════════════════════════════════════════════
const crypto = require('crypto');

const OPERATEURS = ['ORANGE_MONEY', 'MTN_MONEY'];

/** « 150 000 GNF » → 150000 ; « Gratuit » ou vide → null. */
function montantDepuisCout(cout) {
  const chiffres = String(cout || '').replace(/[^\d]/g, '');
  return chiffres ? parseInt(chiffres, 10) : null;
}

/** Une référence courte, lisible à l'oral — pas un UUID, qu'on ne dicte pas. */
function genererReference() {
  return `PAY-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

// Numéro guinéen : neuf chiffres commençant par 6, avec ou sans indicatif.
const NUMERO_VALIDE = /^(\+?224)?6\d{8}$/;

module.exports = { OPERATEURS, montantDepuisCout, genererReference, NUMERO_VALIDE };
