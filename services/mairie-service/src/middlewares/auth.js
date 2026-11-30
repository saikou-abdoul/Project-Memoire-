const jwt = require('jsonwebtoken');
const db = require('../config/database');
const { JWT_SECRET } = require('../config/secrets');

// Émetteur des jetons de la mairie. Un jeton du guichet, même signé d'un
// secret identique par erreur de configuration, n'aurait pas cet émetteur et
// serait refusé : les deux autorités ne se confondent pas par accident.
const EMETTEUR = 'mairie-conakry';

/**
 * Exige une session de la mairie, et l'un des rôles donnés.
 *
 * Le compte est relu en base à chaque requête : un agent désactivé par
 * l'administrateur perd l'accès immédiatement, et non à l'expiration de son
 * jeton — un jeton ne peut pas survivre à la décision de retirer un droit.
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
      `SELECT a.id, a.nom, a.prenom, a.email, a.role, a.fonction, a.commune, a.actif, a.mairie_id, m.nom AS mairie
         FROM agent_mairie a JOIN mairie m ON m.id = a.mairie_id WHERE a.id = $1`,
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
    console.error('[mairie] contrôle de session :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

module.exports = { exiger, EMETTEUR };
