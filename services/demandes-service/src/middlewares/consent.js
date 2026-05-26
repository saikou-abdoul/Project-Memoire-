// ══════════════════════════════════════════════════════════════
// MIDDLEWARE DE VÉRIFICATION DU CONSENTEMENT CITOYEN
// Bloque la soumission d'une demande si le citoyen n'a pas
// autorisé le ministère responsable à accéder à ses données.
// ══════════════════════════════════════════════════════════════
const db = require('../config/database');

// Mapping ministère → service_code (doit rester synchronisé avec auth-service)
const MINISTERE_TO_CODE = {
  "Ministère de l'Intérieur":          'MINISTERE_INTERIEUR',
  "Ministère de la Justice":            'MINISTERE_JUSTICE',
  "Ministère des Affaires Étrangères":  'MINISTERE_AFF_ETRANGERES',
  "Ministère des Transports":           'MINISTERE_TRANSPORTS',
  "Mairie":                             'MAIRIE',
};

/**
 * Vérifie que le citoyen a un consentement actif pour le ministère
 * responsable du service demandé. Bloque avec 403 si révoqué ou absent.
 * Fail-open en cas d'erreur technique (ne bloque pas le service).
 */
const checkConsent = async (req, res, next) => {
  // Uniquement pour les citoyens — les agents/admins ne sont pas concernés
  if (!req.user || req.user.role !== 'CITOYEN') return next();

  const type_service_id = req.body.type_service_id;
  if (!type_service_id) return next();

  try {
    // 1. Récupérer le ministère du service visé
    const { rows: svcRows } = await db.query(
      'SELECT libelle, ministere FROM types_services WHERE id = $1 AND actif = true',
      [type_service_id]
    );
    if (!svcRows.length) return next(); // service inconnu → le controller gère le 404

    const { libelle: service_libelle, ministere } = svcRows[0];
    const service_code = MINISTERE_TO_CODE[ministere];

    if (!service_code) return next(); // ministère non mappé → pas de blocage

    // 2. Vérifier le consentement en base
    const { rows: coRows } = await db.query(
      `SELECT actif, donnees_autorisees
       FROM consentements
       WHERE citoyen_id = $1 AND service_code = $2`,
      [req.user.id, service_code]
    );

    // Consentement inexistant
    if (!coRows.length) {
      return res.status(403).json({
        success:          false,
        requires_consent: true,
        service_code,
        ministere,
        message:
          `Accès refusé : vous devez autoriser ${ministere} à accéder à vos données ` +
          `avant de soumettre une demande de "${service_libelle}". ` +
          `Activez le consentement dans votre Wallet numérique → onglet Consentements.`,
      });
    }

    // Consentement révoqué
    if (!coRows[0].actif) {
      return res.status(403).json({
        success:          false,
        requires_consent: true,
        service_code,
        ministere,
        message:
          `Accès refusé : vous avez révoqué le consentement pour ${ministere}. ` +
          `Réactivez-le dans votre Wallet numérique pour soumettre cette demande.`,
      });
    }

    // 3. Consentement actif — on journalise l'accès aux données
    const donnees = coRows[0].donnees_autorisees || [];
    db.query(
      `INSERT INTO historique_acces
         (citoyen_id, service_code, service_nom, donnees_accedees, contexte)
       VALUES ($1, $2, $3, $4::jsonb, $5)`,
      [
        req.user.id,
        service_code,
        ministere,
        JSON.stringify(donnees),
        `Soumission d'une demande : ${service_libelle}`,
      ]
    ).catch(err => console.error('[checkConsent] historique:', err.message));

    // Attacher les données autorisées à req pour un usage éventuel en aval
    req.donnees_autorisees = donnees;
    return next();

  } catch (err) {
    // Fail-open : une panne du service de consentement ne bloque pas l'utilisateur
    console.error('[checkConsent] Erreur technique:', err.message);
    return next();
  }
};

module.exports = checkConsent;
