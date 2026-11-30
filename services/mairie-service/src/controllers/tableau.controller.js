// ══════════════════════════════════════════════════════════════
// LE TABLEAU DE BORD DE LA MAIRIE
//
// Ce qui attend, ce qui a été délivré, ce qui cloche. Des comptes et des
// délais — aucun nom : la base de la mairie n'en contient pas, et le
// tableau de bord n'a aucune raison d'aller en lire au registre.
//
// Une partie est commune à tous, une partie dépend de qui regarde :
// l'agent voit ce qu'il instruit, l'officier ce qu'il PEUT signer — les
// dossiers qu'il a lui-même instruits n'en font pas partie.
// ══════════════════════════════════════════════════════════════
const db = require('../config/database');

const JOURS = 14;

exports.tableau = async (req, res) => {
  const moi = req.agent;
  try {
    const [statuts, perso, controles, actes, repris, delai, parJour, activite, file, agents] = await Promise.all([
      db.query('SELECT statut, count(*)::int AS n FROM dossier GROUP BY statut'),

      // Ce qui attend CETTE personne.
      db.query(
        `SELECT
           count(*) FILTER (WHERE statut = 'EN_INSTRUCTION' AND instruit_par = $1)::int AS mes_instructions,
           count(*) FILTER (WHERE statut = 'A_SIGNER' AND instruit_par <> $1)::int      AS signables,
           count(*) FILTER (WHERE statut = 'A_SIGNER' AND instruit_par = $1)::int       AS instruits_a_signer
         FROM dossier`, [moi.id]),

      db.query(
        `SELECT controle_209->>'resultat' AS resultat, count(*)::int AS n
           FROM dossier WHERE controle_209 IS NOT NULL GROUP BY 1`),

      db.query(
        `SELECT count(*)::int AS total,
                count(*) FILTER (WHERE statut = 'VALIDE')::int  AS valides,
                count(*) FILTER (WHERE statut = 'REVOQUE')::int AS revoques,
                count(*) FILTER (WHERE delivre_le >= date_trunc('month', NOW()))::int AS ce_mois
           FROM acte_delivre`),

      db.query(
        `SELECT count(*)::int AS total, count(*) FILTER (WHERE statut = 'REVOQUE')::int AS revoques
           FROM acte_repris`),

      // Délai médian entre la réception du dossier et la signature de l'acte.
      // Médiane et non moyenne : un seul dossier resté en attente d'une pièce
      // pendant des semaines ferait dire à la moyenne que tout est lent.
      db.query(
        `SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM a.delivre_le - d.recu_le)) AS secondes,
                count(*)::int AS n
           FROM acte_delivre a JOIN dossier d ON d.id = a.dossier_id`),

      db.query(
        `SELECT to_char(j, 'YYYY-MM-DD') AS jour, count(d.id)::int AS n
           FROM generate_series((NOW() - make_interval(days => $1 - 1))::date, NOW()::date, '1 day') AS j
           LEFT JOIN dossier d ON d.recu_le::date = j::date
          GROUP BY j ORDER BY j`, [JOURS]),

      db.query(
        `SELECT h.action, h.cree_le, d.id AS dossier_id, d.reference_guichet,
                CASE WHEN a.id IS NULL THEN NULL ELSE a.prenom || ' ' || a.nom END AS agent
           FROM historique_dossier h
           JOIN dossier d ON d.id = h.dossier_id
           LEFT JOIN agent_mairie a ON a.id = h.agent_id
          ORDER BY h.id DESC LIMIT 8`),

      db.query(
        `SELECT count(*) FILTER (WHERE envoye_le IS NULL AND abandonne_le IS NULL)::int AS en_attente,
                count(*) FILTER (WHERE envoye_le IS NULL AND abandonne_le IS NOT NULL)::int AS abandonnes
           FROM evenement_sortant`),

      db.query(
        `SELECT role, count(*) FILTER (WHERE actif)::int AS actifs, count(*)::int AS total
           FROM agent_mairie GROUP BY role`),
    ]);

    const parStatut = Object.fromEntries(statuts.rows.map((r) => [r.statut, r.n]));
    const s = delai.rows[0];
    return res.json({
      success: true,
      genere_le: new Date().toISOString(),
      dossiers: {
        RECU: 0, EN_INSTRUCTION: 0, A_SIGNER: 0, SIGNE: 0, DELIVRE: 0, REJETE: 0, ...parStatut,
      },
      pour_moi: perso.rows[0],
      controle_209: Object.fromEntries(controles.rows.map((r) => [r.resultat, r.n])),
      actes: actes.rows[0],
      actes_repris: repris.rows[0],
      delai_median_heures: s.secondes == null ? null : Math.round((Number(s.secondes) / 3600) * 10) / 10,
      delai_base: s.n,
      recus_par_jour: parJour.rows,
      activite: activite.rows,
      evenements: file.rows[0],
      agents: agents.rows,
    });
  } catch (err) {
    console.error('[mairie] tableau de bord :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};
