require('dotenv').config();
const express    = require('express');
const helmet     = require('helmet');
const morgan     = require('morgan');
const authRoutes = require('./routes/auth.routes');

const app = express();

app.use(helmet());
app.use(morgan('dev'));
app.use(express.json());

app.use('/api/auth', authRoutes);

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: 'Erreur interne du serveur' });
});

const PORT = process.env.AUTH_PORT || process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Auth-service démarré sur le port ${PORT}`));

module.exports = app;
