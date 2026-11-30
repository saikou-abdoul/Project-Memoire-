const db = require('../config/database');
const { enfiler } = require('../services/evenements');

// v1 : catégorie B uniquement. Les autres catégories n'ont pas de tarif
// configuré côté guichet (voir migration 020_permis_conduire_transport.sql).
const CATEGORIES = ['B'];

const estTexte = (v, max = 200) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;

/** La forme d'une demande de permis de conduire, contrôlée. Toujours pour
 * soi-même : aucune qualité à vérifier, l'art. 209 n'a pas lieu d'être. */
function controlerDemandePermis(d) {
  const e = [];
  if (!d || typeof d !== 'object') { e.push('declaration manquante'); return e; }
  if (!CATEGORIES.includes(d.categorie)) e.push(`declaration.categorie parmi ${CATEGORIES.join(', ')} (v1)`);
  return e;
}

function controler(c) {
  const e = [];
  if (!/^[A-Z0-9-]{6,40}$/.test(c.reference_guichet || '')) e.push('reference_guichet invalide');
  if (c.type_document !== 'DemandePermisConduire') e.push("type_document doit être 'DemandePermisConduire'");
  if (!/^\d{10,20}$/.test(c.uin_demandeur || '')) e.push('uin_demandeur invalide');
  e.push(...controlerDemandePermis(c.declaration));

  if (c.motif != null && (typeof c.motif !== 'string' || c.motif.length > 500)) e.push('motif : 500 caractères au plus');

  const pieces = c.pieces == null ? [] : c.pieces;
  if (!Array.isArray(pieces) || pieces.length > 10) e.push('pieces : liste de 10 au plus');
  else pieces.forEach((p, i) => {
    if (!p || typeof p.nom !== 'string' || !p.nom || p.nom.length > 200) e.push(`pieces[${i}].nom invalide`);
    if (!/^https?:\/\//.test(p?.url || '')) e.push(`pieces[${i}].url invalide`);
    if (!/^sha256:[0-9a-f]{64}$/.test(p?.empreinte || '')) e.push(`pieces[${i}].empreinte : sha256:<64 hex>`);
  });
  return e;
}

const champsCles = () => ['type_document', 'uin_demandeur', 'motif'];

function normaliser(c) {
  return { type_document: c.type_document, uin_demandeur: c.uin_demandeur, motif: c.motif ?? null,
           declaration: c.declaration };
}

async function existant(reference) {
  const { rows } = await db.query(
    `SELECT id, reference_guichet, statut, type_document, uin_demandeur, motif, declaration, recu_le
       FROM dossier WHERE reference_guichet = $1`, [reference]);
  return rows[0] || null;
}

function repondreExistant(res, dossier, demande) {
  const attendu = normaliser(demande);
  const champs = champsCles();
  const different = champs.filter((k) => String(dossier[k] ?? '') !== String(attendu[k] ?? ''));
  if (JSON.stringify(dossier.declaration) !== JSON.stringify(attendu.declaration)) different.push('declaration');
  if (different.length) {
    return res.status(409).json({ success: false,
      message: 'Référence déjà utilisée pour un dossier différent', champs: different });
  }
  return res.status(200).json({ success: true, deja_recu: true,
    dossier: { id: dossier.id, reference_guichet: dossier.reference_guichet, statut: dossier.statut } });
}

/** POST /dossiers — dépôt par le guichet, idempotent. */
exports.deposer = async (req, res) => {
  const c = req.body || {};
  const erreurs = controler(c);
  if (erreurs.length) return res.status(422).json({ success: false, message: erreurs.join(' ; ') });

  const deja = await existant(c.reference_guichet).catch(() => null);
  if (deja) return repondreExistant(res, deja, c);

  const d = normaliser(c);
  try {
    const cree = await db.transaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO dossier (reference_guichet, type_document, uin_demandeur, motif, declaration)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, reference_guichet, statut, recu_le`,
        [c.reference_guichet, d.type_document, d.uin_demandeur, d.motif, JSON.stringify(d.declaration)]);
      const dossier = rows[0];

      for (const p of c.pieces || []) {
        await client.query(
          `INSERT INTO piece_justificative (dossier_id, nom, type_mime, url, empreinte)
           VALUES ($1, $2, $3, $4, $5)`,
          [dossier.id, p.nom, p.type_mime || null, p.url, p.empreinte]);
      }
      await client.query(
        `INSERT INTO historique_dossier (dossier_id, action, commentaire)
         VALUES ($1, 'RECU', 'transmis par le guichet')`, [dossier.id]);
      await enfiler(client, dossier.id, 'RECU', { statut: 'RECU' });
      return dossier;
    });
    return res.status(201).json({ success: true, dossier: cree });
  } catch (err) {
    if (err.code === '23505') {
      const gagnant = await existant(c.reference_guichet);
      if (gagnant) return repondreExistant(res, gagnant, c);
    }
    console.error('[transport] dépôt :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

/** GET /dossiers/ref/:reference — l'état, pour le guichet qui doute. */
exports.etatParReference = async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT reference_guichet, statut, motif_rejet, recu_le, maj_le
         FROM dossier WHERE reference_guichet = $1`, [req.params.reference]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Dossier inconnu' });
    return res.json({ success: true, dossier: rows[0] });
  } catch (err) {
    console.error('[transport] état du dossier :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};
