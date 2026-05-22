const express     = require('express');
const { body }    = require('express-validator');
const controller  = require('../controllers/demandes.controller');
const validate    = require('../middlewares/validate');
const verifyToken = require('../middlewares/auth');

const router = express.Router();

router.get('/health', controller.health);

// Catalogue public
router.get('/catalogue', controller.getCatalogue);
router.get('/catalogue/:code', controller.getServiceDetail);

// Citoyen
router.post('/',
  verifyToken(['CITOYEN']),
  body('type_service_id').isUUID().withMessage('type_service_id invalide'),
  validate,
  controller.soumettre
);
router.get('/mes-demandes', verifyToken(['CITOYEN']), controller.mesDemandes);
router.get('/:numero_suivi',  verifyToken(['CITOYEN']), controller.suivre);

// Agent / Admin
router.get('/', verifyToken(['AGENT', 'ADMIN']), controller.listerDemandes);
router.patch('/:id/traiter',
  verifyToken(['AGENT', 'ADMIN']),
  body('action').isIn(['VALIDER', 'REJETER']),
  validate,
  controller.traiter
);
router.get('/admin/stats', verifyToken(['ADMIN']), controller.statistiques);

module.exports = router;
