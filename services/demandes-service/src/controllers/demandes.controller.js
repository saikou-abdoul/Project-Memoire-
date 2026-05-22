const { v4: uuidv4 } = require('uuid');
const axios          = require('axios');
const db             = require('../config/database');

function generateNumeroSuivi() {
  const now    = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `GU-${now}-${random}`;
}

async function notifier(data) {
  try {
    const url = process.env.NOTIFICATION_SERVICE_URL || 'http://notification-service:3003';
    await axios.post(`${url}/api/notifications/send`, data, { timeout: 5000 });
  } catch (err) {
    console.error('[notifier] Erreur notification:', err.message);
  }
}

// ── CATALOGUE DES SERVICES ────────────────────────────────────
exports.getCatalogue = async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT id, code, libelle, description, ministere, delai_traitement,
              documents_requis, cout, validite, taux_reussite, vues
       FROM types_services WHERE actif = true ORDER BY libelle`
    );
    return res.json({ success: true, services: rows });
  } catch (err) {
    console.error('[getCatalogue]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── DÉTAIL D'UN SERVICE ───────────────────────────────────────
exports.getServiceDetail = async (req, res) => {
  const { code } = req.params;
  try {
    await db.query('UPDATE types_services SET vues = vues + 1 WHERE code = $1', [code]);
    const { rows } = await db.query(
      `SELECT id, code, libelle, description, description_longue, ministere,
              delai_traitement, documents_requis, prerequis, etapes, faq,
              services_lies, cout, validite, taux_reussite, vues, actif
       FROM types_services WHERE code = $1 AND actif = true`,
      [code]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Service introuvable' });
    return res.json({ success: true, service: rows[0] });
  } catch (err) {
    console.error('[getServiceDetail]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── SOUMETTRE UNE DEMANDE ─────────────────────────────────────
exports.soumettre = async (req, res) => {
  const citoyen_id = req.user.id;

  // Récupération des champs (FormData ou JSON)
  const type_service_id = req.body.type_service_id;
  let   metadata        = {};

  try {
    // Parsing des données du formulaire
    const rawMeta = req.body.metadata;
    if (rawMeta) {
      metadata = typeof rawMeta === 'string' ? JSON.parse(rawMeta) : rawMeta;
    }
  } catch {
    metadata = { ...req.body };
    delete metadata.type_service_id;
    delete metadata.metadata;
  }

  // Ajout des fichiers uploadés dans les métadonnées
  if (req.files && req.files.length > 0) {
    metadata.fichiers = req.files.map(f => ({
      nom_original: f.originalname,
      nom_stockage: f.filename,
      taille:       f.size,
      type_mime:    f.mimetype,
    }));
  }

  try {
    const { rows: svc } = await db.query(
      'SELECT id, libelle FROM types_services WHERE id = $1 AND actif = true',
      [type_service_id]
    );
    if (!svc.length) return res.status(404).json({ success: false, message: 'Service introuvable' });

    const numero_suivi = generateNumeroSuivi();
    const { rows } = await db.query(
      `INSERT INTO demandes (numero_suivi, citoyen_id, type_service_id, statut, metadata)
       VALUES ($1, $2, $3, 'EN_ATTENTE', $4)
       RETURNING *`,
      [numero_suivi, citoyen_id, type_service_id, JSON.stringify(metadata)]
    );
    const demande = rows[0];

    await notifier({
      demande_id: demande.id,
      citoyen_id,
      canal:   'EMAIL',
      type:    'SOUMISSION',
      numero:  numero_suivi,
      service: svc[0].libelle,
    });

    return res.status(201).json({ success: true, demande });
  } catch (err) {
    console.error('[soumettre]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur lors de la soumission' });
  }
};

// ── SUIVRE UNE DEMANDE ────────────────────────────────────────
exports.suivre = async (req, res) => {
  const { numero_suivi } = req.params;
  const citoyen_id       = req.user.id;

  try {
    const { rows } = await db.query(
      `SELECT d.id, d.numero_suivi, d.statut, d.motif_rejet,
              d.date_soumission, d.date_traitement,
              ts.libelle AS service, ts.ministere
       FROM demandes d
       JOIN types_services ts ON d.type_service_id = ts.id
       WHERE d.numero_suivi = $1 AND d.citoyen_id = $2`,
      [numero_suivi, citoyen_id]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Demande introuvable' });
    return res.json({ success: true, demande: rows[0] });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── MES DEMANDES ──────────────────────────────────────────────
exports.mesDemandes = async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT d.id, d.numero_suivi, d.statut, d.date_soumission, d.date_traitement,
              ts.libelle AS service
       FROM demandes d
       JOIN types_services ts ON d.type_service_id = ts.id
       WHERE d.citoyen_id = $1
       ORDER BY d.date_soumission DESC`,
      [req.user.id]
    );
    return res.json({ success: true, demandes: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── TRAITER UNE DEMANDE (agent) ───────────────────────────────
exports.traiter = async (req, res) => {
  const { id }                  = req.params;
  const { action, motif_rejet } = req.body;
  const { id: agent_id, role, ministere } = req.user;

  if (!['VALIDER', 'REJETER'].includes(action)) {
    return res.status(400).json({ success: false, message: 'Action invalide (VALIDER ou REJETER)' });
  }
  if (action === 'REJETER' && !motif_rejet?.trim()) {
    return res.status(400).json({ success: false, message: 'Motif de rejet requis' });
  }

  const statut = action === 'VALIDER' ? 'VALIDE' : 'REJETE';

  try {
    // Vérifier que l'agent a le droit de traiter cette demande (bon ministère)
    if (role === 'AGENT' && ministere) {
      const { rows: check } = await db.query(
        `SELECT d.id FROM demandes d
         JOIN types_services ts ON d.type_service_id = ts.id
         WHERE d.id = $1 AND ts.ministere = $2`,
        [id, ministere]
      );
      if (!check.length) {
        return res.status(403).json({ success: false, message: 'Cette demande ne relève pas de votre ministère' });
      }
    }

    const { rows } = await db.query(
      `UPDATE demandes
       SET statut = $1, agent_id = $2, motif_rejet = $3, date_traitement = NOW()
       WHERE id = $4
       RETURNING *, (SELECT libelle FROM types_services WHERE id = demandes.type_service_id) AS service`,
      [statut, agent_id, motif_rejet || null, id]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Demande introuvable' });

    const demande = rows[0];
    await notifier({
      demande_id: demande.id,
      citoyen_id: demande.citoyen_id,
      canal:      'SMS',
      type:       statut,
      numero:     demande.numero_suivi,
      service:    demande.service,
      motif:      motif_rejet,
    });

    return res.json({ success: true, demande });
  } catch (err) {
    console.error('[traiter]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur lors du traitement' });
  }
};

// ── LISTE DES DEMANDES (agent/admin) ─────────────────────────
exports.listerDemandes = async (req, res) => {
  const { statut, page = 1, limit = 20 } = req.query;
  const { role, ministere } = req.user;
  const offset = (page - 1) * limit;

  try {
    // ADMIN voit tout — AGENT voit seulement son ministère
    const conditions = [];
    const params     = [];

    if (role === 'AGENT' && ministere) {
      params.push(ministere);
      conditions.push(`ts.ministere = $${params.length}`);
    }
    if (statut) {
      params.push(statut);
      conditions.push(`d.statut = $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    // Paramètres LIMIT et OFFSET en dernier
    params.push(limit, offset);
    const limitIdx  = params.length - 1;
    const offsetIdx = params.length;

    const { rows } = await db.query(
      `SELECT d.id, d.numero_suivi, d.statut, d.date_soumission, d.date_traitement,
              ts.libelle AS service, ts.ministere,
              c.nom, c.prenom, c.telephone
       FROM demandes d
       JOIN types_services ts ON d.type_service_id = ts.id
       JOIN citoyens c ON d.citoyen_id = c.id
       ${where}
       ORDER BY d.date_soumission DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      params
    );

    // Compte total avec les mêmes filtres (sans LIMIT/OFFSET)
    const countParams = params.slice(0, -2);
    const { rows: count } = await db.query(
      `SELECT COUNT(*) FROM demandes d
       JOIN types_services ts ON d.type_service_id = ts.id
       ${where}`,
      countParams
    );

    return res.json({
      success:  true,
      demandes: rows,
      total:    parseInt(count[0].count),
      page:     parseInt(page),
      limit:    parseInt(limit),
      ministere: role === 'AGENT' ? ministere : null,
    });
  } catch (err) {
    console.error('[listerDemandes]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── STATISTIQUES (admin) ──────────────────────────────────────
exports.statistiques = async (req, res) => {
  try {
    const { rows } = await db.query(`
      SELECT
        COUNT(*) FILTER (WHERE statut = 'EN_ATTENTE') AS en_attente,
        COUNT(*) FILTER (WHERE statut = 'EN_COURS')   AS en_cours,
        COUNT(*) FILTER (WHERE statut = 'VALIDE')     AS valide,
        COUNT(*) FILTER (WHERE statut = 'REJETE')     AS rejete,
        COUNT(*)                                        AS total
      FROM demandes
    `);
    return res.json({ success: true, stats: rows[0] });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

exports.health = (req, res) => res.json({ success: true, service: 'demandes-service', status: 'ok' });
