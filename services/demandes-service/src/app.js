require('dotenv').config();
const express        = require('express');
const helmet         = require('helmet');
const morgan         = require('morgan');
const demandesRoutes = require('./routes/demandes.routes');

const app = express();

app.use(helmet());
app.use(morgan('dev'));
// Les octets reçus sont conservés : les événements de la mairie sont signés,
// et une signature se vérifie sur ce qui a été signé, non sur un JSON
// ré-sérialisé qui pourrait différer de l'original.
app.use(express.json({ verify: (req, res, octets) => { req.corpsBrut = octets.toString('utf8'); } }));

app.use('/api/demandes', demandesRoutes);

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: 'Erreur interne du serveur' });
});

const PORT = process.env.DEMANDES_PORT || process.env.PORT || 3002;
app.listen(PORT, () => {
  console.log(`Demandes-service démarré sur le port ${PORT}`);
  // Les demandes d'acte de naissance partent vers la mairie ; celles qu'une
  // coupure a retenues sont reprises à chaque passage.
  require('./services/transmission').demarrer();
});

module.exports = app;
