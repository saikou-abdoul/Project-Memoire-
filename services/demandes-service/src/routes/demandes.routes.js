const express      = require('express');
const { body }     = require('express-validator');
const controller   = require('../controllers/demandes.controller');
const validate     = require('../middlewares/validate');
const verifyToken  = require('../middlewares/auth');
const checkConsent = require('../middlewares/consent');
const upload       = require('../config/upload');

const router = express.Router();

router.get('/health', controller.health);

// ── Routes PUBLIQUES (sans authentification) ─────────────────
// Vérification d'un document via QR Code scanné
router.get('/verifier/:numero_suivi', controller.verifierDocument);

// Assistant RAG — répond aux questions à partir du catalogue officiel
router.post('/assistant', controller.assistant);

// Catalogue public
router.get('/catalogue', controller.getCatalogue);
router.get('/catalogue/:code', controller.getServiceDetail);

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
router.get('/:id/detail',      verifyToken(['AGENT', 'ADMIN']), controller.getDetail);
router.get('/fichiers/:filename', verifyToken(['AGENT', 'ADMIN']), controller.serveFichier);
// Agent — traiter avec document final optionnel (multipart si doc uploadé)
router.patch('/:id/traiter',
  verifyToken(['AGENT', 'ADMIN']),
  upload.single('document_final'),  // fichier optionnel
  controller.traiter
);

module.exports = router;
