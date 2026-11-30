// ══════════════════════════════════════════════════════════════
// LES SECRETS DE LA MAIRIE
//
// Le secret des sessions de la mairie n'est PAS celui du guichet. Deux
// autorités qui partagent le secret de leurs jetons ne sont qu'une : un
// jeton du guichet ouvrirait l'espace de la mairie, et l'inverse.
// ══════════════════════════════════════════════════════════════
const crypto = require('crypto');

function secretDesSessions() {
  const declare = (process.env.MAIRIE_JWT_SECRET || '').trim();
  if (declare.length >= 32) return declare;

  // Repli : un secret TIRÉ AU HASARD, jamais un secret par défaut écrit dans
  // le code — celui-là serait connu de quiconque lit le dépôt. Le prix est
  // que les sessions ne survivent pas à un redémarrage ; c'est acceptable en
  // développement, et le service le dit à chaque démarrage.
  console.warn('[mairie] MAIRIE_JWT_SECRET absent ou trop court — secret de '
             + 'session éphémère : les agents devront se reconnecter après '
             + 'chaque redémarrage. À définir avant toute mise en service.');
  return crypto.randomBytes(48).toString('base64url');
}

module.exports = { JWT_SECRET: secretDesSessions() };
