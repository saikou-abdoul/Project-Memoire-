const { cle, verifier } = require('../services/signature');

/**
 * Exige une requête signée par le guichet.
 *
 * Aucune session, aucun compte : le guichet n'est pas un agent de la mairie,
 * c'est une autre autorité. Il prouve qu'il est l'auteur du message en le
 * signant, et la signature couvre le chemin et le corps — ni l'un ni l'autre
 * ne peut être modifié en route.
 */
function exigerGuichet(req, res, next) {
  if (req.headers['x-partenaire'] !== 'guichet') {
    return res.status(401).json({ success: false, message: 'Partenaire non reconnu' });
  }
  const resultat = verifier(cle('CLE_GUICHET_VERS_MAIRIE'), {
    horodatage: req.headers['x-horodatage'],
    signature:  req.headers['x-signature'],
    methode:    req.method,
    chemin:     req.originalUrl,
    corps:      req.corpsBrut || '',
  });
  if (!resultat.ok) {
    console.warn(`[mairie] requête partenaire refusée — ${resultat.raison}`);
    return res.status(resultat.code).json({ success: false, message: resultat.raison });
  }
  return next();
}

module.exports = { exigerGuichet };
