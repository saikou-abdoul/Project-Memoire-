const express     = require('express');
const { body }    = require('express-validator');
const controller  = require('../controllers/demandes.controller');
const validate    = require('../middlewares/validate');
const verifyToken = require('../middlewares/auth');
const upload      = require('../config/upload');

const router = express.Router();

router.get('/health', controller.health);

// Catalogue public
router.get('/catalogue', controller.getCatalogue);
router.get('/catalogue/:code', controller.getServiceDetail);

// Citoyen — soumission avec fichiers (multipart/form-data)
router.post('/',
  verifyToken(['CITOYEN']),
  upload.array('fichiers', 10), // max 10 fichiers
  controller.soumettre
);
router.get('/mes-demandes', verifyToken(['CITOYEN']), controller.mesDemandes);
router.get('/:numero_suivi',  verifyToken(['CITOYEN']), controller.suivre);

// Agent / Admin
router.get('/',                verifyToken(['AGENT', 'ADMIN']), controller.listerDemandes);
router.get('/stats/details',   verifyToken(['AGENT', 'ADMIN']), controller.statistiquesDetaillees);
router.get('/admin/stats',     verifyToken(['ADMIN']),          controller.statistiques);
router.get('/:id/detail',      verifyToken(['AGENT', 'ADMIN']), controller.getDetail);
router.get('/fichiers/:filename', verifyToken(['AGENT', 'ADMIN']), controller.serveFichier);
router.patch('/:id/traiter',
  verifyToken(['AGENT', 'ADMIN']),
  body('action').isIn(['VALIDER', 'REJETER']),
  validate,
  controller.traiter
);

module.exports = router;
