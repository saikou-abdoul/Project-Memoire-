const { v4: uuidv4 }              = require('uuid');
const axios                        = require('axios');
const db                           = require('../config/database');
const ragService                   = require('../services/rag.service');

function generateNumeroSuivi() {
  const now    = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `GU${now}${random}`;
}

const { notifier } = require('../services/notification.client');
const transmission = require('../services/transmission');
const partenairesRegistre = require('../services/partenaires.registre');
const { montantDepuisCout } = require('../services/paiement.service');

// ── CATALOGUE DES SERVICES ────────────────────────────────────

/**
 * Fait signer par l'État l'attestation correspondant à un dossier validé.
 *
 * La clé ne quitte jamais l'auth-service : ce service-ci décrit ce qu'il
 * faut attester, l'autre le signe. L'échec n'interrompt pas la validation —
 * le dossier est validé, le PDF existe, et l'attestation pourra être
 * réémise. Faire échouer une validation administrative parce qu'une
 * signature numérique n'a pas abouti serait disproportionné.
 */
// La qualité du signataire, telle qu'elle s'imprime. Elle dit ce qu'il EST,
// d'après son compte, et non ce que le document voudrait qu'il soit : si un
// agent d'un ministère délivre un document relevant d'une autre autorité,
// l'acte doit le montrer plutôt que le masquer.
function qualiteDuSignataire({ role, ministere }) {
  if (role === 'ADMIN') return 'Administrateur';
  if (ministere === 'Mairie') return "Agent de l'état civil - Mairie";
  return ministere ? `Agent - ${ministere}` : 'Agent';
}

async function emettreAttestation(info, agent = null) {
  const secret = process.env.SERVICE_SECRET;
  if (!secret) {
    console.warn('[document] SERVICE_SECRET absent — attestation non émise');
    return null;
  }
  try {
    const axios = require('axios');
    const base = process.env.AUTH_SERVICE_URL || 'http://auth-service:3001';
    const { data } = await axios.post(`${base}/api/auth/interne/documents`, {
      uin:          info.uin,
      code_service: info.service_code,
      ministere:    info.ministere,
      numero_suivi: info.numero_suivi,
      dossier:      info.metadata || {},
      // Qui délivre : il entre dans l'attestation signée (Code civil,
      // art. 191 — la copie est « revêtue de la signature de l'autorité qui
      // l'a délivrée »). Tiré de la session de l'agent, jamais du dossier.
      delivre_par:  agent && agent.nom
        ? { nom: agent.nom, prenom: agent.prenom || undefined,
            qualite: qualiteDuSignataire(agent) }
        : null,
    }, { headers: { 'x-service-secret': secret }, timeout: 20000 });

    console.log(`[document] ${data.type} signé pour ${info.uin}`);
    return data;
  } catch (err) {
    console.error('[document] émission échouée :',
                  err.response?.data?.message || err.message);
    return null;
  }
}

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
      'SELECT id, libelle, code, cout FROM types_services WHERE id = $1 AND actif = true',
      [type_service_id]
    );
    if (!svc.length) return res.status(404).json({ success: false, message: 'Service introuvable' });

    // Un service payant ne se dépose pas sans un paiement déjà fait —
    // jamais l'inverse, qui laisserait une demande réclamer un paiement
    // après coup. Le paiement se vérifie ici, pas au catalogue : c'est le
    // montant au moment du paiement qui compte, pas celui affiché
    // aujourd'hui si le tarif a changé depuis.
    const montantDu = montantDepuisCout(svc[0].cout);
    let paiement_id = null;
    if (montantDu) {
      const refPaiement = req.body.paiement_id;
      const { rows: pay } = await db.query(
        `SELECT paiements.id, paiements.type_service_id, demandes.id AS demande_liee
           FROM paiements LEFT JOIN demandes ON demandes.paiement_id = paiements.id
          WHERE paiements.id = $1 AND paiements.citoyen_id = $2 AND paiements.statut = 'REUSSI'`,
        [refPaiement, citoyen_id]);
      if (!pay.length) {
        return res.status(402).json({ success: false, message: `Paiement requis (${svc[0].cout}) avant de déposer cette demande` });
      }
      if (pay[0].type_service_id !== type_service_id) {
        return res.status(402).json({ success: false, message: 'Ce paiement ne correspond pas au service demandé' });
      }
      if (pay[0].demande_liee) {
        return res.status(409).json({ success: false, message: 'Ce paiement a déjà été utilisé pour une autre demande' });
      }
      paiement_id = pay[0].id;
    }

    // Cinq services relèvent de la mairie. Ce qu'il leur faut, le guichet
    // le vérifie dès le dépôt : pour une copie, pour qui et à quel titre
    // (Code civil, art. 209) ; pour une déclaration de naissance ou de
    // résidence, l'identité déclarée (et le délai légal, art. 103, pour la
    // naissance) — toujours pour soi-même, jamais pour un tiers ; pour une
    // déclaration de décès, les deux à la fois (art. 209 ET un délai de
    // trois jours, Code civil) ; pour une déclaration de mariage, le rôle du
    // déposant et l'UIN de son conjoint — pas d'art. 209 ici, personne ne
    // demande copie de l'acte d'autrui.
    const pourMairie = ['ACTE_NAISSANCE', 'DECLARATION_NAISSANCE', 'DECLARATION_DECES', 'DECLARATION_MARIAGE',
      'ATTESTATION_RES'].includes(svc[0].code);
    if (pourMairie) {
      let pret;
      if (svc[0].code === 'DECLARATION_NAISSANCE') {
        pret = transmission.preparerDeclaration(metadata);
      } else if (svc[0].code === 'ATTESTATION_RES') {
        pret = transmission.preparerDeclarationResidence(metadata);
      } else {
        // Les deux autres ont tous besoin de l'UIN du citoyen connecté —
        // pour ACTE_NAISSANCE, le cas « Moi-même » ; pour DECLARATION_DECES,
        // s'assurer qu'il ne déclare pas son propre décès ; pour
        // DECLARATION_MARIAGE, s'assurer qu'il ne s'indique pas lui-même
        // comme son propre conjoint.
        const { rows: moi } = await db.query('SELECT uin FROM citoyens WHERE id = $1', [citoyen_id]);
        pret = svc[0].code === 'ACTE_NAISSANCE' ? transmission.preparer(metadata, moi[0]?.uin)
          : svc[0].code === 'DECLARATION_DECES' ? transmission.preparerDeclarationDeces(metadata, moi[0]?.uin)
          : transmission.preparerDeclarationMariage(metadata, moi[0]?.uin);
      }
      if (pret.erreur) return res.status(422).json({ success: false, message: pret.erreur });
      metadata.mairie = pret.mairie;
    }

    // Le permis de conduire relève du ministère des Transports (centre
    // SIGPC), une autre autorité que la mairie : sa préparation va dans
    // metadata.transport, pas metadata.mairie.
    const pourTransport = svc[0].code === 'PERMIS_CONDUIRE';
    if (pourTransport) {
      const pret = transmission.preparerDemandePermis(metadata);
      if (pret.erreur) return res.status(422).json({ success: false, message: pret.erreur });
      metadata.transport = pret.transport;
    }

    const numero_suivi = generateNumeroSuivi();
    const { rows } = await db.query(
      `INSERT INTO demandes (numero_suivi, citoyen_id, type_service_id, statut, metadata, paiement_id)
       VALUES ($1, $2, $3, 'EN_ATTENTE', $4, $5)
       RETURNING *`,
      [numero_suivi, citoyen_id, type_service_id, JSON.stringify(metadata), paiement_id]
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

    // Transmise dans la foulée si une autorité partenaire l'instruit ; si
    // elle ne répond pas, le transmetteur reprendra la demande à son
    // prochain passage.
    if (await partenairesRegistre.pourService(svc[0].code)) transmission.transmettre(demande.id).catch(() => {});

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
              ts.mode_retrait,
              -- Le parcours de la demande, pour le tableau de bord du
              -- citoyen. Sans l'agent (son identité ne regarde pas le
              -- citoyen) et sans le refus technique d'un acte par le
              -- vérificateur, qui est un incident interne et non une étape.
              COALESCE((
                SELECT json_agg(json_build_object(
                         'action', h.action, 'commentaire', h.commentaire, 'le', h.created_at)
                       ORDER BY h.created_at)
                  FROM historique_demandes h
                 WHERE h.demande_id = d.id AND h.action <> 'MAIRIE_ACTE_REFUSE'
              ), '[]'::json) AS historique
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
      `SELECT d.document_final, d.numero_suivi, ts.libelle AS service,
              ts.ministere, ts.code AS service_code
       FROM demandes d
       JOIN types_services ts ON d.type_service_id = ts.id
       WHERE d.id = $1 AND d.citoyen_id = $2 AND d.statut = 'VALIDE'`,
      [id, citoyen_id]
    );

    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Document introuvable ou demande non validée' });
    }

    const doc = rows[0].document_final;
    if (!doc?.credential_id) {
      return res.status(404).json({ success: false,
        message: 'Document numérique non disponible - retrait en guichet requis' });
    }

    // Le citoyen reçoit un PDF : un document se présente, se range et
    // s'imprime. L'attestation signée y est portée deux fois — dans le QR,
    // pour le papier ; en pièce jointe, pour le fichier. Rendre le JSON seul
    // donnait une preuve que personne ne sait présenter à un guichet.
    const { rows: vc } = await db.query(
      `SELECT type_vc, attributs, emetteur, emetteur_did, vc_jwt, vc_jsonld,
              date_emission, date_expiration, index_statut, signature_image
         FROM verifiable_credentials WHERE id = $1`,
      [doc.credential_id]
    );
    if (!vc.length) {
      return res.status(404).json({ success: false, message: 'Attestation introuvable' });
    }

    let qrData = null;
    try {
      qrData = require('@mosip/pixelpass').generateQRData(contenuDuCode(vc[0]));
    } catch (err) {
      console.error('[document] compression du QR impossible :', err.message);
    }

    // La même empreinte que la page web (acte()) : le condensé SHA-256 de la
    // signature réelle, pas un numéro inventé pour le PDF.
    const preuve = vc[0].vc_jsonld?.proof?.jws
                || vc[0].vc_jsonld?.proof?.proofValue
                || String(vc[0].vc_jwt || '').split('.')[2]
                || null;
    const empreinte = preuve
      ? require('crypto').createHash('sha256').update(preuve).digest('hex').toUpperCase()
      : null;

    // L'acte de naissance, de décès, de mariage et l'attestation de
    // résidence ont chacun leur forme propre ; les autres documents —
    // titres, attestations génériques — reprennent la composition générique
    // de DocumentPage. C'est le DOCUMENT DÉLIVRÉ (type_vc) qui décide, pas
    // le service demandé.
    const { genererActeNaissance, genererActeDeces, genererActeMariage, genererAttestationResidence,
            genererPermisConduire, genererDocument } = require('../services/acte.pdf.service');
    const generer = vc[0].type_vc === 'ActeNaissance' ? genererActeNaissance
      : vc[0].type_vc === 'ActeDeces' ? genererActeDeces
      : vc[0].type_vc === 'ActeMariage' ? genererActeMariage
      : vc[0].type_vc === 'AttestationResidence' ? genererAttestationResidence
      : vc[0].type_vc === 'PermisConduire' ? genererPermisConduire
      : genererDocument;
    const pdf = await generer({
      type:         vc[0].type_vc,
      service:      rows[0].service,
      ministere:    rows[0].ministere,
      expire_le:    vc[0].date_expiration,
      numero_suivi: rows[0].numero_suivi,
      delivre_le:   vc[0].date_emission,
      emetteur:     vc[0].emetteur_did,
      // L'autorité en clair (« Mairie de Conakry — service de l'état
      // civil ») — le DID sert de signature imprimée, pas de nom pour le
      // sceau : c'est ce que <Sceau autorite={...}> lit déjà côté web.
      autorite:     vc[0].emetteur,
      empreinte,
      signatureImage: vc[0].signature_image,
      attributs:    vc[0].attributs,
      credential:   vc[0].vc_jwt,
      qrData,
    });

    const nomAscii = (doc.nom_original || 'acte.pdf')
      .replace(/\.jsonld$/, '.pdf')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    res.setHeader('Content-Disposition',
      `attachment; filename="${nomAscii}"`);
    res.type('application/pdf');
    return res.send(pdf);
  } catch (err) {
    console.error('[telechargerDocument]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// Ce que porte le code QR imprimé. Le jumeau JSON-LD quand il existe : c'est
// le seul format que vérifie Inji Verify — un JWT lui fait répondre INVALID,
// quelle que soit la validité de la signature — et, compressé, il est aussi
// le plus court. Le JWT sinon : les documents délivrés avant l'émission
// JSON-LD n'en ont pas.
function contenuDuCode(vc) {
  return vc.vc_jsonld ? JSON.stringify(vc.vc_jsonld) : vc.vc_jwt;
}

// ── L'ACTE, TEL QU'IL S'IMPRIME (citoyen) ────────────────────
// Rend le contenu de l'attestation et le code qui la porte. La mise en page
// est faite par le navigateur : un acte doit pouvoir s'imprimer, et une
// page HTML s'imprime mieux qu'un PDF fabriqué à l'aveugle côté serveur.
//
// Le code contient l'attestation ELLE-MÊME, compressée — non un lien vers
// elle. Un lien exigerait que le vérificateur puisse joindre l'État, ce qui
// annulerait la propriété qu'on cherche à démontrer : ici, le papier porte
// sa propre preuve, et se vérifie hors ligne.
exports.acte = async (req, res) => {
  const { id } = req.params;

  try {
    const { rows } = await db.query(
      `SELECT d.document_final, d.numero_suivi, d.date_traitement,
              ts.libelle AS service, ts.ministere, ts.code AS service_code
         FROM demandes d
         JOIN types_services ts ON ts.id = d.type_service_id
        WHERE d.id = $1 AND d.citoyen_id = $2 AND d.statut = 'VALIDE'`,
      [id, req.user.id]);

    if (!rows.length) {
      return res.status(404).json({ success: false,
        message: 'Document introuvable ou demande non validée' });
    }
    const info = rows[0];
    const credId = info.document_final?.credential_id;
    if (!credId) {
      return res.status(404).json({ success: false,
        message: 'Aucune attestation attachée à cette demande' });
    }

    const { rows: vc } = await db.query(
      `SELECT type_vc, attributs, emetteur, emetteur_did, vc_jwt, vc_jsonld,
              date_emission, date_expiration, index_statut, revoque_le, signature_image
         FROM verifiable_credentials WHERE id = $1`, [credId]);
    if (!vc.length) {
      return res.status(404).json({ success: false, message: 'Attestation introuvable' });
    }

    // Compression PixelPass, celle de l'écosystème MOSIP. Sans elle, le code
    // atteindrait 149 modules de côté et deviendrait illisible sur une
    // photocopie. Le contenu compressé est choisi par contenuDuCode().
    let qr = null;
    try {
      const pixelpass = require('@mosip/pixelpass');
      const { toDataURL } = require('qrcode');
      qr = await toDataURL(pixelpass.generateQRData(contenuDuCode(vc[0])),
                           { errorCorrectionLevel: 'M', margin: 1, width: 900 });
    } catch (err) {
      console.error('[acte] QR indisponible :', err.message);
    }

    // L'empreinte de la signature, telle qu'elle s'imprime sous le nom du
    // signataire. Ce n'est pas un ornement : c'est le condensé SHA-256 de la
    // signature réelle de l'attestation — la preuve JSON-LD si elle existe,
    // sinon celle du JWT. Quiconque lit le code peut la recalculer et la
    // comparer à ce qui est imprimé ; une empreinte inventée ne tiendrait pas.
    const preuve = vc[0].vc_jsonld?.proof?.jws
                || vc[0].vc_jsonld?.proof?.proofValue
                || String(vc[0].vc_jwt || '').split('.')[2]
                || null;
    const empreinte = preuve
      ? require('crypto').createHash('sha256').update(preuve).digest('hex').toUpperCase()
      : null;

    return res.json({
      success: true,
      acte: {
        // L'autorité qui a signé, en clair : la mairie pour l'état civil,
        // l'État pour les titres nationaux.
        autorite:   vc[0].emetteur,
        empreinte,
        // L'identifiant de l'attestation : c'est lui que la page transmet
        // pour demander une offre, quand le citoyen veut ranger ce document
        // dans son portefeuille.
        credential_id: credId,
        type:        vc[0].type_vc,
        numero_suivi: info.numero_suivi,
        service:     info.service,
        ministere:   info.ministere,
        delivre_le:  vc[0].date_emission,
        expire_le:   vc[0].date_expiration,
        emetteur:    vc[0].emetteur_did,
        revoque:     !!vc[0].revoque_le,
        attributs:   vc[0].attributs,
        // Agrément visuel, jamais couvert par la signature (voir migration
        // 016_signature_officier.sql) — absente pour les actes signés avant
        // que l'officier ne l'ait déposée.
        signature_image: vc[0].signature_image || null,
        qr,
      },
    });
  } catch (err) {
    console.error('[acte]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── FILIATION D'UN ACTE DE NAISSANCE (agent) ─────────────────
// L'agent la saisit ici parce que c'est lui qui reçoit la demande, mais
// elle part au REGISTRE : l'état civil ne lui appartient pas. Conserver une
// copie côté guichet produirait deux vérités, dont une sans autorité.
exports.filiationDemande = async (req, res) => {
  const { id } = req.params;
  const { role, ministere } = req.user;

  try {
    const { rows } = await db.query(
      `SELECT c.uin, ts.code AS service_code, ts.ministere
         FROM demandes d
         JOIN citoyens c        ON c.id = d.citoyen_id
         JOIN types_services ts ON ts.id = d.type_service_id
        WHERE d.id = $1`, [id]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Demande introuvable' });
    }
    const info = rows[0];

    if (role === 'AGENT' && ministere && info.ministere !== ministere) {
      return res.status(403).json({ success: false,
        message: 'Cette demande ne relève pas de votre ministère' });
    }

    const registre = require('../services/registre.service');
    const resultat = await registre.poserFiliation(info.uin, req.body || {});

    console.log(`[filiation] ${info.uin} — ${(resultat.roles || []).join(', ')}`);
    return res.json({ success: true, ...resultat });
  } catch (err) {
    console.error('[filiationDemande]', err.message);
    return res.status(502).json({ success: false,
      message: `Le registre a refusé la filiation : ${err.message}` });
  }
};

// La filiation déjà connue du registre, pour préremplir l'écran de l'agent
// plutôt que de lui faire ressaisir ce qui existe.
exports.lireFiliationDemande = async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT c.uin, ts.code AS service_code, ts.libelle AS service
         FROM demandes d
         JOIN citoyens c        ON c.id = d.citoyen_id
         JOIN types_services ts ON ts.id = d.type_service_id
        WHERE d.id = $1`, [req.params.id]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Demande introuvable' });
    }
    const contexte = { service_code: rows[0].service_code, service: rows[0].service };

    const registre = require('../services/registre.service');
    const identite = await registre.identiteParUin(rows[0].uin);
    if (!identite) {
      return res.json({ success: true, ...contexte, identite: null, filiation: [] });
    }
    // Le portrait n'a rien à faire dans un écran de saisie de filiation.
    delete identite.portrait;
    return res.json({ success: true, ...contexte, identite,
                      filiation: identite.filiation || [] });
  } catch (err) {
    console.error('[lireFiliationDemande]', err.message);
    return res.status(502).json({ success: false, message: 'Registre injoignable' });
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
              ts.libelle AS service_libelle, ts.ministere, ts.code AS service_code,
              ts.mode_retrait, ts.validite,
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

    // Une démarche confiée à une autorité partenaire (registre) ne se
    // valide pas ici : le partenaire instruit, signe, et c'est son événement
    // qui fait passer la demande à « validée ». Un agent du guichet qui
    // validerait délivrerait une demande sans document ; un rejet, lui,
    // contredirait une instruction en cours ailleurs.
    const partenaire = await partenairesRegistre.pourService(info.service_code);
    if (partenaire) {
      return res.status(409).json({ success: false,
        message: `Ce dossier est instruit et délivré par ${partenaire.libelle}, pas au guichet` });
    }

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
        // Le document délivré EST l'attestation signée. Il n'y a plus de PDF
        // à côté d'elle : un PDF se photocopie et se retouche, et son cachet
        // ne prouve rien qu'un œil puisse contrôler. L'attestation, elle, se
        // vérifie cryptographiquement — c'est le document, pas son double.
        const attestation = await emettreAttestation(info, {
          nom: info.agent_nom_db, prenom: info.agent_prenom_db, role, ministere,
        });

        if (attestation) {
          // Le nom porte le titre du DOCUMENT, non l'intitulé du service :
          // le citoyen reçoit un « Acte de naissance », il a demandé un
          // « Certificat de naissance ». Et l'extension dit .pdf, parce que
          // c'est un PDF — le nom annonçait un format que le fichier
          // n'avait plus depuis qu'il porte la mise en page.
          const titre = (attestation.titre || info.service_libelle)
            .replace(/\s+/g, '-');
          documentFinal = {
            nom_original:  `${titre}_${info.numero_suivi}.pdf`,
            type_mime:     'application/pdf',
            genere:        true,
            // Ce qui remplace le nom de fichier : le document ne dort pas
            // sur un disque, il est en base, signé.
            credential_id: attestation.credential_id,
            type_vc:       attestation.type,
            numero:        attestation.numero_document,
            delivre_le:    new Date().toISOString(),
          };
        } else {
          console.error('[document] attestation non émise — dossier validé sans document');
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
              ts.libelle AS service, ts.ministere, ts.code AS service_code,
              p.code AS partenaire_code, p.libelle AS partenaire_libelle,
              c.nom, c.prenom, c.telephone
       FROM demandes d
       JOIN types_services ts ON d.type_service_id = ts.id
       LEFT JOIN partenaires p ON p.id = ts.partenaire_id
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
              p.code AS partenaire_code, p.libelle AS partenaire_libelle,
              c.nom, c.prenom, c.telephone, c.email, c.uin,
              u.nom AS agent_nom, u.prenom AS agent_prenom, u.email AS agent_email
       FROM demandes d
       JOIN types_services ts ON d.type_service_id = ts.id
       LEFT JOIN partenaires p ON p.id = ts.partenaire_id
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
/**
 * Où en sont les demandes d'acte de naissance confiées à la mairie. Des
 * comptes et des dates — le détail d'un dossier en instruction est à la
 * mairie, pas ici.
 */
async function etatPartenariatMairie() {
  const DID = `did:web:${process.env.DID_WEB_DOMAINE || 'gudustech.com'}:mairie-conakry`;
  const [demandes, actes, refus, evenements, joignable] = await Promise.all([
    db.query(
      `SELECT COUNT(*) FILTER (WHERE d.statut = 'EN_ATTENTE')::int AS a_transmettre,
              COUNT(*) FILTER (WHERE d.statut = 'TRANSMISE')::int  AS transmises,
              COUNT(*) FILTER (WHERE d.statut = 'EN_COURS')::int   AS en_instruction,
              COUNT(*) FILTER (WHERE d.statut = 'VALIDE')::int     AS delivrees,
              COUNT(*) FILTER (WHERE d.statut = 'REJETE')::int     AS rejetees
         FROM demandes d JOIN types_services ts ON ts.id = d.type_service_id
        WHERE ts.code = 'ACTE_NAISSANCE' AND d.metadata ? 'mairie'`),
    db.query(
      `SELECT COUNT(*)::int AS recus, COUNT(revoque_le)::int AS revoques
         FROM verifiable_credentials WHERE emetteur_did = $1 AND index_statut >= 65536`, [DID]),
    // Les actes que le guichet a REFUSÉS à la vérification : c'est l'alerte
    // la plus grave du partenariat — un acte invalide porté par un message
    // authentique.
    db.query(`SELECT COUNT(*)::int AS n FROM historique_demandes WHERE action = 'MAIRIE_ACTE_REFUSE'`),
    db.query(
      `SELECT reference, type, recu_le FROM evenement_partenaire_recu
        WHERE partenaire = 'MAIRIE' ORDER BY recu_le DESC LIMIT 6`),
    fetch(`${(process.env.MAIRIE_API_URL || 'http://mairie-service:3006/api/mairie')}/health`,
          { signal: AbortSignal.timeout(3000) })
      .then((r) => r.ok).catch(() => false),
  ]);
  return {
    joignable,
    demandes: demandes.rows[0],
    actes: actes.rows[0],
    actes_refuses: refus.rows[0].n,
    derniers_evenements: evenements.rows,
  };
}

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
        COUNT(*) FILTER (WHERE d.statut = 'TRANSMISE')       AS transmise,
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

    // Le partenariat avec la mairie : ce que l'administrateur doit surveiller,
    // et ce qu'un agent du service « Mairie » a besoin de voir.
    const mairie = (role === 'ADMIN' || ministere === 'Mairie') ? await etatPartenariatMairie() : null;

    return res.json({
      success: true,
      global:     globalRows[0],
      parService,
      parJour,
      ministere:  agentFilter ? ministere : null,
      mairie,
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
      emetteur:      'Guichet Unique Administratif - République de Guinée',
      alerte:        sigValide ? null : '⚠️ La signature de ce document ne correspond pas - document potentiellement altéré.',
    });
  } catch (err) {
    console.error('[verifierDocument]', err);
    return res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
};
