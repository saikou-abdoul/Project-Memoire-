const express = require('express');
const rateLimit = require('express-rate-limit');
const db = require('../config/database');
const { exiger } = require('../middlewares/auth');
const auth = require('../controllers/auth.controller');
const agents = require('../controllers/agents.controller');
const dossiers = require('../controllers/dossiers.controller');
const instruction = require('../controllers/instruction.controller');
const signature = require('../controllers/signature.controller');
const evenementsCtrl = require('../controllers/evenements.controller');
const tableau = require('../controllers/tableau.controller');
const { exigerGuichet } = require('../middlewares/partenaire');

const router = express.Router();

router.get('/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    return res.json({ success: true, service: 'mairie-service', base: 'ok' });
  } catch {
    return res.status(503).json({ success: false, service: 'mairie-service', base: 'injoignable' });
  }
});

// Dix ÉCHECS par quart d'heure et par adresse IP : assez pour se tromper de
// mot de passe, trop peu pour en essayer une liste. Les connexions réussies
// ne comptent pas — sans quoi les agents d'une même mairie, derrière la même
// adresse, s'interdiraient mutuellement l'accès dès le matin.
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

// La signature manuscrite : en libre-service, et réservée à l'officier —
// lui seul signe, lui seul dépose la sienne.
router.get('/moi/signature', exiger(['OFFICIER_ETAT_CIVIL']), auth.lireSignature);
router.put('/moi/signature', exiger(['OFFICIER_ETAT_CIVIL']), auth.definirSignature);
router.delete('/moi/signature', exiger(['OFFICIER_ETAT_CIVIL']), auth.supprimerSignature);

// Le tableau de bord — tout compte de la mairie ; son contenu dépend de qui regarde.
router.get('/tableau-de-bord', exiger(), tableau.tableau);

// Les comptes — l'administrateur seul.
router.get('/agents', exiger(['ADMIN_MAIRIE']), agents.lister);
router.post('/agents', exiger(['ADMIN_MAIRIE']), agents.creer);
router.patch('/agents/:id/actif', exiger(['ADMIN_MAIRIE']), agents.basculerActif);

// Les événements que le guichet a refusés ou jamais acquittés — l'administrateur.
router.get('/evenements/abandonnes', exiger(['ADMIN_MAIRIE']), evenementsCtrl.abandonnes);
router.post('/evenements/:id/relancer', exiger(['ADMIN_MAIRIE']), evenementsCtrl.relancer);

// Le guichet — requêtes signées, sans session : c'est une autre autorité.
router.post('/dossiers', exigerGuichet, dossiers.deposer);
router.get('/dossiers/ref/:reference', exigerGuichet, dossiers.etatParReference);

// L'instruction — le poste de la mairie. L'officier peut instruire, dans
// une petite mairie il le faut ; il ne pourra simplement pas signer ce
// qu'il a instruit (lot 4, et contrainte de la base).
const INSTRUCTEURS = ['AGENT_ETAT_CIVIL', 'OFFICIER_ETAT_CIVIL'];
router.get('/dossiers', exiger(INSTRUCTEURS), instruction.lister);
router.get('/dossiers/:id', exiger(INSTRUCTEURS), instruction.detail);
router.get('/dossiers/:id/pieces/:piece', exiger(INSTRUCTEURS), instruction.piece);
router.post('/dossiers/:id/instruire', exiger(INSTRUCTEURS), instruction.instruire);
router.post('/dossiers/:id/transmettre', exiger(INSTRUCTEURS), instruction.transmettre);
router.post('/dossiers/:id/rejeter', exiger(INSTRUCTEURS), instruction.rejeter);
router.post('/dossiers/:id/renvoyer', exiger(['OFFICIER_ETAT_CIVIL']), instruction.renvoyer);

// La signature et la révocation — l'officier seul.
const OFFICIER = exiger(['OFFICIER_ETAT_CIVIL']);
router.post('/dossiers/:id/signer', OFFICIER, signature.signer);
router.get('/actes', exiger(INSTRUCTEURS), signature.lister);
router.post('/actes/:id/revoquer', OFFICIER, signature.revoquer);
router.delete('/actes/:id/revoquer', OFFICIER, signature.retablir);
router.post('/actes-repris/:index/revoquer', OFFICIER, signature.revoquerRepris);
router.delete('/actes-repris/:index/revoquer', OFFICIER, signature.retablirRepris);

// Public : la liste de révocation, signée par la mairie. La passerelle la
// relaie aux adresses que portent les actes (/mairie/statut/1, et
// /api/auth/mairie/statut/1 pour ceux signés avant le lot 4).
router.get('/statut/1', signature.liste);

module.exports = router;
