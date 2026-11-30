const express = require('express');
const rateLimit = require('express-rate-limit');
const db = require('../config/database');
const { exiger } = require('../middlewares/auth');
const agents = require('../controllers/agents.controller');
const auth = require('../controllers/auth.controller');
const dossiers = require('../controllers/dossiers.controller');
const instruction = require('../controllers/instruction.controller');
const signature = require('../controllers/signature.controller');
const tableau = require('../controllers/tableau.controller');
const { exigerGuichet } = require('../middlewares/partenaire');

const router = express.Router();

router.get('/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    return res.json({ success: true, service: 'transport-service', base: 'ok' });
  } catch {
    return res.status(503).json({ success: false, service: 'transport-service', base: 'injoignable' });
  }
});

const limiteConnexion = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Trop de tentatives, réessayez dans quelques minutes' },
});

router.post('/auth/login', limiteConnexion, auth.connexion);
router.get('/auth/moi', exiger(), auth.moi);

// Le tableau de bord — tout compte du centre SIGPC ; son contenu dépend de qui regarde.
router.get('/tableau-de-bord', exiger(), tableau.tableau);

// Les comptes du centre — l'administrateur seul.
router.get('/agents', exiger(['ADMIN_TRANSPORT']), agents.lister);
router.post('/agents', exiger(['ADMIN_TRANSPORT']), agents.creer);
router.patch('/agents/:id/actif', exiger(['ADMIN_TRANSPORT']), agents.basculerActif);

// La signature manuscrite : réservée au responsable — lui seul signe.
router.get('/moi/signature', exiger(['DIRECTEUR_DNTT']), auth.lireSignature);
router.put('/moi/signature', exiger(['DIRECTEUR_DNTT']), auth.definirSignature);
router.delete('/moi/signature', exiger(['DIRECTEUR_DNTT']), auth.supprimerSignature);

// Le guichet — requêtes signées, sans session.
router.post('/dossiers', exigerGuichet, dossiers.deposer);
router.get('/dossiers/ref/:reference', exigerGuichet, dossiers.etatParReference);

// L'instruction — le poste du centre SIGPC.
const INSTRUCTEURS = ['AGENT_SIGPC', 'DIRECTEUR_DNTT'];
router.get('/dossiers', exiger(INSTRUCTEURS), instruction.lister);
router.get('/dossiers/:id', exiger(INSTRUCTEURS), instruction.detail);
router.get('/dossiers/:id/pieces/:piece', exiger(INSTRUCTEURS), instruction.piece);
router.post('/dossiers/:id/instruire', exiger(INSTRUCTEURS), instruction.instruire);
router.post('/dossiers/:id/transmettre', exiger(INSTRUCTEURS), instruction.transmettre);
router.post('/dossiers/:id/rejeter', exiger(INSTRUCTEURS), instruction.rejeter);
router.post('/dossiers/:id/renvoyer', exiger(['DIRECTEUR_DNTT']), instruction.renvoyer);

// La signature et la révocation — le responsable seul.
const RESPONSABLE = exiger(['DIRECTEUR_DNTT']);
router.post('/dossiers/:id/signer', RESPONSABLE, signature.signer);
router.get('/actes', exiger(INSTRUCTEURS), signature.lister);
router.post('/actes/:id/revoquer', RESPONSABLE, signature.revoquer);
router.delete('/actes/:id/revoquer', RESPONSABLE, signature.retablir);

// Public : la liste de révocation, signée par le transport.
router.get('/statut/1', signature.liste);

module.exports = router;
