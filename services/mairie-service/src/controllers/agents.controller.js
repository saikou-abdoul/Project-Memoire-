const bcrypt = require('bcrypt');
const db = require('../config/database');

const ROLES = ['AGENT_ETAT_CIVIL', 'OFFICIER_ETAT_CIVIL', 'ADMIN_MAIRIE'];
const COLONNES = 'id, nom, prenom, email, role, fonction, commune, actif, cree_le, derniere_connexion';

exports.lister = async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT ${COLONNES} FROM agent_mairie ORDER BY role, nom`);
    return res.json({ success: true, agents: rows });
  } catch (err) {
    console.error('[mairie] liste des agents :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

exports.creer = async (req, res) => {
  const nom = String(req.body?.nom || '').trim();
  const prenom = String(req.body?.prenom || '').trim() || null;
  const email = String(req.body?.email || '').trim().toLowerCase();
  const role = String(req.body?.role || '');
  const motDePasse = String(req.body?.password || '');
  // La fonction s'imprime sur les actes que l'officier signe : « Maire »,
  // « Maire adjointe ». Elle n'a de sens que pour un officier.
  const fonction = role === 'OFFICIER_ETAT_CIVIL' ? (String(req.body?.fonction || '').trim() || null) : null;

  const erreurs = [];
  if (!nom) erreurs.push('nom requis');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) erreurs.push('adresse invalide');
  if (!ROLES.includes(role)) erreurs.push(`rôle parmi ${ROLES.join(', ')}`);
  // Douze caractères : ce compte peut signer des actes d'état civil.
  if (motDePasse.length < 12) erreurs.push('mot de passe de 12 caractères au moins');
  if (fonction && fonction.length > 100) erreurs.push('fonction : 100 caractères au plus');
  if (erreurs.length) return res.status(400).json({ success: false, message: erreurs.join(' ; ') });

  try {
    const empreinte = await bcrypt.hash(motDePasse, 12);
    const { rows } = await db.query(
      `INSERT INTO agent_mairie (nom, prenom, email, mot_de_passe, role, commune, fonction, mairie_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING ${COLONNES}`,
      [nom, prenom, email, empreinte, role, req.agent.commune, fonction, req.agent.mairie_id]);
    return res.status(201).json({ success: true, agent: rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ success: false, message: 'Cette adresse est déjà utilisée' });
    }
    console.error('[mairie] création d\'agent :', err.message);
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
      `UPDATE agent_mairie SET actif = NOT actif WHERE id = $1 RETURNING ${COLONNES}`,
      [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Agent introuvable' });
    return res.json({ success: true, agent: rows[0] });
  } catch (err) {
    if (err.code === '22P02') return res.status(404).json({ success: false, message: 'Agent introuvable' });
    console.error('[mairie] bascule d\'agent :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};
