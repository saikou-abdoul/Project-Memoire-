// ══════════════════════════════════════════════════════════════
// LES ÉCHANGES AVEC LES AUTORITÉS PARTENAIRES — côté guichet
//
// Une autorité partenaire (mairie, centre SIGPC, ou toute autre inscrite au
// registre) n'a pas de compte au guichet, et n'en a pas besoin. Elle prouve
// qu'elle est l'auteur d'une requête en la signant de sa clé entrante, et
// le guichet vérifie (partenaires.registre.js, refuser).
//
// Deux choses arrivent d'un partenaire :
//   • ses événements — l'état du dossier, puis le document signé ;
//   • ses lectures des pièces que le citoyen a déposées ici.
// Toujours sur ses propres dossiers : ceux des démarches que le registre
// lui confie, jamais ceux d'un autre.
// ══════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const db = require('../config/database');
const registre = require('../services/partenaires.registre');
const { notifier } = require('../services/notification.client');

// RETABLI : un document révoqué par erreur, que son autorité rétablit.
const EVENEMENTS = ['RECU', 'EN_INSTRUCTION', 'A_SIGNER', 'DELIVRE', 'REJETE', 'REVOQUE', 'RETABLI'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UPLOADS = path.join(__dirname, '../../uploads');

// Le nom du fichier remis au citoyen, d'après le type du document
const NOMS_FICHIERS = {
  ActeNaissance: 'Acte-de-naissance',
  ActeDeces: 'Acte-de-deces',
  ActeMariage: 'Acte-de-mariage',
  AttestationResidence: 'Attestation-de-residence',
  PermisConduire: 'Permis-de-conduire',
};

/**
 * Le document remis est-il bien un document de CE partenaire, sur la bonne
 * personne ? Le message est authentifié — il vient du partenaire ; cela ne
 * prouve rien du document qu'il porte. La vérification est faite par le
 * service d'authentification, qui détient le vérificateur (Veramo) et les
 * vocabulaires.
 */
async function verifierDocument(partenaire, attestation, uinAttendu) {
  const base = process.env.AUTH_SERVICE_URL || 'http://auth-service:3001';
  const { data } = await axios.post(`${base}/api/auth/interne/actes-partenaire/verifier`, {
    vc_jsonld: attestation?.vc_jsonld, vc_jwt: attestation?.vc_jwt,
    index_statut: attestation?.index_statut, uin_attendu: uinAttendu,
    did_attendu: registre.did(partenaire), types_attendus: partenaire.types_documents,
  }, { headers: { 'x-service-secret': process.env.SERVICE_SECRET || '' }, timeout: 30000 });
  return data;
}

async function historique(client, demandeId, action, commentaire) {
  await client.query(
    `INSERT INTO historique_demandes (demande_id, agent_id, action, commentaire) VALUES ($1, NULL, $2, $3)`,
    [demandeId, action, commentaire]);
}

/**
 * La demande, si elle relève bien de ce partenaire. Un partenaire ne parle
 * que de ses propres dossiers : la clé de la mairie ne doit rien pouvoir
 * dire d'un permis de conduire.
 */
const DEMANDE_DU_PARTENAIRE = `
  SELECT d.id, d.statut, d.citoyen_id, d.numero_suivi, d.metadata, c.uin AS uin_demandeur,
         ts.libelle AS service, ts.partenaire_id
    FROM demandes d
    JOIN types_services ts ON ts.id = d.type_service_id
    JOIN citoyens c        ON c.id = d.citoyen_id
   WHERE d.numero_suivi = $1`;

// ─── Les événements ──────────────────────────────────────────────────

exports.recevoirEvenement = async (req, res) => {
  // 1. Qui parle — la signature, avant même de lire le contenu.
  const { refuse, partenaire: p } = await registre.refuser(req, res);
  if (refuse) return;

  // 2. Ce qu'il dit.
  const e = req.body || {};
  if (!UUID.test(e.id_evenement || '') || e.id_evenement !== req.headers['x-evenement-id']) {
    return res.status(422).json({ success: false, message: 'Identifiant d\'événement invalide' });
  }
  if (!EVENEMENTS.includes(e.evenement) || !e.reference_guichet) {
    return res.status(422).json({ success: false, message: 'Événement invalide' });
  }

  try {
    // 3. Déjà reçu ? On accuse réception de nouveau, sans rien refaire — et
    //    sans revérifier un document déjà enregistré.
    const { rows: deja } = await db.query(
      'SELECT 1 FROM evenement_partenaire_recu WHERE id_evenement = $1', [e.id_evenement]);
    if (deja.length) return res.json({ success: true, deja_traite: true });

    // 4. Son dossier ? 404 et non 200 : l'événement n'est PAS marqué reçu,
    //    et le partenaire le renverra — la demande peut ne pas être encore
    //    visible. 403 si le dossier en relève d'un autre : refus définitif.
    const { rows: avant } = await db.query(DEMANDE_DU_PARTENAIRE, [e.reference_guichet]);
    if (!avant.length) return res.status(404).json({ success: false, message: 'Demande inconnue du guichet' });
    if (avant[0].partenaire_id !== p.id) {
      console.warn(`[partenaire] « ${p.code} » a parlé du dossier ${e.reference_guichet}, qui n'est pas le sien`);
      return res.status(403).json({ success: false, message: 'Ce dossier ne vous est pas confié' });
    }

    // 5. Le document, s'il y en a un, est vérifié AVANT toute écriture : un
    //    appel réseau ne se fait pas en tenant un verrou.
    let verification = null;
    if (e.evenement === 'DELIVRE') {
      const prepare = avant[0].metadata?.[registre.slug(p)] || {};
      // La personne sur qui porte le document : la personne concernée par
      // la demande (copie d'acte pour un tiers) pour la mairie, le
      // demandeur lui-même pour un permis ou une démarche raccordée.
      const uinAttendu = p.uin_attendu === 'CONCERNE'
        ? (prepare.uin_concerne || null)
        : (prepare.uin_concerne || avant[0].uin_demandeur);
      try {
        verification = await verifierDocument(p, e.attestation, uinAttendu);
      } catch (err) {
        // Vérificateur indisponible : 503, le partenaire renverra. On
        // n'enregistre pas « faute de mieux » — un document non vérifié
        // n'entre pas.
        console.error(`[partenaire] vérification du document de « ${p.code} » impossible :`, err.message);
        return res.status(503).json({ success: false, message: 'Vérification du document momentanément impossible' });
      }
      if (!verification.valide) {
        console.error(`[partenaire] DOCUMENT REFUSÉ (${p.code}, ${e.reference_guichet}) : ${verification.raisons.join(' ; ')}`);
        await db.query(
          `INSERT INTO historique_demandes (demande_id, agent_id, action, commentaire) VALUES ($1, NULL, $2, $3)`,
          [avant[0].id, `${p.code}_ACTE_REFUSE`,
           `document refusé : ${verification.raisons.join(' ; ')}`.slice(0, 1000)]);
        // 422 : refus définitif. Renvoyer le même document n'y changera rien.
        return res.status(422).json({ success: false, message: 'Document refusé', raisons: verification.raisons });
      }
    }

    // 6. Une seule fois, et tout ensemble.
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      const { rows: dem } = await client.query(`${DEMANDE_DU_PARTENAIRE} FOR UPDATE OF d`, [e.reference_guichet]);
      const d = dem[0];

      const { rowCount } = await client.query(
        `INSERT INTO evenement_partenaire_recu (id_evenement, partenaire, reference, type, emis_le)
         VALUES ($1, $2, $3, $4, $5) ON CONFLICT (id_evenement) DO NOTHING`,
        [e.id_evenement, p.code, e.reference_guichet, e.evenement, e.emis_le || null]);
      if (rowCount === 0) {
        await client.query('COMMIT');
        return res.json({ success: true, deja_traite: true });
      }

      const notification = await appliquer(client, p, d, e, verification);
      await client.query('COMMIT');
      if (notification) {
        notifier({ demande_id: d.id, citoyen_id: d.citoyen_id, numero: d.numero_suivi,
                   service: d.service, ...notification });
      }
      return res.json({ success: true });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error(`[partenaire] réception (${p.code}) :`, err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

/**
 * L'effet d'un événement sur la demande. Rend la notification à envoyer au
 * citoyen, ou null. Chaque changement part d'états attendus : un événement
 * tardif ne fait pas revenir en arrière une demande déjà tranchée.
 */
async function appliquer(client, p, d, e, verification) {
  const ouverte = ['TRANSMISE', 'EN_COURS'];
  const action = (suffixe) => `${p.code}_${suffixe}`;
  switch (e.evenement) {
    case 'RECU':
      await historique(client, d.id, action('RECU'), `Dossier reçu par ${p.libelle}`);
      return null;

    case 'EN_INSTRUCTION':
    case 'A_SIGNER': {
      const { rowCount } = await client.query(
        "UPDATE demandes SET statut = 'EN_COURS' WHERE id = $1 AND statut = 'TRANSMISE'", [d.id]);
      await historique(client, d.id, action(e.evenement),
        e.evenement === 'A_SIGNER' ? `Instruit par ${p.libelle}, en attente de signature`
          : e.renvoye ? `Renvoyé en instruction par ${p.libelle}` : `En cours d'instruction : ${p.libelle}`);
      return rowCount ? { canal: 'SMS', type: 'EN_COURS' } : null;
    }

    case 'REJETE': {
      const motif = String(e.motif || `Rejeté par ${p.libelle}`).slice(0, 500);
      const { rowCount } = await client.query(
        `UPDATE demandes SET statut = 'REJETE', motif_rejet = $2, date_traitement = NOW()
          WHERE id = $1 AND statut = ANY($3)`, [d.id, motif, ouverte]);
      await historique(client, d.id, action('REJETE'), motif);
      return rowCount ? { canal: 'SMS', type: 'REJETE', motif } : null;
    }

    case 'DELIVRE': {
      const a = e.attestation;
      const ld = a.vc_jsonld;
      const preuve = ld.proof?.jws || ld.proof?.proofValue || '';
      // Le type réel du document — naissance, décès, mariage, permis… — et
      // non une valeur figée : une même autorité en délivre plusieurs.
      const typeDocument = (ld.type || []).find((t) => t !== 'VerifiableCredential') || 'Document';
      const nomFichier = NOMS_FICHIERS[typeDocument] || typeDocument;
      const { rows: vc } = await client.query(
        `INSERT INTO verifiable_credentials
           (citoyen_id, type_vc, emetteur, attributs, date_emission, date_expiration,
            statut, signature, vc_jwt, emetteur_did, index_statut, vc_jsonld, signature_image)
         VALUES ($1, $2, $3, $4::jsonb, $5, $6, 'ACTIF', $7, $8, $9, $10, $11::jsonb, $12)
         RETURNING id`,
        // Détenu par le DEMANDEUR — le parent pour l'acte de son enfant, le
        // proche pour l'acte de décès — mais portant sur la personne
        // concernée : c'est ce que disent les mentions. La signature
        // manuscrite voyage à côté de l'attestation, jamais dedans : image
        // décorative, pas donnée couverte par la signature.
        [d.citoyen_id, typeDocument, p.libelle, JSON.stringify(ld.credentialSubject), ld.issuanceDate,
         ld.expirationDate || null, `EdDSA:${String(preuve).slice(-40)}`, a.vc_jwt, verification.emetteur,
         Number(a.index_statut), JSON.stringify(ld), a.signature_image || null]);
      const document = {
        nom_original: `${nomFichier}_${d.numero_suivi}.pdf`,
        type_mime: 'application/pdf',
        genere: true,
        credential_id: vc[0].id,
        type_vc: typeDocument,
        delivre_le: ld.issuanceDate,
        delivre_par: p.libelle,
      };
      const { rowCount } = await client.query(
        `UPDATE demandes SET statut = 'VALIDE', date_traitement = NOW(), document_final = $2
          WHERE id = $1 AND statut = ANY($3)`, [d.id, JSON.stringify(document), ouverte]);
      await historique(client, d.id, action('DELIVRE'),
        `Document signé par ${p.libelle}, vérifié par le guichet (position ${a.index_statut})`);
      return rowCount ? { canal: 'SMS', type: 'VALIDE', document_dispo: true } : null;
    }

    case 'REVOQUE':
    case 'RETABLI': {
      // L'état qui fait foi est la liste publiée par le partenaire ; ceci
      // aligne ce que le citoyen voit dans son espace.
      const revoque = e.evenement === 'REVOQUE';
      await client.query(
        revoque
          ? `UPDATE verifiable_credentials SET revoque_le = NOW(), motif_revocation = $3, revoque_par = $4
              WHERE emetteur_did = $1 AND index_statut = $2`
          : `UPDATE verifiable_credentials SET revoque_le = NULL, motif_revocation = NULL, revoque_par = NULL
              WHERE emetteur_did = $1 AND index_statut = $2`,
        revoque ? [registre.did(p), Number(e.index_statut), e.motif || null, p.libelle]
                : [registre.did(p), Number(e.index_statut)]);
      await historique(client, d.id, action(e.evenement),
        `${revoque ? 'Document révoqué' : 'Document rétabli'} par ${p.libelle}${e.motif ? ` : ${e.motif}` : ''}`);
      return null;
    }
    default:
      return null;
  }
}

// ─── Les pièces ──────────────────────────────────────────────────────

/**
 * GET /partenaires/:partenaire/pieces/:reference/:fichier — le partenaire
 * lit une pièce du dossier qu'il instruit. Requête signée ; seulement une
 * pièce de CE dossier, qui doit être le sien ; seulement tant qu'il est
 * ouvert. Le partenaire en contrôle ensuite l'empreinte, transmise au dépôt.
 */
exports.piece = async (req, res) => {
  const { refuse, partenaire: p } = await registre.refuser(req, res);
  if (refuse) return;
  try {
    const { rows } = await db.query(DEMANDE_DU_PARTENAIRE, [req.params.reference]);
    const d = rows[0];
    const fichier = path.basename(req.params.fichier);
    const piece = (d?.metadata?.fichiers || []).find((f) => f.nom_stockage === fichier);
    if (!d || !piece || d.partenaire_id !== p.id) {
      return res.status(404).json({ success: false, message: 'Pièce inconnue' });
    }
    if (!['TRANSMISE', 'EN_COURS'].includes(d.statut)) {
      return res.status(403).json({ success: false, message: 'Dossier clos : ses pièces ne se consultent plus' });
    }
    const f = path.join(UPLOADS, fichier);
    if (!fs.existsSync(f)) return res.status(404).json({ success: false, message: 'Pièce introuvable' });
    res.type(piece.type_mime || 'application/octet-stream');
    return res.sendFile(f);
  } catch (err) {
    console.error(`[partenaire] pièce (${p.code}) :`, err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};
