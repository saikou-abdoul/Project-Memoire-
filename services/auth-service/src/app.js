require('dotenv').config();
const express    = require('express');
const helmet     = require('helmet');
const morgan     = require('morgan');
const authRoutes = require('./routes/auth.routes');

const app = express();

app.use(helmet());
app.use(morgan('dev'));
app.use(express.json());
// Un point de jeton OAuth reçoit un formulaire encodé, non du JSON : c'est
// ce que prescrit la RFC 6749, et ce qu'envoient les portefeuilles. Sans ce
// lecteur, le corps arrivait vide et la demande était refusée pour
// « unsupported_grant_type » — alors que le type était bien là, illisible.
app.use(express.urlencoded({ extended: false }));

app.use('/api/auth', authRoutes);

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: 'Erreur interne du serveur' });
});

const PORT = process.env.AUTH_PORT || process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Auth-service démarré sur le port ${PORT}`));

module.exports = app;
