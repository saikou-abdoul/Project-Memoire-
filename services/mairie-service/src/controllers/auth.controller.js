const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../config/database');
const { JWT_SECRET } = require('../config/secrets');
const { EMETTEUR } = require('../middlewares/auth');

// Une empreinte bcrypt valide, calculée une fois. Quand l'adresse n'existe
// pas, on compare quand même le mot de passe à elle : sans cela, la réponse
// arriverait plus vite pour une adresse inconnue que pour une adresse connue,
// et le temps de réponse suffirait à dresser la liste des agents.
const EMPREINTE_FACTICE = bcrypt.hashSync('compte-inexistant', 12);

const DUREE_SESSION = '8h';   // une journée de guichet, pas davantage

exports.connexion = async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const motDePasse = String(req.body?.password || '');
  if (!email || !motDePasse) {
    return res.status(400).json({ success: false, message: 'Adresse et mot de passe requis' });
  }

  try {
    const { rows } = await db.query(
      `SELECT a.id, a.nom, a.prenom, a.email, a.role, a.fonction, a.commune, a.actif, a.mot_de_passe,
              a.mairie_id, m.nom AS mairie
         FROM agent_mairie a JOIN mairie m ON m.id = a.mairie_id WHERE LOWER(a.email) = $1`, [email]);
    const agent = rows[0];
    const valide = await bcrypt.compare(motDePasse, agent?.mot_de_passe || EMPREINTE_FACTICE);

    // Même message pour une adresse inconnue, un mauvais mot de passe et un
    // compte désactivé : distinguer les trois renseignerait qui tente.
    if (!agent || !valide || !agent.actif) {
      return res.status(401).json({ success: false, message: 'Identifiants incorrects' });
    }

    await db.query('UPDATE agent_mairie SET derniere_connexion = NOW() WHERE id = $1', [agent.id]);

    const token = jwt.sign({ sub: agent.id, role: agent.role }, JWT_SECRET,
                           { expiresIn: DUREE_SESSION, issuer: EMETTEUR });
    delete agent.mot_de_passe;
    return res.json({ success: true, token, agent });
  } catch (err) {
    console.error('[mairie] connexion :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

exports.moi = (req, res) => res.json({ success: true, agent: req.agent });

// ── LA SIGNATURE MANUSCRITE DE L'OFFICIER ─────────────────────
// Jamais dans l'attestation signée — un agrément visuel, pas une donnée de
// sécurité. En libre-service : chacun dépose la sienne, personne d'autre.
const SIGNATURE_MAX = 400_000; // ~300 Ko d'image : assez pour un paraphe, pas pour autre chose.

exports.lireSignature = async (req, res) => {
  try {
    const { rows } = await db.query('SELECT signature_image FROM agent_mairie WHERE id = $1', [req.agent.id]);
    return res.json({ success: true, signature_image: rows[0]?.signature_image || null });
  } catch (err) {
    console.error('[mairie] lecture de signature :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

exports.definirSignature = async (req, res) => {
  const image = String(req.body?.image || '');
  if (!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(image)) {
    return res.status(422).json({ success: false, message: 'Image PNG requise (fond transparent de préférence)' });
  }
  if (image.length > SIGNATURE_MAX) {
    return res.status(422).json({ success: false, message: 'Image trop volumineuse (300 Ko au plus)' });
  }
  try {
    await db.query('UPDATE agent_mairie SET signature_image = $1 WHERE id = $2', [image, req.agent.id]);
    return res.json({ success: true });
  } catch (err) {
    console.error('[mairie] dépôt de signature :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

exports.supprimerSignature = async (req, res) => {
  try {
    await db.query('UPDATE agent_mairie SET signature_image = NULL WHERE id = $1', [req.agent.id]);
    return res.json({ success: true });
  } catch (err) {
    console.error('[mairie] suppression de signature :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};
