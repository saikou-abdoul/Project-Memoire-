// ══════════════════════════════════════════════════════════════
// CENTRE SIGPC — Ministère des Transports
//
// Autorité partenaire du Guichet Unique, distincte de la mairie : sa
// base, ses comptes, son point d'entrée, sa clé de signature. Le guichet
// lui transmet des demandes de permis de conduire ; il les instruit, les
// fait signer par le responsable du centre, et lui rend le permis signé.
// ══════════════════════════════════════════════════════════════
require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const routes = require('./routes');
const evenements = require('./services/evenements');
const ssi = require('./services/ssi');

const app = express();

app.set('trust proxy', 1);

app.use(helmet());
app.use(morgan('combined'));
app.use(express.json({ limit: '1mb', verify: (req, res, octets) => { req.corpsBrut = octets.toString('utf8'); } }));

const ORIGINES = (process.env.TRANSPORT_ORIGINES || 'http://localhost:4000')
  .split(',').map((o) => o.trim()).filter(Boolean);
app.use((req, res, next) => {
  const origine = req.headers.origin;
  if (origine && ORIGINES.includes(origine)) {
    res.header('Access-Control-Allow-Origin', origine);
    res.header('Vary', 'Origin');
    res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  return next();
});

app.use('/api/transport', routes);

app.use((req, res) => res.status(404).json({ success: false, message: 'Route introuvable' }));

const PORT = process.env.PORT || 3007;
app.listen(PORT, () => {
  console.log(`[transport] service démarré sur le port ${PORT}`);
  evenements.demarrer();
  ssi.controlerCle();
});
