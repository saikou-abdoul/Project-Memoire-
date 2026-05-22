require('dotenv').config();
const express    = require('express');
const proxy      = require('express-http-proxy');
const helmet     = require('helmet');
const morgan     = require('morgan');
const rateLimit  = require('express-rate-limit');

const app = express();

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(morgan('combined'));
app.use(express.json());

// CORS — autoriser le frontend (file://, localhost:*)
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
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

app.use(globalLimiter);

// ── Proxy vers les services ───────────────────────────────────
const AUTH_URL       = process.env.AUTH_SERVICE_URL     || 'http://localhost:3001';
const DEMANDES_URL   = process.env.DEMANDES_SERVICE_URL || 'http://localhost:3002';
const NOTIF_URL      = process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3003';

// Auth — OTP avec rate limit spécifique
app.use('/api/auth/otp/request', otpLimiter, proxy(AUTH_URL, {
  proxyReqPathResolver: req => req.originalUrl,
}));
app.use('/api/auth', proxy(AUTH_URL, {
  proxyReqPathResolver: req => req.originalUrl,
}));
app.use('/api/demandes', proxy(DEMANDES_URL, {
  proxyReqPathResolver: req => req.originalUrl,
}));
app.use('/api/notifications', proxy(NOTIF_URL, {
  proxyReqPathResolver: req => req.originalUrl,
}));

// Health global
app.get('/health', (req, res) =>
  res.json({ success: true, service: 'api-gateway', status: 'ok' })
);

// 404
app.use((req, res) => res.status(404).json({ success: false, message: 'Route introuvable' }));

const PORT = process.env.GATEWAY_PORT || process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API Gateway démarré sur le port ${PORT}`));
