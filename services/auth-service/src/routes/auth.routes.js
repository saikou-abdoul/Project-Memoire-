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

// ── OpenID4VCI mobile — offre à scanner, et jeton contre code pré-autorisé ──
// Le QR d'export existant sert à PRÉSENTER l'attestation à un vérificateur.
// Celui-ci sert à la FAIRE ENTRER dans un portefeuille : ce sont deux gestes
// opposés, et un portefeuille rejette le QR qui n'est pas le sien.
router.get ('/mobile/.well-known/oauth-authorization-server',
                                                     controller.oid4vciAuthServerMobile);
router.get ('/credential-offer',        verifyToken(['CITOYEN']), controller.offreCredentialMobile);
router.post('/mobile/token',                         controller.jetonPreAutorise);

// ── Émission d'un document administratif (service à service) ──
// Ni publique ni citoyenne : seul le service des demandes l'appelle, avec
// un secret partagé. La clé de l'État ne sort pas de ce service.
router.post('/interne/documents', controller.emettreDocument);
// Vérifier un acte remis par la mairie, AVANT que le guichet l'enregistre.
router.post('/interne/actes-mairie/verifier', controller.verifierActeMairie);
router.post('/interne/actes-transport/verifier', controller.verifierActeTransport);
// Tout partenaire du registre : DID et types attendus fournis par l'appelant
router.post('/interne/actes-partenaire/verifier', controller.verifierActePartenaire);

// ── Révocation — la liste d'état (PUBLIQUE) ──────────────────
// Publique à dessein : un vérificateur n'a pas de compte chez nous, et
// c'est en téléchargeant la liste ENTIÈRE qu'il évite de nous dire quelle
// attestation il contrôle.
router.get('/statut/1', controller.listeStatut);

// La liste de la mairie n'est plus servie ici : elle est signée par la
// mairie, chez elle (mairie-service), et la passerelle y relaie cette
// adresse. L'état civil se révoque là où il se délivre.

// Le geste de révocation, lui, est administratif.
router.get   ('/credentials/:uin',          verifyToken(['ADMIN']), controller.listerAttestations);
router.post  ('/credentials/:uin/revoquer', verifyToken(['ADMIN']), controller.revoquerAttestation);
router.delete('/credentials/:uin/revoquer', verifyToken(['ADMIN']), controller.retablirAttestation);

// ── OpenID4VP — le guichet comme vérificateur (publique) ─────
// Un tiers ouvre une demande, affiche le code, et interroge l'état. Le
// portefeuille du citoyen y poste sa présentation APRÈS son accord : le
// consentement est recueilli sur son téléphone, pas ici.
router.post('/verification',              controller.ouvrirVerification);
// Se connecter en présentant son attestation : le guichet devient son
// propre vérificateur, et une présentation valide ouvre une session.
router.post('/connexion-portefeuille',    controller.connexionPortefeuille);
router.get ('/verification/:id/demande',  controller.demandeVerification);
router.post('/verification/:id/reponse',  controller.recevoirPresentation);
router.get ('/verification/:id',          controller.etatVerification);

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

// ── Gestion des comptes citoyens (ADMIN uniquement) ───────────
// Accès au portail seulement : l'identité reste celle du registre national.
router.get   ('/citoyens',               verifyToken(['ADMIN']), controller.listerCitoyens);
router.patch ('/citoyens/:uin/statut',   verifyToken(['ADMIN']), controller.toggleStatutCitoyen);

module.exports = router;
