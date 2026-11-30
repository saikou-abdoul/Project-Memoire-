// ══════════════════════════════════════════════════════════════
// PLATEFORME DE LA MAIRIE DE CONAKRY — service de l'état civil
//
// Autorité partenaire du Guichet Unique, et non l'un de ses modules. Elle a
// sa base, ses comptes, son point d'entrée, et — à partir du lot 4 — la
// clé qui signe ses actes. Le guichet lui transmet des dossiers ; elle les
// instruit, les fait signer par l'officier de l'état civil (Code civil de
// 2019, art. 181 et 185) et lui rend l'acte signé.
//
// Voir docs/Etude-Plateforme-Mairie.md.
// ══════════════════════════════════════════════════════════════
require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const routes = require('./routes');
const evenements = require('./services/evenements');
const ssi = require('./services/ssi');

const app = express();

// Derrière le relais de la passerelle ou du tunnel, l'adresse du client est
// dans l'en-tête transmis ; sans cela, la limite de tentatives de connexion
// compterait toutes les requêtes sous l'adresse du relais.
app.set('trust proxy', 1);

app.use(helmet());
app.use(morgan('combined'));
// Les octets reçus sont gardés tels quels : une signature se vérifie sur ce
// qui a été signé, et un JSON ré-sérialisé n'est pas garanti identique à
// l'original (ordre des clés, espaces, échappements).
app.use(express.json({ limit: '1mb', verify: (req, res, octets) => { req.corpsBrut = octets.toString('utf8'); } }));

// Le poste de la mairie est servi par l'interface commune (port 4000) : on
// n'autorise que cette origine, déclarée, et non « * » — un site tiers n'a
// rien à faire avec l'API d'une autorité d'état civil.
const ORIGINES = (process.env.MAIRIE_ORIGINES || 'http://localhost:4000')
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

app.use('/api/mairie', routes);

app.use((req, res) => res.status(404).json({ success: false, message: 'Route introuvable' }));

const PORT = process.env.PORT || 3006;
app.listen(PORT, () => {
  console.log(`[mairie] service démarré sur le port ${PORT}`);
  evenements.demarrer();
  ssi.controlerCle();
});
