// ══════════════════════════════════════════════════════════════
// LA SIGNATURE ET LA RÉVOCATION — le geste du responsable SIGPC
//
//   A_SIGNER ──signer──▶ SIGNE ──(le guichet accuse réception)──▶ DELIVRE
// ══════════════════════════════════════════════════════════════
const crypto = require('crypto');
const db = require('../config/database');
const ssi = require('../services/ssi');
const statut = require('../services/statut');
const { composerPermisConduire } = require('../services/acte');
const { enfiler } = require('../services/evenements');
const { identiteParUin, RegistreIndisponible } = require('../services/registre');

class ErreurMetier extends Error {}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const erreur = (res, code, message) => res.status(code).json({ success: false, message });
const motifValide = (m) => typeof m === 'string' && m.trim().length >= 5 && m.trim().length <= 500;

async function journaliser(client, dossierId, agentId, action, commentaire) {
  await client.query(
    'INSERT INTO historique_dossier (dossier_id, agent_id, action, commentaire) VALUES ($1, $2, $3, $4)',
    [dossierId, agentId, action, commentaire]);
}

/**
 * Dresse le permis : relit le demandeur au registre au moment de signer
 * (jamais ce qui a été lu à l'instruction), et compose à partir de son
 * identité et de ce que l'instruction a établi (catégorie, certificat
 * médical, examen).
 */
async function signerPermis(d, { etabliPar, delivrePar }) {
  const decl = d.declaration;
  const k = d.controle_209;

  const demandeur = await identiteParUin(d.uin_demandeur);
  if (!demandeur) throw new ErreurMetier("Le demandeur n'est plus enrôlé au registre national");

  const { rows: seq } = await db.query("SELECT nextval('seq_numero_permis_transport') AS n");
  const numeroDocument = `${seq[0].n}/${new Date().getFullYear()}`;

  return composerPermisConduire(demandeur, {
    etabliPar, delivrePar, numeroDocument, categorie: decl.categorie,
    examenMedicalValide: k.certificat_medical_valide, examenReussi: k.examen_reussi,
    dateExamen: k.date_examen,
  });
}

/** POST /dossiers/:id/signer — le responsable signe ; le permis part vers le guichet. */
exports.signer = async (req, res) => {
  const responsable = req.agent;
  try {
    if (!UUID.test(req.params.id)) return erreur(res, 404, 'Dossier inconnu');
    const { rows } = await db.query('SELECT * FROM dossier WHERE id = $1', [req.params.id]);
    const d = rows[0];
    if (!d) return erreur(res, 404, 'Dossier inconnu');
    if (d.statut !== 'A_SIGNER') return erreur(res, 409, `Dossier à l'état ${d.statut} : il ne se signe pas`);
    if (d.instruit_par === responsable.id) {
      return erreur(res, 403, 'Vous avez instruit ce dossier : un autre agent habilité doit le signer');
    }
    if (!ssi.disponible()) return erreur(res, 503, 'Signature indisponible : clé du transport non configurée');

    const { rows: ag } = await db.query('SELECT id, nom, prenom, role FROM agent_transport WHERE id = $1', [d.instruit_par]);
    const { rows: sig } = await db.query('SELECT signature_image FROM agent_transport WHERE id = $1', [responsable.id]);
    const signatureImage = sig[0]?.signature_image || null;

    let attributs;
    try {
      attributs = await signerPermis(d, { etabliPar: ag[0], delivrePar: responsable });
    } catch (err) {
      if (err instanceof RegistreIndisponible) return erreur(res, 503, 'Registre national injoignable : signature reportée');
      if (err instanceof ErreurMetier) return erreur(res, 409, err.message);
      throw err;
    }

    const typeActe = 'PermisConduire';

    const acte = await db.transaction(async (client) => {
      const { rows: verrou } = await client.query(
        "SELECT id FROM dossier WHERE id = $1 AND statut = 'A_SIGNER' FOR UPDATE", [d.id]);
      if (!verrou.length) return null;

      const { rows: pos } = await client.query("SELECT nextval('seq_index_statut_transport') AS n");
      const position = Number(pos[0].n);
      const id = crypto.randomUUID();
      const { vcJsonLd, vcJwt } = await ssi.signerActe({ attributs, statut: statut.bloc(position), type: typeActe });

      await client.query(
        `INSERT INTO acte_delivre (id, dossier_id, type_vc, credential_id, vc_jsonld, vc_jwt,
                                   index_statut, etabli_par, signe_par)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [id, d.id, typeActe, `urn:uuid:${id}`, JSON.stringify(vcJsonLd), vcJwt, position, d.instruit_par, responsable.id]);
      await client.query("UPDATE dossier SET statut = 'SIGNE', maj_le = NOW() WHERE id = $1", [d.id]);
      await journaliser(client, d.id, responsable.id, 'SIGNE', `permis signé - position de révocation ${position}`);
      await enfiler(client, d.id, 'DELIVRE', {
        statut: 'SIGNE',
        attestation: { credential_id: `urn:uuid:${id}`, index_statut: position, vc_jsonld: vcJsonLd, vc_jwt: vcJwt,
                       signature_image: signatureImage },
      });
      return { id, position, vcJsonLd };
    });
    if (!acte) return erreur(res, 409, 'Le dossier a changé entre-temps');

    console.log(`[transport] permis signé — dossier ${d.reference_guichet}, position ${acte.position}`);
    return res.status(201).json({ success: true, acte: {
      id: acte.id, index_statut: acte.position, emetteur: ssi.DID,
      etabli_par: attributs.etabli_par, delivre_par: attributs.delivre_par,
      vc_jsonld: acte.vcJsonLd,
    } });
  } catch (err) {
    console.error('[transport] signature :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};

/** GET /actes — les permis signés par le transport. */
exports.lister = async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT a.id, a.dossier_id, d.reference_guichet, a.type_vc, a.index_statut, a.statut, a.delivre_le,
              a.revoque_le, a.motif_revocation,
              e.prenom || ' ' || e.nom AS etabli_par, s.prenom || ' ' || s.nom AS signe_par
         FROM acte_delivre a JOIN dossier d ON d.id = a.dossier_id
         JOIN agent_transport e ON e.id = a.etabli_par JOIN agent_transport s ON s.id = a.signe_par
        ORDER BY a.delivre_le DESC LIMIT 200`);
    return res.json({ success: true, actes: rows });
  } catch (err) {
    console.error('[transport] liste des actes :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};

/** Révoquer (POST) ou rétablir (DELETE) un permis délivré. */
const basculer = (revoquer) => async (req, res) => {
  const { motif } = req.body || {};
  if (!motifValide(motif)) return erreur(res, 422, 'Motif requis (5 à 500 caractères)');
  if (!UUID.test(req.params.id)) return erreur(res, 404, 'Acte inconnu');
  try {
    const m = motif.trim();
    const fait = await db.transaction(async (client) => {
      const { rows } = await client.query(
        revoquer
          ? `UPDATE acte_delivre SET statut = 'REVOQUE', revoque_le = NOW(), motif_revocation = $2, revoque_par = $3
              WHERE id = $1 AND statut = 'VALIDE' RETURNING dossier_id, index_statut`
          : `UPDATE acte_delivre SET statut = 'VALIDE', revoque_le = NULL, motif_revocation = NULL, revoque_par = NULL
              WHERE id = $1 AND statut = 'REVOQUE' RETURNING dossier_id, index_statut`,
        revoquer ? [req.params.id, m, req.agent.id] : [req.params.id]);
      if (!rows.length) return null;
      const a = rows[0];
      await journaliser(client, a.dossier_id, req.agent.id, revoquer ? 'ACTE_REVOQUE' : 'ACTE_RETABLI', m);
      await enfiler(client, a.dossier_id, revoquer ? 'REVOQUE' : 'RETABLI',
        { index_statut: a.index_statut, motif: m });
      return a;
    });
    if (!fait) {
      const { rows } = await db.query('SELECT statut FROM acte_delivre WHERE id = $1', [req.params.id]);
      return rows.length ? erreur(res, 409, `Acte déjà ${rows[0].statut === 'REVOQUE' ? 'révoqué' : 'valide'}`)
                         : erreur(res, 404, 'Acte inconnu');
    }
    statut.oublier();
    return res.json({ success: true, index_statut: fait.index_statut, statut: revoquer ? 'REVOQUE' : 'VALIDE' });
  } catch (err) {
    console.error('[transport] révocation :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};
exports.revoquer = basculer(true);
exports.retablir = basculer(false);

/** GET /statut/1 — PUBLIC : un vérificateur n'a pas de compte au transport. */
exports.liste = async (req, res) => {
  if (!ssi.disponible()) return res.status(503).json({ error: 'status_list_unavailable' });
  try {
    const vc = await statut.liste();
    res.set('Cache-Control', 'public, max-age=300');
    return res.json(vc);
  } catch (err) {
    console.error('[transport] liste de révocation :', err.message);
    return res.status(500).json({ error: 'status_list_unavailable' });
  }
};
