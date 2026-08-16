const express    = require('express');
const { body }   = require('express-validator');
const controller = require('../controllers/auth.controller');
const validate   = require('../middlewares/validate');
const verifyToken = require('../middlewares/auth');

const router = express.Router();

// Health
router.get('/health', controller.health);

// Citoyen — OTP
router.post('/otp/request',
  body('uin').isString().trim().matches(/^\d{10,20}$/).withMessage('UIN invalide (10-20 chiffres)'),
  validate,
  controller.requestOtp
);

router.post('/otp/validate',
  body('uin').isString().trim().notEmpty(),
  body('otp').isLength({ min: 6, max: 6 }).withMessage('OTP doit contenir 6 chiffres'),
  validate,
  controller.validateOtp
);

// Citoyen — Authentification biométrique (empreinte digitale)
router.post('/biometric/validate',
  body('uin').isString().trim().matches(/^\d{10,20}$/).withMessage('UIN invalide (10-20 chiffres)'),
  validate,
  controller.validateBiometric
);

// Agent / Admin — Email + Password
router.post('/login',
  body('email').isEmail().withMessage('Email invalide'),
  body('password').notEmpty().withMessage('Mot de passe requis'),
  validate,
  controller.loginAgent
);

// Profil citoyen (authentifié)
router.get ('/profile',                         verifyToken(['CITOYEN']), controller.getProfile);
// Wallet numérique SSI
router.get ('/wallet',                          verifyToken(['CITOYEN']), controller.getWallet);
// Export de l'attestation : fichier JSON-LD + QR Code, vérifiables par un tiers
router.get ('/wallet/export',                   verifyToken(['CITOYEN']), controller.exporterCredential);
router.patch('/profil',                         verifyToken(['CITOYEN']), controller.updateProfil);
router.patch('/consentements/:service_code',             verifyToken(['CITOYEN']), controller.toggleConsentement);
router.patch('/consentements/:service_code/champs',      verifyToken(['CITOYEN']), controller.updateChampsConsentement);
router.get  ('/consentements/:service_code/statut',      verifyToken(['CITOYEN']), controller.verifierConsentement);

// ── Authentification MOSIP e-Signet (OIDC réel, publique) ────
router.get ('/esignet/url',      controller.esignetUrl);
router.post('/esignet/callback', controller.esignetCallback);

// ── OpenID4VCI — la plateforme comme émetteur pour un portefeuille ──
// Lues et appelées par Mimoto, le backend du portefeuille Inji Web.
router.get ('/.well-known/openid-credential-issuer',   controller.oid4vciMetadata);
router.get ('/.well-known/oauth-authorization-server', controller.oid4vciAuthServer);
router.post('/credential',                           controller.oid4vciCredential);

// ── Vérification d'un Verifiable Credential (publique) ───────
// Principe SSI : la vérification est cryptographique, donc ouverte à tout tiers.
router.post('/vc/verifier', controller.verifierVC);

// ── Pré-inscription citoyen (publique) ───────────────────────
router.post('/pre-inscription', controller.preInscrire);

// ── Gestion pré-inscriptions (ADMIN) ─────────────────────────
router.get   ('/pre-inscriptions',           verifyToken(['ADMIN']), controller.listerPreInscriptions);
router.patch ('/pre-inscriptions/:id/traiter', verifyToken(['ADMIN']), controller.traiterPreInscription);

// ── Gestion des agents (ADMIN uniquement) ────────────────────
router.post  ('/agents',                 verifyToken(['ADMIN']), controller.creerAgent);
router.get   ('/agents',                 verifyToken(['ADMIN']), controller.listerAgents);
router.patch ('/agents/:id/statut',      verifyToken(['ADMIN']), controller.toggleStatut);
router.patch ('/agents/:id/reset-password', verifyToken(['ADMIN']), controller.resetPassword);

module.exports = router;
