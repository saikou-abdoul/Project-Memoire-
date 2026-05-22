const jwt          = require('jsonwebtoken');
const bcrypt       = require('bcrypt');
const db           = require('../config/database');
const redis        = require('../config/redis');
const mosipService = require('../services/mosip.service');

// ── ÉTAPE 1 : Demande d'OTP ──────────────────────────────────
exports.requestOtp = async (req, res) => {
  const { uin } = req.body;

  try {
    const result = await mosipService.requestOtp(uin);

    await redis.setEx(`otp_tx:${uin}`, 300, result.transactionId);

    return res.json({
      success:      true,
      message:      'OTP envoyé',
      maskedMobile: result.maskedMobile,
      maskedEmail:  result.maskedEmail,
    });
  } catch (err) {
    console.error('[requestOtp]', err.message);
    return res.status(502).json({ success: false, message: 'Service MOSIP indisponible' });
  }
};

// ── ÉTAPE 2 : Validation OTP ─────────────────────────────────
exports.validateOtp = async (req, res) => {
  const { uin, otp } = req.body;

  try {
    const transactionId = await redis.get(`otp_tx:${uin}`);
    if (!transactionId) {
      return res.status(400).json({ success: false, message: 'Session OTP expirée, recommencez' });
    }

    const identity = await mosipService.validateOtpAndGetKyc(uin, otp, transactionId);

    const { rows } = await db.query(
      `INSERT INTO citoyens (uin, nom, prenom, telephone, email, verified)
       VALUES ($1, $2, $3, $4, $5, true)
       ON CONFLICT (uin) DO UPDATE
         SET nom = $2, prenom = $3, telephone = $4, email = $5, verified = true, updated_at = NOW()
       RETURNING id, uin, nom, prenom, telephone, email`,
      [uin, identity.name, identity.firstName, identity.phone, identity.email]
    );

    await redis.del(`otp_tx:${uin}`);

    const citoyen = rows[0];
    const token   = jwt.sign(
      { id: citoyen.id, uin: citoyen.uin, role: 'CITOYEN' },
      process.env.JWT_SECRET,
      { expiresIn: '2h' }
    );

    return res.json({ success: true, token, citoyen });
  } catch (err) {
    console.error('[validateOtp]', err.message);
    if (err.message.includes('OTP incorrect') || err.message.includes('vérification échouée')) {
      return res.status(401).json({ success: false, message: err.message });
    }
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── LOGIN AGENT / ADMIN ───────────────────────────────────────
exports.loginAgent = async (req, res) => {
  const { email, password } = req.body;

  try {
    const { rows } = await db.query(
      'SELECT id, email, password, nom, prenom, role, ministere FROM utilisateurs WHERE email = $1 AND actif = true',
      [email]
    );

    if (!rows.length) {
      return res.status(401).json({ success: false, message: 'Identifiants incorrects' });
    }

    const user  = rows[0];
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Identifiants incorrects' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, ministere: user.ministere },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    return res.json({
      success: true,
      token,
      user: { id: user.id, email: user.email, nom: user.nom, prenom: user.prenom, role: user.role, ministere: user.ministere },
    });
  } catch (err) {
    console.error('[loginAgent]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── PROFIL CITOYEN ────────────────────────────────────────────
exports.getProfile = async (req, res) => {
  try {
    const { rows } = await db.query(
      'SELECT id, uin, nom, prenom, telephone, email, verified, created_at FROM citoyens WHERE id = $1',
      [req.user.id]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Profil introuvable' });
    return res.json({ success: true, citoyen: rows[0] });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── CRÉER UN COMPTE AGENT (admin) ────────────────────────────
exports.creerAgent = async (req, res) => {
  const { email, nom, prenom, ministere, password } = req.body;

  if (!email || !nom || !prenom || !ministere || !password) {
    return res.status(400).json({ success: false, message: 'Tous les champs sont requis' });
  }
  if (password.length < 8) {
    return res.status(400).json({ success: false, message: 'Mot de passe minimum 8 caractères' });
  }

  try {
    const { rows: existing } = await db.query(
      'SELECT id FROM utilisateurs WHERE email = $1', [email]
    );
    if (existing.length) {
      return res.status(409).json({ success: false, message: 'Cet email est déjà utilisé' });
    }

    const hash = await bcrypt.hash(password, 12);
    const { rows } = await db.query(
      `INSERT INTO utilisateurs (email, password, nom, prenom, role, ministere, actif)
       VALUES ($1, $2, $3, $4, 'AGENT', $5, true)
       RETURNING id, email, nom, prenom, role, ministere, actif, created_at`,
      [email.toLowerCase().trim(), hash, nom.trim(), prenom.trim(), ministere]
    );

    return res.status(201).json({ success: true, agent: rows[0] });
  } catch (err) {
    console.error('[creerAgent]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── LISTE DES AGENTS (admin) ──────────────────────────────────
exports.listerAgents = async (req, res) => {
  const { ministere, actif } = req.query;
  const conditions = [`role = 'AGENT'`];
  const params     = [];

  if (ministere) {
    params.push(ministere);
    conditions.push(`ministere = $${params.length}`);
  }
  if (actif !== undefined) {
    params.push(actif === 'true');
    conditions.push(`actif = $${params.length}`);
  }

  const where = conditions.join(' AND ');

  try {
    const { rows } = await db.query(
      `SELECT id, email, nom, prenom, ministere, actif, created_at
       FROM utilisateurs
       WHERE ${where}
       ORDER BY ministere, nom`,
      params
    );
    return res.json({ success: true, agents: rows });
  } catch (err) {
    console.error('[listerAgents]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── ACTIVER / DÉSACTIVER UN AGENT (admin) ────────────────────
exports.toggleStatut = async (req, res) => {
  const { id } = req.params;

  try {
    const { rows } = await db.query(
      `UPDATE utilisateurs
       SET actif = NOT actif
       WHERE id = $1 AND role = 'AGENT'
       RETURNING id, email, nom, prenom, ministere, actif`,
      [id]
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Agent introuvable' });
    }
    const agent = rows[0];
    return res.json({
      success: true,
      agent,
      message: agent.actif ? 'Compte activé' : 'Compte désactivé',
    });
  } catch (err) {
    console.error('[toggleStatut]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── RÉINITIALISER MOT DE PASSE (admin) ───────────────────────
exports.resetPassword = async (req, res) => {
  const { id } = req.params;

  // Génère un mot de passe temporaire sécurisé
  const tempPassword = Math.random().toString(36).slice(2, 6).toUpperCase()
    + Math.random().toString(36).slice(2, 6)
    + Math.floor(Math.random() * 90 + 10);

  try {
    const hash = await bcrypt.hash(tempPassword, 12);
    const { rows } = await db.query(
      `UPDATE utilisateurs
       SET password = $1
       WHERE id = $2 AND role = 'AGENT'
       RETURNING id, email, nom, prenom`,
      [hash, id]
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Agent introuvable' });
    }
    return res.json({
      success:       true,
      agent:         rows[0],
      tempPassword,  // à communiquer à l'agent (en prod : envoyer par email)
      message:       'Mot de passe réinitialisé',
    });
  } catch (err) {
    console.error('[resetPassword]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── HEALTH CHECK ──────────────────────────────────────────────
exports.health = (req, res) => res.json({ success: true, service: 'auth-service', status: 'ok' });
