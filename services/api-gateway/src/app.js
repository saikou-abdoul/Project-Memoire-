require('dotenv').config();
const express    = require('express');
const proxy      = require('express-http-proxy');
const helmet     = require('helmet');
const morgan     = require('morgan');
const rateLimit  = require('express-rate-limit');

const app = express();

// Derrière nginx depuis l'ajout du TLS : sans cette ligne, express-rate-limit
// lirait l'adresse du proxy plutôt que celle de l'appelant.
app.set('trust proxy', 1);

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(morgan('combined'));
// Pas de body parser ici — le gateway ne fait que proxifier,
// chaque service gère son propre parsing (JSON ou multipart)

// CORS — autoriser le frontend (file://, localhost:*)
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  // PUT y figure depuis que la filiation s'enregistre : sans lui, le
  // navigateur refuse la requête AVANT de l'envoyer, et l'erreur qui
  // remonte — « Failed to fetch » — ne dit pas que la méthode est en cause.
  res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// ── Rate limiting global ──────────────────────────────────────
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  message: { success: false, message: 'Trop de requêtes, réessayez plus tard' },
});

const otpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: { success: false, message: 'Trop de demandes OTP, réessayez dans 1 heure' },
  keyGenerator: (req) => req.body?.uin || req.ip,
});

// La connexion du personnel (email + mot de passe) : dix échecs par quart
// d'heure et par adresse, comme la mairie et le transport. Les connexions
// réussies ne comptent pas — un agent qui se trompe une fois n'est pas puni.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Trop de tentatives de connexion, réessayez dans quelques minutes' },
});

app.use(globalLimiter);

// ── Proxy vers les services ───────────────────────────────────
const AUTH_URL       = process.env.AUTH_SERVICE_URL     || 'http://localhost:3001';
const DEMANDES_URL   = process.env.DEMANDES_SERVICE_URL || 'http://localhost:3002';
const NOTIF_URL      = process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3003';

// Auth — OTP avec rate limit spécifique
const PROXY_OPTS = {
  proxyReqPathResolver: req => req.originalUrl,
  parseReqBody: false,   // stream le body brut sans le bufferiser ni le parser
};

// ── La liste de révocation de la mairie ───────────────────────
// Signée et servie par la mairie elle-même (mairie-service). Deux adresses y
// mènent : celle que portent les actes signés depuis le lot 4, et celle,
// sous /api/auth, que portent les actes signés par le guichet avant — ils
// circulent encore, et leur révocation doit rester lisible. Déclarée AVANT
// le relais de /api/auth, qui l'aurait sinon captée.
const MAIRIE_URL = process.env.MAIRIE_SERVICE_URL || 'http://localhost:3006';
for (const adresse of ['/mairie/statut/1', '/api/auth/mairie/statut/1']) {
  app.use(adresse, proxy(MAIRIE_URL, {
    proxyReqPathResolver: () => '/api/mairie/statut/1',
    parseReqBody: false,
  }));
}

// ── La liste de révocation du transport (centres SIGPC) ───────
// Même principe que la mairie ci-dessus : signée et servie par
// transport-service, jamais par le guichet.
const TRANSPORT_URL = process.env.TRANSPORT_SERVICE_URL || 'http://localhost:3007';
app.use('/transport/statut/1', proxy(TRANSPORT_URL, {
  proxyReqPathResolver: () => '/api/transport/statut/1',
  parseReqBody: false,
}));

app.use('/api/auth/otp/request', otpLimiter, proxy(AUTH_URL, PROXY_OPTS));
app.use('/api/auth/login',       loginLimiter, proxy(AUTH_URL, PROXY_OPTS));
app.use('/api/auth',         proxy(AUTH_URL,      PROXY_OPTS));
app.use('/api/demandes',     proxy(DEMANDES_URL,  PROXY_OPTS));
app.use('/api/notifications', proxy(NOTIF_URL,    PROXY_OPTS));

// ── Surface OpenID4VCI à la racine ────────────────────────────
// Un portefeuille cherche les métadonnées du serveur d'autorisation à
// l'emplacement de la RFC 8414 : « /.well-known/... » inséré APRÈS l'hôte
// et AVANT le chemin. Avec un émetteur annoncé sous « /api/auth », cela
// donne « /.well-known/oauth-authorization-server/api/auth » — que rien ne
// sert, d'où l'abandon du portefeuille.
//
// Plutôt que d'inventer ce chemin, on annonce un émetteur SANS chemin et
// on expose ici la poignée de routes qu'il implique. Les deux emplacements
// coïncident alors, et le portefeuille trouve ce qu'il cherche là où la
// spécification lui dit de regarder.
const OID4VCI = {
  '/.well-known/openid-credential-issuer':   '/api/auth/.well-known/openid-credential-issuer',
  '/.well-known/oauth-authorization-server': '/api/auth/mobile/.well-known/oauth-authorization-server',
  '/credential-offer':                       '/api/auth/credential-offer',
  '/token':                                  '/api/auth/mobile/token',
  '/credential':                             '/api/auth/credential',
  // La liste d'état doit être joignable à l'adresse que les attestations
  // portent, et elles portent la racine : une attestation qui désigne une
  // liste introuvable est une attestation qu'on ne peut pas révoquer.
  '/statut/1':                               '/api/auth/statut/1',
  // La liste de la commune est relayée plus haut, vers la mairie.
};

for (const [racine, interne] of Object.entries(OID4VCI)) {
  app.use(racine, proxy(AUTH_URL, {
    // La chaîne de requête est reportée : la réécrire sans elle faisait
    // perdre « ?document=… », et l'offre repartait sur l'attestation
    // d'identité quel que soit le document demandé.
    proxyReqPathResolver: (req) => {
      const i = req.originalUrl.indexOf('?');
      return i === -1 ? interne : interne + req.originalUrl.slice(i);
    },
    parseReqBody: false,
  }));
}

// Health global
app.get('/health', (req, res) =>
  res.json({ success: true, service: 'api-gateway', status: 'ok' })
);

// 404
app.use((req, res) => res.status(404).json({ success: false, message: 'Route introuvable' }));

const PORT = process.env.GATEWAY_PORT || process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API Gateway démarré sur le port ${PORT}`));
