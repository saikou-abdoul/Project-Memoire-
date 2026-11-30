// ══════════════════════════════════════════════════════════════
// LES ÉVÉNEMENTS ABANDONNÉS — ce qu'un humain doit regarder
//
// Un événement abandonné l'a été parce que le guichet l'a refusé pour ce
// qu'il est, ou n'a jamais répondu. Une fois la cause corrigée — d'un côté
// ou de l'autre — l'administrateur le relance. Il repart tel quel, avec le
// même identifiant : si le guichet l'avait en fait reçu, il le reconnaîtra.
// ══════════════════════════════════════════════════════════════
const db = require('../config/database');

exports.abandonnes = async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT e.id, d.reference_guichet, e.type, e.tentatives, e.derniere_erreur, e.abandonne_le, e.cree_le
         FROM evenement_sortant e JOIN dossier d ON d.id = e.dossier_id
        WHERE e.abandonne_le IS NOT NULL AND e.envoye_le IS NULL
        ORDER BY e.abandonne_le DESC`);
    return res.json({ success: true, evenements: rows });
  } catch (err) {
    console.error('[mairie] événements abandonnés :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

exports.relancer = async (req, res) => {
  try {
    const { rows } = await db.query(
      `UPDATE evenement_sortant
          SET abandonne_le = NULL, tentatives = 0, prochain_essai = NOW()
        WHERE id = $1::uuid AND abandonne_le IS NOT NULL AND envoye_le IS NULL
        RETURNING id, type, dossier_id`, [req.params.id]).catch(() => ({ rows: [] }));
    if (!rows.length) return res.status(404).json({ success: false, message: 'Aucun événement abandonné sous cet identifiant' });
    await db.query(
      `INSERT INTO historique_dossier (dossier_id, agent_id, action, commentaire)
       VALUES ($1, $2, 'EVENEMENT_RELANCE', $3)`, [rows[0].dossier_id, req.agent.id, `événement ${rows[0].type} relancé`]);
    return res.json({ success: true, relance: rows[0].id });
  } catch (err) {
    console.error('[mairie] relance :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};
