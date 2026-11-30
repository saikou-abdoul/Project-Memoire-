const jwt = require('jsonwebtoken');
const db = require('../config/database');
const { JWT_SECRET } = require('../config/secrets');

// Émetteur des jetons du transport. Un jeton du guichet ou de la mairie,
// même signé d'un secret identique par erreur de configuration, n'aurait
// pas cet émetteur et serait refusé.
const EMETTEUR = 'transport-conakry';

/**
 * Exige une session du centre SIGPC, et l'un des rôles donnés.
 *
 * Le compte est relu en base à chaque requête : un agent désactivé perd
 * l'accès immédiatement, et non à l'expiration de son jeton.
 */
const exiger = (roles = []) => async (req, res, next) => {
  const entete = req.headers.authorization || '';
  const jeton = entete.startsWith('Bearer ') ? entete.slice(7) : null;
  if (!jeton) return res.status(401).json({ success: false, message: 'Session requise' });

  let charge;
  try {
    charge = jwt.verify(jeton, JWT_SECRET, { issuer: EMETTEUR });
  } catch {
    return res.status(401).json({ success: false, message: 'Session invalide ou expirée' });
  }

  try {
    const { rows } = await db.query(
      `SELECT id, nom, prenom, email, role, centre, actif
         FROM agent_transport WHERE id = $1`,
      [charge.sub]);
    const agent = rows[0];
    if (!agent || !agent.actif) {
      return res.status(401).json({ success: false, message: 'Compte désactivé' });
    }
    if (roles.length && !roles.includes(agent.role)) {
      return res.status(403).json({ success: false, message: 'Action réservée à un autre rôle' });
    }
    req.agent = agent;
    return next();
  } catch (err) {
    console.error('[transport] contrôle de session :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

module.exports = { exiger, EMETTEUR };
