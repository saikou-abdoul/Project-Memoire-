// ══════════════════════════════════════════════════════════════
// LES COMPTES DU CENTRE SIGPC — réservés à l'administrateur
//
// Même règles qu'à la mairie (mairie-service, agents.controller.js) :
// création, liste, désactivation. Pas de suppression : le journal des
// dossiers garde la trace de qui a instruit et signé.
// ══════════════════════════════════════════════════════════════
const bcrypt = require('bcrypt');
const db = require('../config/database');

const ROLES = ['AGENT_SIGPC', 'DIRECTEUR_DNTT', 'ADMIN_TRANSPORT'];
const COLONNES = 'id, nom, prenom, email, role, centre, actif, cree_le, derniere_connexion';

exports.lister = async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT ${COLONNES} FROM agent_transport ORDER BY role, nom`);
    return res.json({ success: true, agents: rows });
  } catch (err) {
    console.error('[transport] liste des agents :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

exports.creer = async (req, res) => {
  const nom = String(req.body?.nom || '').trim();
  const prenom = String(req.body?.prenom || '').trim() || null;
  const email = String(req.body?.email || '').trim().toLowerCase();
  const role = String(req.body?.role || '');
  const motDePasse = String(req.body?.password || '');

  const erreurs = [];
  if (!nom) erreurs.push('nom requis');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) erreurs.push('adresse invalide');
  if (!ROLES.includes(role)) erreurs.push(`rôle parmi ${ROLES.join(', ')}`);
  // Douze caractères : le directeur signe des permis de conduire.
  if (motDePasse.length < 12) erreurs.push('mot de passe de 12 caractères au moins');
  if (erreurs.length) return res.status(400).json({ success: false, message: erreurs.join(' ; ') });

  try {
    const empreinte = await bcrypt.hash(motDePasse, 12);
    const { rows } = await db.query(
      `INSERT INTO agent_transport (nom, prenom, email, mot_de_passe, role, centre)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${COLONNES}`,
      [nom, prenom, email, empreinte, role, req.agent.centre]);
    return res.status(201).json({ success: true, agent: rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ success: false, message: 'Cette adresse est déjà utilisée' });
    }
    console.error('[transport] création d\'agent :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

exports.basculerActif = async (req, res) => {
  // Un administrateur qui se désactive lui-même ferme la porte derrière lui,
  // et plus personne ne peut rouvrir les comptes.
  if (req.params.id === req.agent.id) {
    return res.status(400).json({ success: false,
      message: 'Un administrateur ne peut pas désactiver son propre compte' });
  }
  try {
    const { rows } = await db.query(
      `UPDATE agent_transport SET actif = NOT actif WHERE id = $1 RETURNING ${COLONNES}`,
      [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Agent introuvable' });
    return res.json({ success: true, agent: rows[0] });
  } catch (err) {
    if (err.code === '22P02') return res.status(404).json({ success: false, message: 'Agent introuvable' });
    console.error('[transport] bascule d\'agent :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};
