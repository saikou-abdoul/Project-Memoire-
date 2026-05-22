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

// ── HEALTH CHECK ──────────────────────────────────────────────
exports.health = (req, res) => res.json({ success: true, service: 'auth-service', status: 'ok' });
