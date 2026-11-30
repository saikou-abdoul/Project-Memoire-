// ══════════════════════════════════════════════════════════════
// LES SECRETS DU TRANSPORT
//
// Le secret des sessions du centre SIGPC n'est ni celui du guichet, ni
// celui de la mairie : trois autorités qui partageraient le secret de
// leurs jetons n'en feraient qu'une.
// ══════════════════════════════════════════════════════════════
const crypto = require('crypto');

function secretDesSessions() {
  const declare = (process.env.TRANSPORT_JWT_SECRET || '').trim();
  if (declare.length >= 32) return declare;

  console.warn('[transport] TRANSPORT_JWT_SECRET absent ou trop court — secret de '
             + 'session éphémère : les agents devront se reconnecter après '
             + 'chaque redémarrage. À définir avant toute mise en service.');
  return crypto.randomBytes(48).toString('base64url');
}

module.exports = { JWT_SECRET: secretDesSessions() };
