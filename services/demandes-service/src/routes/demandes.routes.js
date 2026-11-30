const express      = require('express');
const { body }     = require('express-validator');
const controller   = require('../controllers/demandes.controller');
const validate     = require('../middlewares/validate');
const verifyToken  = require('../middlewares/auth');
const checkConsent = require('../middlewares/consent');
const upload       = require('../config/upload');

const router = express.Router();

router.get('/health', controller.health);

// Les autorités partenaires inscrites au registre (mairie, centre SIGPC, ou
// toute autre) — sans session : chacune signe ses messages de sa propre clé,
// et le guichet vérifie. ':partenaire' est son nom court : /partenaires/
// mairie/evenements, /partenaires/transport/evenements… comme avant.
const partenaires = require('../controllers/partenaires.controller');
router.post('/partenaires/:partenaire/evenements', partenaires.recevoirEvenement);
router.get('/partenaires/:partenaire/pieces/:reference/:fichier', partenaires.piece);

// ── Routes PUBLIQUES (sans authentification) ─────────────────
// Vérification d'un document via QR Code scanné
router.get('/verifier/:numero_suivi', controller.verifierDocument);

// Assistant RAG — répond aux questions à partir du catalogue officiel
router.post('/assistant', controller.assistant);

// Catalogue public
router.get('/catalogue', controller.getCatalogue);
router.get('/catalogue/:code', controller.getServiceDetail);

// Citoyen — paiement simulé, avant le dépôt d'un service payant.
const paiement = require('../controllers/paiement.controller');
router.post('/paiement/simuler', verifyToken(['CITOYEN']), paiement.simuler);

// Citoyen — soumission avec fichiers (multipart/form-data)
// IMPORTANT : multer doit tourner AVANT checkConsent pour que req.body
// soit parsé (FormData) et que type_service_id soit lisible.
router.post('/',
  verifyToken(['CITOYEN']),
  upload.array('fichiers', 10),
  checkConsent,
  controller.soumettre
);

// Notifications adaptées au rôle (tous les utilisateurs connectés)
// Doit être déclaré AVANT '/:numero_suivi' pour ne pas être capté comme param.
router.get('/notifications', verifyToken(['CITOYEN', 'AGENT', 'ADMIN']), controller.notifications);

// Citoyen — télécharger son document final validé
router.get('/:id/document', verifyToken(['CITOYEN']), controller.telechargerDocument);
router.get('/mes-demandes', verifyToken(['CITOYEN']), controller.mesDemandes);
router.get('/:numero_suivi',  verifyToken(['CITOYEN']), controller.suivre);

// Agent / Admin
router.get('/',                verifyToken(['AGENT', 'ADMIN']), controller.listerDemandes);
router.get('/stats/details',   verifyToken(['AGENT', 'ADMIN']), controller.statistiquesDetaillees);
router.get('/admin/stats',     verifyToken(['ADMIN']),          controller.statistiques);

// Administration : le catalogue des services et les autorités partenaires
const admin = require('../controllers/admin.controller');
router.get('/admin/services',             verifyToken(['ADMIN']), admin.listerServices);
router.get('/admin/services/:code',        verifyToken(['ADMIN']), admin.detailService);
router.patch('/admin/services/:code',      verifyToken(['ADMIN']), admin.modifierService);
router.patch('/admin/services/:code/actif', verifyToken(['ADMIN']), admin.basculerService);
router.get('/admin/partenaires',          verifyToken(['ADMIN']), admin.partenaires);
router.post('/admin/partenaires',              verifyToken(['ADMIN']), admin.creerPartenaire);
router.patch('/admin/partenaires/:code',       verifyToken(['ADMIN']), admin.modifierPartenaire);
router.patch('/admin/partenaires/:code/actif', verifyToken(['ADMIN']), admin.basculerPartenaire);
router.post('/admin/partenaires/:code/cles',   verifyToken(['ADMIN']), admin.renouvelerCles);
router.delete('/admin/partenaires/:code',      verifyToken(['ADMIN']), admin.supprimerPartenaire);
router.get('/:id/detail',      verifyToken(['AGENT', 'ADMIN']), controller.getDetail);
router.get('/fichiers/:filename', verifyToken(['AGENT', 'ADMIN']), controller.serveFichier);
// Citoyen — l'acte tel qu'il s'imprime, avec son code de vérification
router.get('/:id/acte', verifyToken(['CITOYEN']), controller.acte);

// Agent — filiation d'un acte de naissance. Saisie ici, enregistrée AU
// REGISTRE : l'état civil ne relève pas du guichet.
router.get('/:id/filiation', verifyToken(['AGENT', 'ADMIN']), controller.lireFiliationDemande);
router.put('/:id/filiation', verifyToken(['AGENT', 'ADMIN']), controller.filiationDemande);

// Agent — traiter avec document final optionnel (multipart si doc uploadé)
router.patch('/:id/traiter',
  verifyToken(['AGENT', 'ADMIN']),
  upload.single('document_final'),  // fichier optionnel
  controller.traiter
);

module.exports = router;
