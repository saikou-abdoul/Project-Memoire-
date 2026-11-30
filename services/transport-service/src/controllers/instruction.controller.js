// ══════════════════════════════════════════════════════════════
// L'INSTRUCTION D'UN DOSSIER — le poste du centre SIGPC
//
//   RECU ──instruire──▶ EN_INSTRUCTION ──transmettre──▶ A_SIGNER
//                            │    ▲                         │
//                         rejeter └────────renvoyer─────────┤
//                            ▼                           rejeter
//                         REJETE ◀──────────────────────────┘
//
// Le contrôle à l'instruction porte sur trois choses, aucune déléguée à
// un système tiers simulé : l'identité existe au registre et a l'âge
// légal (18 ans), le certificat médical est conforme, l'examen
// théorique/pratique est réussi — les deux derniers sont déclaratifs,
// saisis par l'agent qui a le dossier physique sous les yeux.
// ══════════════════════════════════════════════════════════════
const db = require('../config/database');
const { enfiler } = require('../services/evenements');
const { identiteParUin, RegistreIndisponible, IDENTIFIANT } = require('../services/registre');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUTS = ['RECU', 'EN_INSTRUCTION', 'A_SIGNER', 'SIGNE', 'DELIVRE', 'REJETE'];
const AGE_LEGAL = 18;

const erreur = (res, code, message, suppl = {}) => res.status(code).json({ success: false, message, ...suppl });
const texte = (v, min, max) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;

/** Âge en années révolues — même calcul que le registre national. */
function age(dateNaissance) {
  if (!dateNaissance) return null;
  const n = new Date(dateNaissance);
  if (Number.isNaN(n.getTime())) return null;
  const auj = new Date();
  let a = auj.getFullYear() - n.getFullYear();
  if (auj.getMonth() < n.getMonth() || (auj.getMonth() === n.getMonth() && auj.getDate() < n.getDate())) a -= 1;
  return a;
}

async function journaliser(client, dossierId, agentId, action, commentaire) {
  await client.query(
    `INSERT INTO historique_dossier (dossier_id, agent_id, action, commentaire)
     VALUES ($1, $2, $3, $4)`, [dossierId, agentId, action, commentaire]);
}

async function charger(id) {
  if (!UUID.test(id)) return null;
  const { rows } = await db.query('SELECT * FROM dossier WHERE id = $1', [id]);
  return rows[0] || null;
}

function etatCivil(p) {
  if (!p) return null;
  return {
    nom: p.nom, prenom: p.prenom, sexe: p.sexe,
    date_naissance: p.date_naissance, lieu_naissance: p.lieu_naissance,
    uin: p.uin,
    filiation: (p.filiation || []).map((f) => ({
      role: f.role, nom: f.nom, prenom: f.prenom,
    })),
  };
}

/**
 * Le contrôle d'une demande de permis : l'identité existe au registre,
 * elle a l'âge légal, et les deux conditions déclaratives (certificat
 * médical, examen) sont réunies. NON_FONDE si l'une manque — ce dossier
 * se rejette, il ne se signe pas.
 */
async function controlerPermis(dossier, saisie, lire = identiteParUin) {
  const base = { controle_le: new Date().toISOString(), source: `registre national, poste ${IDENTIFIANT}`,
    certificat_medical_valide: Boolean(saisie.certificat_medical_valide),
    examen_reussi: Boolean(saisie.examen_reussi),
    date_examen: saisie.date_examen || null };
  const demandeur = await lire(dossier.uin_demandeur);
  if (!demandeur) {
    return { demandeur: null, controle: { ...base, resultat: 'NON_FONDE',
      raison: "le demandeur n'est pas enrôlé au registre national" } };
  }
  const a = age(demandeur.date_naissance);
  if ((a ?? 0) < AGE_LEGAL) {
    return { demandeur, controle: { ...base, resultat: 'NON_FONDE',
      raison: `âge légal non atteint (${AGE_LEGAL} ans requis, ${a ?? 'inconnu'} constaté)` } };
  }
  if (!base.certificat_medical_valide) {
    return { demandeur, controle: { ...base, resultat: 'NON_FONDE', raison: 'certificat médical non conforme' } };
  }
  if (!base.examen_reussi) {
    return { demandeur, controle: { ...base, resultat: 'NON_FONDE', raison: "examen théorique/pratique non réussi" } };
  }
  return { demandeur, controle: { ...base, resultat: 'CONFIRME',
    raison: 'identité confirmée au registre national, âge légal atteint, certificat médical et examen réunis' } };
}

// ─── Lecture ─────────────────────────────────────────────────────────

/** GET /dossiers?statut= — la file de travail. */
exports.lister = async (req, res) => {
  const { statut } = req.query;
  if (statut && !STATUTS.includes(statut)) return erreur(res, 422, `statut parmi ${STATUTS.join(', ')}`);
  const limite = Math.min(Math.max(parseInt(req.query.limite, 10) || 50, 1), 200);
  const decalage = Math.max(parseInt(req.query.decalage, 10) || 0, 0);
  try {
    const { rows } = await db.query(
      `SELECT d.id, d.reference_guichet, d.type_document, d.statut,
              d.controle_209->>'resultat' AS controle_209,
              d.recu_le, d.maj_le,
              a.prenom || ' ' || a.nom AS instruit_par
         FROM dossier d LEFT JOIN agent_transport a ON a.id = d.instruit_par
        WHERE ($1::text IS NULL OR d.statut = $1)
        ORDER BY d.recu_le
        LIMIT $2 OFFSET $3`, [statut || null, limite, decalage]);
    return res.json({ success: true, dossiers: rows });
  } catch (err) {
    console.error('[transport] liste des dossiers :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};

/** GET /dossiers/:id — le dossier, ses pièces, son journal, et l'état civil
 * LU AU REGISTRE à l'instant. */
exports.detail = async (req, res) => {
  try {
    const d = await charger(req.params.id);
    if (!d) return erreur(res, 404, 'Dossier inconnu');

    const [{ rows: pieces }, { rows: historique }] = await Promise.all([
      db.query('SELECT id, nom, type_mime, url, empreinte FROM piece_justificative WHERE dossier_id = $1', [d.id]),
      db.query(
        `SELECT h.action, h.commentaire, h.cree_le,
                CASE WHEN a.id IS NULL THEN NULL ELSE a.prenom || ' ' || a.nom END AS agent
           FROM historique_dossier h LEFT JOIN agent_transport a ON a.id = h.agent_id
          WHERE h.dossier_id = $1 ORDER BY h.id`, [d.id]),
    ]);

    let registre = null;
    let avertissement = null;
    try {
      const demandeur = await identiteParUin(d.uin_demandeur);
      registre = { demandeur: etatCivil(demandeur) };
    } catch (err) {
      if (!(err instanceof RegistreIndisponible)) throw err;
      avertissement = 'Registre national injoignable : état civil non affiché';
    }

    const { rows: ac } = await db.query(
      `SELECT id, index_statut, statut, delivre_le, revoque_le, motif_revocation,
              vc_jsonld->'credentialSubject'->'etabli_par'  AS etabli_par,
              vc_jsonld->'credentialSubject'->'delivre_par' AS delivre_par,
              vc_jsonld->>'issuer' AS emetteur
         FROM acte_delivre WHERE dossier_id = $1`, [d.id]);

    return res.json({ success: true, dossier: d, pieces, historique, registre, avertissement,
                      acte: ac[0] || null });
  } catch (err) {
    console.error('[transport] détail du dossier :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};

/** GET /dossiers/:id/pieces/:piece — une pièce déposée par le citoyen. */
exports.piece = async (req, res) => {
  const { cle, entetes } = require('../services/signature');
  try {
    if (!UUID.test(req.params.id) || !UUID.test(req.params.piece)) return erreur(res, 404, 'Pièce inconnue');
    const { rows } = await db.query(
      'SELECT id, nom, type_mime, url, empreinte FROM piece_justificative WHERE id = $1 AND dossier_id = $2',
      [req.params.piece, req.params.id]);
    const p = rows[0];
    if (!p) return erreur(res, 404, 'Pièce inconnue');
    const secret = cle('CLE_TRANSPORT_VERS_GUICHET');
    if (!secret) return erreur(res, 503, 'Partenariat avec le guichet non configuré');

    let reponse;
    try {
      reponse = await fetch(p.url, {
        headers: entetes(secret, 'transport', 'GET', new URL(p.url).pathname, ''),
        signal: AbortSignal.timeout(15000),
      });
    } catch (err) {
      return erreur(res, 503, `Guichet injoignable : ${err.message}`);
    }
    if (!reponse.ok) return erreur(res, 502, `Le guichet n'a pas rendu la pièce (HTTP ${reponse.status})`);
    const octets = Buffer.from(await reponse.arrayBuffer());
    const calculee = 'sha256:' + require('crypto').createHash('sha256').update(octets).digest('hex');
    if (calculee !== p.empreinte) {
      console.error(`[transport] pièce ${p.id} ALTÉRÉE depuis la transmission`);
      return erreur(res, 409, 'La pièce ne correspond plus à celle transmise au dépôt : elle a été modifiée');
    }
    await db.query(
      `INSERT INTO historique_dossier (dossier_id, agent_id, action, commentaire)
       VALUES ($1, $2, 'PIECE_CONSULTEE', $3)`, [req.params.id, req.agent.id, p.nom]);
    res.type(p.type_mime || 'application/octet-stream');
    res.set('Content-Disposition', `inline; filename="${encodeURIComponent(p.nom)}"`);
    return res.send(octets);
  } catch (err) {
    console.error('[transport] pièce :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};

// ─── Transitions ─────────────────────────────────────────────────────

/**
 * POST /dossiers/:id/instruire — l'agent ouvre le dossier et saisit ce
 * qu'il a sous les yeux : le certificat médical, et le résultat d'examen
 * transmis par la DNTT. Rappelé sur un dossier déjà en instruction par le
 * même agent, il refait le contrôle avec les valeurs resoumises.
 */
exports.instruire = async (req, res) => {
  const { certificat_medical_valide, examen_reussi, date_examen } = req.body || {};
  try {
    const d = await charger(req.params.id);
    if (!d) return erreur(res, 404, 'Dossier inconnu');
    const reprise = d.statut === 'EN_INSTRUCTION' && d.instruit_par === req.agent.id;
    if (d.statut !== 'RECU' && !reprise) {
      return erreur(res, 409, d.statut === 'EN_INSTRUCTION'
        ? 'Dossier déjà en instruction par un autre agent'
        : `Dossier à l'état ${d.statut} : il ne s'instruit plus`);
    }

    let c;
    try {
      c = await controlerPermis(d, { certificat_medical_valide, examen_reussi, date_examen });
    } catch (err) {
      if (err instanceof RegistreIndisponible) {
        console.warn(`[transport] instruction de ${d.reference_guichet} impossible : ${err.message}`);
        return erreur(res, 503, 'Registre national injoignable : réessayez plus tard');
      }
      throw err;
    }
    const k = c.controle;

    const maj = await db.transaction(async (client) => {
      const { rows } = await client.query(
        `UPDATE dossier
            SET statut = 'EN_INSTRUCTION', instruit_par = $2, controle_209 = $3, maj_le = NOW()
          WHERE id = $1 AND (statut = 'RECU' OR (statut = 'EN_INSTRUCTION' AND instruit_par = $2))
          RETURNING *`,
        [d.id, req.agent.id, JSON.stringify(k)]);
      if (!rows.length) return null;
      await journaliser(client, d.id, req.agent.id,
        reprise ? 'CONTROLE_REFAIT' : 'EN_INSTRUCTION',
        `contrôle de la demande de permis : ${k.resultat} - ${k.raison}`);
      if (!reprise) await enfiler(client, d.id, 'EN_INSTRUCTION', { statut: 'EN_INSTRUCTION' });
      return rows[0];
    });
    if (!maj) return erreur(res, 409, 'Dossier pris en instruction par un autre agent');

    return res.json({ success: true, dossier: maj, registre: { demandeur: etatCivil(c.demandeur) } });
  } catch (err) {
    console.error('[transport] instruction :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};

/** POST /dossiers/:id/transmettre — l'instructeur envoie à la signature. */
exports.transmettre = async (req, res) => {
  try {
    const d = await charger(req.params.id);
    if (!d) return erreur(res, 404, 'Dossier inconnu');
    if (d.statut !== 'EN_INSTRUCTION') return erreur(res, 409, `Dossier à l'état ${d.statut}`);
    if (d.instruit_par !== req.agent.id) return erreur(res, 403, 'Seul l\'agent qui instruit le dossier le transmet');

    if (!d.controle_209 || d.controle_209.resultat !== 'CONFIRME') {
      return erreur(res, 422, d.controle_209?.resultat === 'NON_FONDE'
        ? `Contrôle non fondé : ${d.controle_209.raison}. Le dossier doit être rejeté.`
        : 'Contrôle absent ou invalide : instruisez le dossier');
    }

    const maj = await db.transaction(async (client) => {
      const { rows } = await client.query(
        `UPDATE dossier SET statut = 'A_SIGNER', maj_le = NOW()
          WHERE id = $1 AND statut = 'EN_INSTRUCTION' AND instruit_par = $2 RETURNING *`,
        [d.id, req.agent.id]);
      if (!rows.length) return null;
      await journaliser(client, d.id, req.agent.id, 'A_SIGNER', 'transmis pour signature - contrôle confirmé');
      await enfiler(client, d.id, 'A_SIGNER', { statut: 'A_SIGNER' });
      return rows[0];
    });
    if (!maj) return erreur(res, 409, 'Le dossier a changé entre-temps');
    return res.json({ success: true, dossier: maj });
  } catch (err) {
    console.error('[transport] transmission :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};

/** POST /dossiers/:id/rejeter — motif obligatoire, communiqué au citoyen. */
exports.rejeter = async (req, res) => {
  const { motif } = req.body || {};
  if (!texte(motif, 5, 500)) return erreur(res, 422, 'Motif du rejet requis (5 à 500 caractères)');
  try {
    const d = await charger(req.params.id);
    if (!d) return erreur(res, 404, 'Dossier inconnu');

    const responsable = req.agent.role === 'DIRECTEUR_DNTT';
    const permis = (d.statut === 'EN_INSTRUCTION' && d.instruit_par === req.agent.id)
                || (d.statut === 'A_SIGNER' && responsable);
    if (!permis) {
      return erreur(res, d.statut === 'EN_INSTRUCTION' || d.statut === 'A_SIGNER' ? 403 : 409,
        d.statut === 'EN_INSTRUCTION' ? 'Seul l\'agent qui instruit le dossier le rejette à ce stade'
          : d.statut === 'A_SIGNER' ? 'Un dossier à signer se rejette par le directeur national'
            : `Dossier à l'état ${d.statut} : il ne se rejette plus`);
    }

    const m = motif.trim();
    const maj = await db.transaction(async (client) => {
      const { rows } = await client.query(
        `UPDATE dossier SET statut = 'REJETE', motif_rejet = $3, maj_le = NOW()
          WHERE id = $1 AND statut = $2 RETURNING *`, [d.id, d.statut, m]);
      if (!rows.length) return null;
      await journaliser(client, d.id, req.agent.id, 'REJETE', m);
      await enfiler(client, d.id, 'REJETE', { statut: 'REJETE', motif: m });
      return rows[0];
    });
    if (!maj) return erreur(res, 409, 'Le dossier a changé entre-temps');
    return res.json({ success: true, dossier: maj });
  } catch (err) {
    console.error('[transport] rejet :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};

/** POST /dossiers/:id/renvoyer — le responsable retourne le dossier. */
exports.renvoyer = async (req, res) => {
  const { motif } = req.body || {};
  if (!texte(motif, 5, 500)) return erreur(res, 422, 'Motif du renvoi requis (5 à 500 caractères)');
  try {
    const d = await charger(req.params.id);
    if (!d) return erreur(res, 404, 'Dossier inconnu');
    if (d.statut !== 'A_SIGNER') return erreur(res, 409, `Dossier à l'état ${d.statut}`);

    const maj = await db.transaction(async (client) => {
      const { rows } = await client.query(
        `UPDATE dossier SET statut = 'EN_INSTRUCTION', maj_le = NOW()
          WHERE id = $1 AND statut = 'A_SIGNER' RETURNING *`, [d.id]);
      if (!rows.length) return null;
      await journaliser(client, d.id, req.agent.id, 'RENVOYE', motif.trim());
      await enfiler(client, d.id, 'EN_INSTRUCTION', { statut: 'EN_INSTRUCTION', renvoye: true });
      return rows[0];
    });
    if (!maj) return erreur(res, 409, 'Le dossier a changé entre-temps');
    return res.json({ success: true, dossier: maj });
  } catch (err) {
    console.error('[transport] renvoi :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};
