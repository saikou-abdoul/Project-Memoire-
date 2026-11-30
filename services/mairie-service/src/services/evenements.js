// ══════════════════════════════════════════════════════════════
// LA FILE DES ÉVÉNEMENTS VERS LE GUICHET (patron « outbox »)
//
// Informer le guichet et changer l'état d'un dossier sont deux écritures
// sur deux systèmes. Les faire l'une après l'autre laisse une fenêtre où
// l'une a eu lieu et pas l'autre : le dossier est signé, le guichet n'en
// sait rien — ou l'inverse. On écrit donc l'événement ICI, dans la même
// transaction que le changement d'état (enfiler), et un distributeur
// l'envoie ensuite, puis le renvoie jusqu'à accusé de réception.
//
// Trois propriétés, et chacune a sa raison :
//   • rien ne se perd       — l'événement est en base avant d'être envoyé ;
//   • rien ne double        — le guichet reconnaît un événement déjà reçu à
//                              son identifiant, et n'en rejoue pas l'effet ;
//   • rien ne se dépasse    — pour un même dossier, un événement n'est pas
//                              envoyé tant que le précédent attend : le
//                              guichet ne peut pas apprendre la délivrance
//                              avant la réception.
// ══════════════════════════════════════════════════════════════
const db = require('../config/database');
const { cle, entetes } = require('./signature');

const URL_GUICHET = process.env.GUICHET_EVENEMENTS_URL
  || 'http://demandes-service:3002/api/demandes/partenaires/mairie/evenements';
const INTERVALLE_MS = Number(process.env.EVENEMENTS_INTERVALLE_MS || 3000);
const DELAI_MAX_S = 600;   // dix minutes entre deux essais, au plus
// Au-delà, l'événement est abandonné : à dix minutes d'intervalle, trente
// essais couvrent plusieurs heures d'indisponibilité du guichet.
const ESSAIS_MAX = Number(process.env.EVENEMENTS_ESSAIS_MAX || 30);
// Refus DÉFINITIFS : le guichet a lu l'événement et le rejette pour ce qu'il
// est. 401 n'en est pas — c'est une clé mal configurée, qui se corrige ;
// 404 non plus — la demande peut ne pas être encore visible.
const REFUS_DEFINITIFS = [400, 422];

/** Écrire un événement — dans la transaction de l'appelant, toujours. */
async function enfiler(client, dossierId, type, charge = {}) {
  await client.query(
    'INSERT INTO evenement_sortant (dossier_id, type, charge) VALUES ($1, $2, $3)',
    [dossierId, type, JSON.stringify(charge)]);
}

// On « réserve » les événements à envoyer en repoussant leur prochain essai
// d'une minute : si deux distributeurs tournaient à la fois, le second ne
// prendrait pas ce que le premier est en train d'envoyer (SKIP LOCKED), et
// un distributeur arrêté en plein envoi rend ses événements à l'échéance.
const RESERVER = `
  UPDATE evenement_sortant e
     SET prochain_essai = NOW() + INTERVAL '60 seconds'
   WHERE e.id IN (
     SELECT s.id FROM evenement_sortant s
      WHERE s.envoye_le IS NULL AND s.abandonne_le IS NULL AND s.prochain_essai <= NOW()
        AND NOT EXISTS (
          SELECT 1 FROM evenement_sortant p
           WHERE p.dossier_id = s.dossier_id AND p.envoye_le IS NULL
             AND p.cree_le < s.cree_le)
      ORDER BY s.cree_le
      FOR UPDATE SKIP LOCKED
      LIMIT 10)
  RETURNING e.*, (SELECT reference_guichet FROM dossier d WHERE d.id = e.dossier_id) AS reference_guichet`;

async function envoyer(evt, secret) {
  const corps = JSON.stringify({
    id_evenement: evt.id,
    reference_guichet: evt.reference_guichet,
    evenement: evt.type,
    emis_le: evt.cree_le,
    ...evt.charge,
  });
  const chemin = new URL(URL_GUICHET).pathname;
  const reponse = await fetch(URL_GUICHET, {
    method: 'POST',
    headers: entetes(secret, 'mairie', 'POST', chemin, corps, { 'X-Evenement-Id': evt.id }),
    body: corps,
    signal: AbortSignal.timeout(10000),
  });
  if (!reponse.ok) {
    const texte = await reponse.text().catch(() => '');
    const err = new Error(`HTTP ${reponse.status} ${texte.slice(0, 300)}`);
    err.status = reponse.status;
    throw err;
  }
}

let enCours = false;
async function distribuer() {
  if (enCours) return;
  const secret = cle('CLE_MAIRIE_VERS_GUICHET');
  if (!secret) return;
  enCours = true;
  try {
    const { rows } = await db.query(RESERVER);
    for (const evt of rows) {
      try {
        await envoyer(evt, secret);
        await db.transaction(async (client) => {
          await client.query(
            `UPDATE evenement_sortant
                SET envoye_le = NOW(), tentatives = tentatives + 1, derniere_erreur = NULL
              WHERE id = $1`, [evt.id]);
          // L'acte n'est DÉLIVRÉ que lorsque le guichet l'a reçu : signé, il
          // n'est encore qu'en chemin. C'est l'accusé de réception qui fait
          // passer le dossier à son état final.
          if (evt.type === 'DELIVRE') {
            const { rowCount } = await client.query(
              `UPDATE dossier SET statut = 'DELIVRE', maj_le = NOW()
                WHERE id = $1 AND statut = 'SIGNE'`, [evt.dossier_id]);
            if (rowCount) {
              await client.query(
                `INSERT INTO historique_dossier (dossier_id, action, commentaire)
                 VALUES ($1, 'DELIVRE', 'acte reçu par le guichet')`, [evt.dossier_id]);
            }
          }
        });
      } catch (err) {
        if (REFUS_DEFINITIFS.includes(err.status) || evt.tentatives + 1 >= ESSAIS_MAX) {
          await db.query(
            `UPDATE evenement_sortant
                SET tentatives = tentatives + 1, derniere_erreur = $2, abandonne_le = NOW()
              WHERE id = $1`, [evt.id, err.message.slice(0, 1000)]);
          console.error(`[mairie] événement ${evt.type} (${evt.reference_guichet}) ABANDONNÉ : ${err.message}`);
          continue;
        }
        // Attente doublée à chaque échec — 5 s, 10 s, 20 s… — jusqu'à dix
        // minutes. Un guichet arrêté une heure ne reçoit pas des milliers
        // de relances à son retour.
        await db.query(
          `UPDATE evenement_sortant
              SET tentatives = tentatives + 1,
                  derniere_erreur = $2,
                  prochain_essai = NOW() + make_interval(secs => LEAST(5 * power(2, tentatives), $3))
            WHERE id = $1`, [evt.id, err.message.slice(0, 500), DELAI_MAX_S]);
        console.warn(`[mairie] événement ${evt.type} (${evt.reference_guichet}) non remis : ${err.message}`);
      }
    }
  } catch (err) {
    console.error('[mairie] distributeur d\'événements :', err.message);
  } finally {
    enCours = false;
  }
}

function demarrer() {
  if (!cle('CLE_MAIRIE_VERS_GUICHET')) {
    console.warn('[mairie] CLE_MAIRIE_VERS_GUICHET absente — les événements restent en file, '
               + 'aucun n\'est envoyé au guichet tant qu\'elle n\'est pas définie.');
  }
  setInterval(distribuer, INTERVALLE_MS).unref();
}

module.exports = { enfiler, distribuer, demarrer };
