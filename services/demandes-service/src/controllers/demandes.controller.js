const { v4: uuidv4 }              = require('uuid');
const axios                        = require('axios');
const db                           = require('../config/database');
const { genererDocumentOfficiel }  = require('../services/pdf.service');
const ragService                   = require('../services/rag.service');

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

    // Historique de soumission
    await db.query(
      `INSERT INTO historique_demandes (demande_id, action, commentaire)
       VALUES ($1, 'SOUMISSION', 'Demande soumise par le citoyen')`,
      [demande.id]
    );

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
      `SELECT d.id, d.numero_suivi, d.statut, d.motif_rejet,
              d.date_soumission, d.date_traitement,
              d.document_final,
              ts.libelle AS service,
              ts.code    AS service_code,
              ts.mode_retrait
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

// ── TÉLÉCHARGER SON DOCUMENT FINAL (citoyen) ─────────────────
exports.telechargerDocument = async (req, res) => {
  const path = require('path');
  const fs   = require('fs');
  const { id } = req.params;
  const citoyen_id = req.user.id;

  try {
    const { rows } = await db.query(
      `SELECT d.document_final, ts.libelle AS service
       FROM demandes d
       JOIN types_services ts ON d.type_service_id = ts.id
       WHERE d.id = $1 AND d.citoyen_id = $2 AND d.statut = 'VALIDE'`,
      [id, citoyen_id]
    );

    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Document introuvable ou demande non validée' });
    }

    const doc = rows[0].document_final;
    if (!doc?.nom_stockage) {
      return res.status(404).json({ success: false, message: 'Document numérique non disponible — retrait en guichet requis' });
    }

    const safeName = path.basename(doc.nom_stockage);
    const filePath = path.join(__dirname, '../../uploads', safeName);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'Fichier introuvable sur le serveur' });
    }

    res.setHeader('Content-Disposition', `attachment; filename="${doc.nom_original}"`);
    return res.download(filePath);
  } catch (err) {
    console.error('[telechargerDocument]', err.message);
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

    // ── Récupérer les infos complètes de la demande ───────────
    const { rows: demandeRows } = await db.query(
      `SELECT d.*, c.nom, c.prenom, c.uin, c.telephone, c.email,
              ts.libelle AS service_libelle, ts.ministere, ts.mode_retrait, ts.validite,
              u.nom AS agent_nom_db, u.prenom AS agent_prenom_db
       FROM demandes d
       JOIN citoyens c       ON d.citoyen_id = c.id
       JOIN types_services ts ON d.type_service_id = ts.id
       LEFT JOIN utilisateurs u ON u.id = $2
       WHERE d.id = $1`,
      [id, agent_id]
    );
    if (!demandeRows.length) return res.status(404).json({ success: false, message: 'Demande introuvable' });
    const info = demandeRows[0];

    // ── Document final : fichier uploadé OU PDF généré ────────
    let documentFinal = null;

    if (statut === 'VALIDE') {
      if (req.file) {
        // L'agent a uploadé un document manuel
        documentFinal = {
          nom_original: req.file.originalname,
          nom_stockage: req.file.filename,
          taille:       req.file.size,
          type_mime:    req.file.mimetype,
          genere:       false,
          uploadé_le:   new Date().toISOString(),
        };
      } else {
        // Génération automatique du PDF officiel avec QR Code
        try {
          const pdf = await genererDocumentOfficiel({
            numero_suivi:    info.numero_suivi,
            service_libelle: info.service_libelle,
            ministere:       info.ministere,
            nom:             info.nom,
            prenom:          info.prenom,
            uin:             info.uin,
            telephone:       info.telephone,
            email:           info.email,
            agent_nom:       info.agent_nom_db   || 'Agent',
            agent_prenom:    info.agent_prenom_db || '',
            date_validation: new Date().toISOString(),
            metadata:        info.metadata || {},
            validite:        info.validite,
          });

          documentFinal = {
            nom_original: `${info.service_libelle.replace(/\s+/g,'-')}_${info.numero_suivi}.pdf`,
            nom_stockage: pdf.filename,
            taille:       pdf.size,
            type_mime:    'application/pdf',
            genere:       true,
            uploadé_le:   new Date().toISOString(),
          };
          console.log(`[PDF] Généré : ${pdf.filename} (${(pdf.size/1024).toFixed(1)} Ko)`);
        } catch (pdfErr) {
          console.error('[PDF] Erreur génération :', pdfErr.message);
          // On continue sans PDF plutôt que de bloquer la validation
        }
      }
    }

    const { rows } = await db.query(
      `UPDATE demandes
       SET statut = $1, agent_id = $2, motif_rejet = $3,
           date_traitement = NOW(), document_final = $5
       WHERE id = $4
       RETURNING *,
         (SELECT libelle FROM types_services WHERE id = demandes.type_service_id) AS service,
         (SELECT mode_retrait FROM types_services WHERE id = demandes.type_service_id) AS mode_retrait`,
      [statut, agent_id, motif_rejet || null, id, documentFinal ? JSON.stringify(documentFinal) : null]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Demande introuvable' });

    const demande = rows[0];

    // Enregistrement dans l'historique
    await db.query(
      `INSERT INTO historique_demandes (demande_id, agent_id, action, commentaire)
       VALUES ($1, $2, $3, $4)`,
      [demande.id, agent_id, statut, motif_rejet || null]
    );

    await notifier({
      demande_id:     demande.id,
      citoyen_id:     demande.citoyen_id,
      canal:          'SMS',
      type:           statut,
      numero:         demande.numero_suivi,
      service:        demande.service,
      motif:          motif_rejet,
      mode_retrait:   demande.mode_retrait,
      document_dispo: !!documentFinal,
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

// ── DÉTAIL D'UNE DEMANDE (agent) ──────────────────────────────
exports.getDetail = async (req, res) => {
  const { id } = req.params;
  const { role, ministere } = req.user;

  try {
    const { rows } = await db.query(
      `SELECT d.*,
              ts.libelle AS service_libelle, ts.ministere, ts.code AS service_code,
              c.nom, c.prenom, c.telephone, c.email, c.uin,
              u.nom AS agent_nom, u.prenom AS agent_prenom, u.email AS agent_email
       FROM demandes d
       JOIN types_services ts ON d.type_service_id = ts.id
       JOIN citoyens c        ON d.citoyen_id = c.id
       LEFT JOIN utilisateurs u ON d.agent_id = u.id
       WHERE d.id = $1`,
      [id]
    );

    if (!rows.length) return res.status(404).json({ success: false, message: 'Demande introuvable' });

    const demande = rows[0];

    // Vérification de juridiction pour les agents
    if (role === 'AGENT' && ministere && demande.ministere !== ministere) {
      return res.status(403).json({ success: false, message: 'Demande hors de votre juridiction' });
    }

    // Historique des actions sur la demande
    const { rows: historique } = await db.query(
      `SELECT h.action, h.commentaire, h.created_at,
              u.nom AS agent_nom, u.prenom AS agent_prenom
       FROM historique_demandes h
       LEFT JOIN utilisateurs u ON h.agent_id = u.id
       WHERE h.demande_id = $1
       ORDER BY h.created_at ASC`,
      [id]
    );

    // Journaliser l'accès de l'agent aux données personnelles du citoyen
    if (req.user.role === 'AGENT' || req.user.role === 'ADMIN') {
      const agentLabel = `${req.user.prenom || ''} ${req.user.email || 'Agent'}`.trim();
      db.query(
        `INSERT INTO historique_acces
           (citoyen_id, service_code, service_nom, donnees_accedees, contexte)
         VALUES ($1, $2, $3, $4::jsonb, $5)`,
        [
          demande.citoyen_id,
          demande.ministere ? demande.ministere.toUpperCase().replace(/[^A-Z]/g,'_').replace(/_+/g,'_') : 'AGENT',
          demande.ministere || 'Service administratif',
          JSON.stringify(['nom','prenom','uin','telephone','email']),
          `Consultation du dossier ${demande.numero_suivi} par ${agentLabel}`,
        ]
      ).catch(err => console.error('[getDetail] historique_acces:', err.message));
    }

    return res.json({ success: true, demande, historique });
  } catch (err) {
    console.error('[getDetail]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── SERVIR UN FICHIER UPLOADÉ ─────────────────────────────────
exports.serveFichier = async (req, res) => {
  const path = require('path');
  const fs   = require('fs');
  const { filename } = req.params;

  // Sécurité : pas de traversal de chemin
  const safeName = path.basename(filename);
  const filePath = path.join(__dirname, '../../uploads', safeName);

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, message: 'Fichier introuvable' });
  }

  return res.download(filePath);
};

// ── STATISTIQUES ENRICHIES (agent + admin) ────────────────────
exports.statistiquesDetaillees = async (req, res) => {
  const { role, ministere } = req.user;

  // Filtre sécurisé par paramètre — évite l'injection SQL
  const agentFilter = role === 'AGENT' && ministere;
  const params      = agentFilter ? [ministere] : [];
  const where       = agentFilter ? 'AND ts.ministere = $1' : '';

  try {
    const { rows: globalRows } = await db.query(`
      SELECT
        COUNT(*)                                              AS total,
        COUNT(*) FILTER (WHERE d.statut = 'EN_ATTENTE')      AS en_attente,
        COUNT(*) FILTER (WHERE d.statut = 'EN_COURS')        AS en_cours,
        COUNT(*) FILTER (WHERE d.statut = 'VALIDE')          AS valide,
        COUNT(*) FILTER (WHERE d.statut = 'REJETE')          AS rejete,
        ROUND(
          AVG(EXTRACT(EPOCH FROM (d.date_traitement - d.date_soumission)) / 3600)::numeric, 1
        ) AS delai_moyen_heures
      FROM demandes d
      JOIN types_services ts ON d.type_service_id = ts.id
      WHERE 1=1 ${where}
    `, params);

    const { rows: parService } = await db.query(`
      SELECT ts.libelle AS service, ts.code,
             COUNT(*)                                         AS total,
             COUNT(*) FILTER (WHERE d.statut = 'VALIDE')     AS valide,
             COUNT(*) FILTER (WHERE d.statut = 'EN_ATTENTE') AS en_attente
      FROM demandes d
      JOIN types_services ts ON d.type_service_id = ts.id
      WHERE 1=1 ${where}
      GROUP BY ts.libelle, ts.code
      ORDER BY total DESC
    `, params);

    // Pour parJour, le paramètre $1 est le ministère s'il existe
    const parJourParams = agentFilter ? [ministere] : [];
    const parJourWhere  = agentFilter ? 'AND ts.ministere = $1' : '';

    const { rows: parJour } = await db.query(`
      SELECT DATE(d.date_soumission) AS jour, COUNT(*) AS total
      FROM demandes d
      JOIN types_services ts ON d.type_service_id = ts.id
      WHERE d.date_soumission >= NOW() - INTERVAL '7 days' ${parJourWhere}
      GROUP BY jour
      ORDER BY jour
    `, parJourParams);

    return res.json({
      success: true,
      global:     globalRows[0],
      parService,
      parJour,
      ministere:  agentFilter ? ministere : null,
    });
  } catch (err) {
    console.error('[statistiquesDetaillees]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── NOTIFICATIONS (adaptées au rôle) ──────────────────────────
exports.notifications = async (req, res) => {
  try {
    const { id, role } = req.user;
    const items = [];

    if (role === 'CITOYEN') {
      // Demandes du citoyen récemment traitées
      const { rows } = await db.query(
        `SELECT d.numero_suivi, d.statut, d.date_traitement, d.date_soumission,
                ts.libelle AS service
         FROM demandes d
         JOIN types_services ts ON ts.id = d.type_service_id
         WHERE d.citoyen_id = $1
         ORDER BY COALESCE(d.date_traitement, d.date_soumission) DESC
         LIMIT 8`,
        [id]
      );
      for (const d of rows) {
        if (d.statut === 'VALIDE') {
          items.push({ type: 'success', icon: 'check', date: d.date_traitement,
            message: `Votre demande « ${d.service} » a été validée.`, ref: d.numero_suivi });
        } else if (d.statut === 'REJETE') {
          items.push({ type: 'error', icon: 'x', date: d.date_traitement,
            message: `Votre demande « ${d.service} » a été rejetée.`, ref: d.numero_suivi });
        } else {
          items.push({ type: 'info', icon: 'history', date: d.date_soumission,
            message: `Demande « ${d.service} » en cours de traitement.`, ref: d.numero_suivi });
        }
      }
    } else {
      // AGENT / ADMIN : alertes opérationnelles
      const { rows: [c] } = await db.query(`
        SELECT
          (SELECT COUNT(*) FROM demandes WHERE statut = 'EN_ATTENTE') AS attente,
          (SELECT COUNT(*) FROM demandes WHERE statut = 'EN_COURS')   AS cours,
          (SELECT COUNT(*) FROM pre_inscriptions WHERE statut = 'EN_ATTENTE') AS preinsc
      `);
      if (+c.attente > 0) items.push({ type: 'warning', icon: 'history',
        message: `${c.attente} demande(s) en attente de traitement.` });
      if (+c.cours > 0) items.push({ type: 'info', icon: 'refresh',
        message: `${c.cours} demande(s) en cours.` });
      if (role === 'ADMIN' && +c.preinsc > 0) items.push({ type: 'warning', icon: 'sparkles',
        message: `${c.preinsc} pré-inscription(s) à valider.` });
    }

    return res.json({ success: true, notifications: items, count: items.length });
  } catch (err) {
    console.error('[notifications]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── ASSISTANT RAG ─────────────────────────────────────────────
// Répond à une question citoyen à partir du catalogue officiel (RAG).
exports.assistant = async (req, res) => {
  const { question, history, role } = req.body;
  if (!question || !question.trim()) {
    return res.status(400).json({ success: false, message: 'Question vide' });
  }
  try {
    // history : [{ role: 'user'|'bot'|'assistant', text }] — mémoire conversationnelle
    const hist = Array.isArray(history)
      ? history.filter((m) => m && typeof m.text === 'string').slice(-10)
      : [];
    const profil = ['AGENT', 'ADMIN', 'CITOYEN'].includes(role) ? role : 'CITOYEN';
    const resultat = await ragService.repondre(question.trim(), hist, profil);
    return res.json({ success: true, ...resultat });
  } catch (err) {
    console.error('[assistant RAG]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur de l\'assistant' });
  }
};

exports.health = (req, res) => res.json({ success: true, service: 'demandes-service', status: 'ok' });

// ── VÉRIFICATION PUBLIQUE DU DOCUMENT (QR Code) ───────────────
// Route publique — pas d'auth requise.
// Vérifie la signature HMAC et retourne les métadonnées publiques du document.
exports.verifierDocument = async (req, res) => {
  try {
    const crypto    = require('crypto');
    const QR_SECRET = process.env.QR_SECRET || 'guichet-qr-hmac-secret-2024';

    const { numero_suivi } = req.params;
    const { sig }          = req.query;

    if (!sig) {
      return res.status(400).json({ success: false, message: 'Signature manquante' });
    }

    // Chercher la demande validée
    const { rows } = await db.query(
      `SELECT d.numero_suivi, d.statut, d.date_traitement, d.date_soumission,
              ts.libelle AS service_libelle, ts.ministere, ts.validite,
              c.nom, c.prenom, c.uin,
              ag.prenom AS agent_prenom, ag.nom AS agent_nom
       FROM demandes d
       JOIN types_services ts ON ts.id = d.type_service_id
       JOIN citoyens        c  ON c.id  = d.citoyen_id
       LEFT JOIN utilisateurs ag ON ag.id = d.agent_id
       WHERE d.numero_suivi = $1 AND d.statut = 'VALIDE'`,
      [numero_suivi]
    );

    if (!rows.length) {
      return res.status(404).json({
        success:  false,
        valide:   false,
        message:  'Document introuvable ou non validé',
      });
    }

    const doc = rows[0];

    // Recalculer la signature attendue et comparer
    const sigAttendue = crypto
      .createHmac('sha256', QR_SECRET)
      .update(`${numero_suivi}:${doc.uin}`)
      .digest('hex')
      .slice(0, 16);

    const sigValide = sig === sigAttendue;

    // Réponse publique — PAS d'UIN, nom partiellement masqué
    const prenomPublic = doc.prenom;
    const nomPublic    = doc.nom.charAt(0) + '*'.repeat(Math.max(doc.nom.length - 1, 2));

    return res.json({
      success:       true,
      valide:        sigValide,
      authentique:   sigValide,
      reference:     doc.numero_suivi,
      service:       doc.service_libelle,
      ministere:     doc.ministere,
      titulaire:     `${prenomPublic} ${nomPublic}`,
      date_emission: doc.date_traitement,
      validite:      doc.validite || 'Non précisée',
      agent:         doc.agent_prenom ? `${doc.agent_prenom} ${doc.agent_nom}` : 'Agent administratif',
      emetteur:      'Guichet Unique Administratif — République de Guinée',
      alerte:        sigValide ? null : '⚠️ La signature de ce document ne correspond pas — document potentiellement altéré.',
    });
  } catch (err) {
    console.error('[verifierDocument]', err);
    return res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
};
