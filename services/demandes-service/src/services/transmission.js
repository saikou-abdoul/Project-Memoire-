// ══════════════════════════════════════════════════════════════
// LA TRANSMISSION DES DEMANDES D'ACTE À LA MAIRIE
//
// Le citoyen dépose au guichet ; la mairie instruit et délivre. Entre les
// deux, la demande est TRANSMISE — et cette transmission doit survivre à
// une mairie arrêtée, à un réseau coupé, à un guichet redémarré au mauvais
// moment.
//
// La demande elle-même tient lieu de file d'attente : une demande d'acte
// « EN_ATTENTE » est une demande à transmettre. Le transmetteur les reprend
// à intervalle régulier, et le dépôt à la mairie est idempotent (même
// référence : même dossier) — le relancer ne crée jamais un second acte.
//
// Rien n'est transmis sans le consentement actif du citoyen au partage avec
// la mairie : s'il le retire avant la transmission, la demande attend.
// ══════════════════════════════════════════════════════════════
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const db = require('../config/database');
const registre = require('./partenaires.registre');
const { notifier } = require('./notification.client');

const INTERVALLE_MS = Number(process.env.TRANSMISSION_INTERVALLE_MS || 10000);
// L'adresse à laquelle chaque partenaire vient lire les pièces : une par
// autorité (registre.basePieces) — chacune s'authentifie sous son propre
// x-partenaire, et l'une ne doit pas pouvoir lire ce que l'autre a reçu.
const UPLOADS = path.join(__dirname, '../../uploads');

// Ce que le citoyen choisit dans le formulaire, et ce que cela signifie au
// regard de l'art. 209 du Code civil. La mairie contrôlera le lien au registre.
const POUR_QUI = {
  'Moi-même': 'INTERESSE',
  'Mon enfant': 'ASCENDANT',
  'Mon petit-enfant': 'ASCENDANT',
  'Mon père ou ma mère': 'DESCENDANT',
  'Mon grand-père ou ma grand-mère': 'DESCENDANT',
  'Mon conjoint': 'CONJOINT',
  'Une personne dont je suis le tuteur': 'TUTEUR',
};

/**
 * Au dépôt : ce que la demande doit dire pour être transmissible. Rend
 * { erreur } ou { mairie } — la partie du dossier propre à la mairie.
 */
function preparer(metadata, uinCitoyen) {
  const qualite = metadata.qualite_demandeur || POUR_QUI[metadata.pour_qui];
  if (!qualite) return { erreur: `Pour qui demandez-vous l'acte ? (${Object.keys(POUR_QUI).join(', ')})` };
  const uinConcerne = qualite === 'INTERESSE' ? uinCitoyen : String(metadata.uin_concerne || '').replace(/\s/g, '');
  if (qualite !== 'INTERESSE') {
    if (!/^\d{10,20}$/.test(uinConcerne)) {
      // Le cas le plus fréquent derrière un UIN manquant pour ASCENDANT :
      // un enfant qui vient de naître, qui n'a jamais eu d'acte, donc pas
      // encore d'UIN. Une erreur muette renverrait le citoyen nulle part ;
      // celle-ci lui dit où aller.
      return { erreur: qualite === 'ASCENDANT'
        ? "Indiquez le numéro d'identification national (UIN) de votre enfant ou petit-enfant. S'il vient de "
          + "naître et n'a pas encore de certificat de naissance (donc pas d'UIN), ne demandez pas de copie ici : "
          + 'faites plutôt une « Déclaration de naissance ».'
        : "Indiquez le numéro d'identification national (UIN) de la personne concernée" };
    }
    if (uinConcerne === uinCitoyen) {
      return { erreur: 'Vous avez indiqué votre propre UIN : choisissez « Moi-même »' };
    }
  }
  return { mairie: { qualite_demandeur: qualite, uin_concerne: uinConcerne } };
}

// Code de l'Enfant, art. 103 : deux mois pour déclarer une naissance. Passé
// ce délai, seul un jugement supplétif (Code civil, art. 201) permet à
// l'officier de dresser l'acte — recalculé ici, comme le refera la mairie
// à réception : ni l'une ni l'autre ne se fie à l'horloge de qui dépose.
const JOURS_LIMITE_DECLARATION = 60;
const texteValide = (v, max = 200) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;

/**
 * Au dépôt d'une DÉCLARATION de naissance : ce que le formulaire doit dire
 * pour être transmissible. Rend { erreur } ou { mairie } — même forme que
 * `preparer()`, pour que le reste du circuit ignore la distinction.
 */
function preparerDeclaration(metadata) {
  const d = metadata.declaration || {};
  const enfant = d.enfant || {};
  const declarant = d.declarant || {};
  const pere = d.pere || {};
  const mere = d.mere || {};
  const jugement = d.jugement_suppletif || {};

  if (!texteValide(enfant.nom)) return { erreur: "Le nom de l'enfant est requis" };
  if (!texteValide(enfant.prenom)) return { erreur: "Le prénom de l'enfant est requis" };
  if (!['Masculin', 'Féminin'].includes(enfant.sexe)) return { erreur: "Le sexe de l'enfant est requis" };
  if (!texteValide(enfant.lieu_naissance)) return { erreur: 'Le lieu de naissance est requis' };
  if (!texteValide(declarant.nom) || !texteValide(declarant.prenom) || !texteValide(declarant.lien_parente, 100)) {
    return { erreur: 'Le déclarant (nom, prénom, lien de parenté) est requis' };
  }
  if (!texteValide(pere.nom) && !texteValide(mere.nom)) {
    return { erreur: 'Au moins un parent (père ou mère) doit être renseigné' };
  }

  const naissance = new Date(enfant.date_naissance);
  if (Number.isNaN(naissance.getTime())) return { erreur: 'Date de naissance invalide' };
  if (naissance.getTime() > Date.now()) return { erreur: 'La date de naissance ne peut être future' };
  const jours = Math.floor((Date.now() - naissance.getTime()) / 86400000);
  const horsDelai = jours > JOURS_LIMITE_DECLARATION;

  if (horsDelai && (!texteValide(jugement.numero, 100) || !texteValide(jugement.tribunal, 200) || !jugement.date)) {
    return { erreur: `Plus de ${JOURS_LIMITE_DECLARATION} jours se sont écoulés depuis la naissance `
      + '(Code de l\'Enfant, art. 103) : un jugement supplétif est requis (numéro, tribunal, date - Code civil, art. 201)' };
  }

  return { mairie: { hors_delai: horsDelai, declaration: { enfant, pere: pere.nom ? pere : null,
    mere: mere.nom ? mere : null, declarant, jugement_suppletif: horsDelai ? jugement : null } } };
}

// Qui peut déclarer un décès — restreint aux proches (Code civil, art. 209),
// contrairement à une déclaration de naissance : jamais « Moi-même », on ne
// déclare pas son propre décès.
const POUR_QUI_DECES = {
  'Mon enfant': 'ASCENDANT',
  'Mon petit-enfant': 'ASCENDANT',
  'Mon père ou ma mère': 'DESCENDANT',
  'Mon grand-père ou ma grand-mère': 'DESCENDANT',
  'Mon conjoint (épouse ou époux)': 'CONJOINT',
  'Une personne dont j\'étais le tuteur': 'TUTEUR',
};

// Code civil guinéen : trois jours pour déclarer un décès. Passé ce délai,
// seul un jugement du tribunal compétent (lieu du décès, ou à défaut
// résidence du demandeur) permet à l'officier de transcrire la déclaration.
const JOURS_LIMITE_DECES = 3;

/**
 * Au dépôt d'une déclaration de décès : ce que le formulaire doit dire pour
 * être transmissible. Cumule les deux familles de contrôle — qualité (comme
 * une copie d'acte) et délai (comme une déclaration de naissance) — parce
 * que la déclaration de décès a besoin des deux à la fois.
 */
function preparerDeclarationDeces(metadata, uinCitoyen) {
  const qualite = metadata.qualite_demandeur || POUR_QUI_DECES[metadata.pour_qui];
  if (!qualite) return { erreur: `Quel était votre lien avec la personne décédée ? (${Object.keys(POUR_QUI_DECES).join(', ')})` };
  const uinConcerne = String(metadata.uin_concerne || '').replace(/\s/g, '');
  if (!/^\d{10,20}$/.test(uinConcerne)) {
    return { erreur: "Indiquez le numéro d'identification national (UIN) de la personne décédée" };
  }
  if (uinConcerne === uinCitoyen) {
    return { erreur: 'Vous avez indiqué votre propre UIN : on ne peut pas déclarer son propre décès' };
  }

  const d = metadata.declaration || {};
  const jugement = d.jugement_tribunal || {};
  if (!texteValide(d.lieu_deces)) return { erreur: 'Le lieu du décès est requis' };

  const deces = new Date(d.date_deces);
  if (Number.isNaN(deces.getTime())) return { erreur: 'Date de décès invalide' };
  if (deces.getTime() > Date.now()) return { erreur: 'La date de décès ne peut être future' };
  const jours = Math.floor((Date.now() - deces.getTime()) / 86400000);
  const horsDelai = jours > JOURS_LIMITE_DECES;

  if (horsDelai && (!texteValide(jugement.numero, 100) || !texteValide(jugement.tribunal, 200) || !jugement.date)) {
    return { erreur: `Plus de ${JOURS_LIMITE_DECES} jours se sont écoulés depuis le décès (Code civil) : `
      + 'un jugement du tribunal compétent est requis (numéro, tribunal, date)' };
  }

  return { mairie: { qualite_demandeur: qualite, uin_concerne: uinConcerne, hors_delai: horsDelai,
    declaration: { date_deces: d.date_deces, heure_deces: d.heure_deces || null, lieu_deces: d.lieu_deces,
      region_deces: d.region_deces || null, prefecture_deces: d.prefecture_deces || null,
      sous_prefecture_deces: d.sous_prefecture_deces || null,
      jugement_tribunal: horsDelai ? jugement : null } } };
}

// Un seul des deux conjoints dépose, au nom des deux (décision confirmée) :
// le formulaire demande donc son rôle, pas un lien de parenté — l'art. 209
// ne s'applique pas, personne ne demande copie de l'acte d'autrui.
const POUR_QUI_MARIAGE = { "Je suis l'époux": 'EPOUX', "Je suis l'épouse": 'EPOUSE' };

/**
 * Au dépôt d'une déclaration de mariage : ce que le formulaire doit dire
 * pour être transmissible. Pas de délai légal ici (le mariage est dressé
 * le jour même) : le fond — âge, parenté, statut matrimonial — se
 * contrôle à la mairie, contre le registre, jamais sur la seule foi de ce
 * que déclare le guichet.
 */
function preparerDeclarationMariage(metadata, uinCitoyen) {
  const qualite = metadata.qualite_demandeur || POUR_QUI_MARIAGE[metadata.pour_qui];
  if (!qualite) return { erreur: `Êtes-vous l'époux ou l'épouse ? (${Object.keys(POUR_QUI_MARIAGE).join(', ')})` };

  const uinConjoint = String(metadata.uin_conjoint || '').replace(/\s/g, '');
  if (!/^\d{10,20}$/.test(uinConjoint)) {
    return { erreur: "Indiquez le numéro d'identification national (UIN) de votre conjoint" };
  }
  if (uinConjoint === uinCitoyen) {
    return { erreur: 'Vous avez indiqué votre propre UIN comme conjoint' };
  }

  const d = metadata.declaration || {};
  if (!texteValide(d.lieu_mariage)) return { erreur: 'Le lieu du mariage est requis' };
  const regime = { Monogame: 'MONOGAME', Polygame: 'POLYGAME' }[d.regime] || d.regime;
  if (!['MONOGAME', 'POLYGAME'].includes(regime)) {
    return { erreur: 'Le régime matrimonial (monogame ou polygame) est requis' };
  }

  const mariage = new Date(d.date_mariage);
  if (Number.isNaN(mariage.getTime())) return { erreur: 'Date de mariage invalide' };
  if (mariage.getTime() > Date.now()) return { erreur: 'La date du mariage ne peut être future' };

  // Ce que le registre ne sait pas de chaque époux — sa profession, sa
  // nationalité, son domicile — n'est déclaratif que pour ça : nom, date et
  // lieu de naissance, filiation viennent du registre à la signature.
  const epoux = d.epoux || {};
  const epouse = d.epouse || {};
  if (!texteValide(epoux.profession) || !texteValide(epoux.nationalite) || !texteValide(epoux.domicile)) {
    return { erreur: "Profession, nationalité et domicile de l'époux sont requis" };
  }
  if (!texteValide(epouse.profession) || !texteValide(epouse.nationalite) || !texteValide(epouse.domicile)) {
    return { erreur: "Profession, nationalité et domicile de l'épouse sont requis" };
  }

  const contrat = { 'Sans contrat': 'SANS_CONTRAT', 'Avec contrat': 'AVEC_CONTRAT' }[d.contrat_mariage] || null;
  if (contrat === 'AVEC_CONTRAT' && !texteValide(d.notaire, 200)) {
    return { erreur: 'Indiquez par qui le contrat de mariage a été reçu (notaire)' };
  }

  const temoinEpoux = texteValide(d.temoin_epoux?.nom)
    ? { nom: d.temoin_epoux.nom, prenom: d.temoin_epoux.prenom || null, piece_identite: d.temoin_epoux.piece_identite || null }
    : null;
  const temoinEpouse = texteValide(d.temoin_epouse?.nom)
    ? { nom: d.temoin_epouse.nom, prenom: d.temoin_epouse.prenom || null, piece_identite: d.temoin_epouse.piece_identite || null }
    : null;

  return { mairie: { qualite_demandeur: qualite, uin_concerne: uinConjoint,
    declaration: { date_mariage: d.date_mariage, lieu_mariage: d.lieu_mariage,
      region_mariage: d.region_mariage || null, prefecture_mariage: d.prefecture_mariage || null,
      sous_prefecture_mariage: d.sous_prefecture_mariage || null,
      regime,
      // Déclaratif, par décision : le registre ne vérifie aucune pièce,
      // seulement que la case a été cochée quand le régime l'exige.
      consentement_polygame: Boolean(d.consentement_polygame),
      epoux: { profession: epoux.profession, nationalite: epoux.nationalite, domicile: epoux.domicile },
      epouse: { profession: epouse.profession, nationalite: epouse.nationalite, domicile: epouse.domicile },
      dot_especes: texteValide(d.dot_especes, 100) ? d.dot_especes : null,
      dot_nature: texteValide(d.dot_nature, 200) ? d.dot_nature : null,
      contrat_mariage: contrat,
      notaire: contrat === 'AVEC_CONTRAT' ? d.notaire : null,
      temoin_epoux: temoinEpoux, temoin_epouse: temoinEpouse } } };
}

/**
 * Au dépôt d'une déclaration de résidence : ce que le formulaire doit dire
 * pour être transmissible. Toujours pour soi-même — comme une déclaration
 * de naissance, jamais pour un tiers : pas de qualité au sens de l'art.
 * 209 à vérifier ici.
 */
function preparerDeclarationResidence(metadata) {
  const d = metadata.declaration || {};
  if (!texteValide(d.profession)) return { erreur: 'La profession est requise' };
  if (!texteValide(d.secteur)) return { erreur: 'Le secteur de résidence est requis' };
  if (!texteValide(d.concession, 200)) return { erreur: 'La concession est requise' };
  if (!texteValide(d.motif, 300)) return { erreur: 'Le motif de la demande est requis' };

  return { mairie: { declaration: {
    profession: d.profession, secteur: d.secteur, concession: d.concession, motif: d.motif,
  } } };
}

// v1 : catégorie B uniquement — pas de grille tarifaire par catégorie côté
// paiement (voir migration 020_permis_conduire_transport.sql).
const CATEGORIES_PERMIS = ['B'];

/**
 * Au dépôt d'une demande de permis de conduire : toujours pour soi-même,
 * comme une déclaration de résidence. L'examen médical et l'examen
 * théorique/pratique ne se déclarent pas ici — ils sont saisis par l'agent
 * du centre SIGPC à l'instruction, sur le dossier physique qu'il a sous
 * les yeux.
 */
function preparerDemandePermis(metadata) {
  const d = metadata.declaration || {};
  if (!CATEGORIES_PERMIS.includes(d.categorie)) {
    return { erreur: `La catégorie du permis doit être : ${CATEGORIES_PERMIS.join(', ')} (v1)` };
  }
  return { transport: { declaration: { categorie: d.categorie } } };
}

/** L'empreinte d'une pièce, telle qu'elle est au moment de la transmission. */
function empreinte(nomStockage) {
  const f = path.join(UPLOADS, path.basename(nomStockage));
  if (!fs.existsSync(f)) return null;
  return 'sha256:' + crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
}

function dossierPour(d, partenaire) {
  const m = d.metadata || {};
  const basePieces = registre.basePieces(partenaire);
  const pieces = (m.fichiers || []).map((f) => ({
    nom: f.nom_original,
    type_mime: f.type_mime,
    url: `${basePieces}/${encodeURIComponent(d.numero_suivi)}/${encodeURIComponent(f.nom_stockage)}`,
    empreinte: empreinte(f.nom_stockage),
  })).filter((p) => p.empreinte);

  if (d.service_code === 'DECLARATION_NAISSANCE') {
    return {
      reference_guichet: d.numero_suivi,
      type_document: 'DeclarationNaissance',
      uin_demandeur: d.uin,
      declaration: m.mairie.declaration,
      hors_delai: !!m.mairie.hors_delai,
      pieces,
    };
  }

  if (d.service_code === 'DECLARATION_DECES') {
    return {
      reference_guichet: d.numero_suivi,
      type_document: 'DeclarationDeces',
      uin_demandeur: d.uin,
      uin_concerne: m.mairie.uin_concerne,
      qualite_demandeur: m.mairie.qualite_demandeur,
      declaration: m.mairie.declaration,
      hors_delai: !!m.mairie.hors_delai,
      pieces,
    };
  }

  if (d.service_code === 'DECLARATION_MARIAGE') {
    return {
      reference_guichet: d.numero_suivi,
      type_document: 'DeclarationMariage',
      uin_demandeur: d.uin,
      uin_concerne: m.mairie.uin_concerne,
      qualite_demandeur: m.mairie.qualite_demandeur,
      declaration: m.mairie.declaration,
      pieces,
    };
  }

  if (d.service_code === 'ATTESTATION_RES') {
    return {
      reference_guichet: d.numero_suivi,
      type_document: 'DeclarationResidence',
      uin_demandeur: d.uin,
      declaration: m.mairie.declaration,
      pieces,
    };
  }

  if (d.service_code === 'PERMIS_CONDUIRE') {
    return {
      reference_guichet: d.numero_suivi,
      type_document: 'DemandePermisConduire',
      uin_demandeur: d.uin,
      declaration: m.transport.declaration,
      pieces,
    };
  }

  if (d.service_code !== 'ACTE_NAISSANCE') {
    // Le format générique, pour une démarche confiée à un partenaire
    // raccordé : ce que le citoyen a saisi, tel quel, sans les pièces (qui
    // partent à part, avec leur empreinte). Le type de document est le code
    // de la démarche — au partenaire d'en faire son document.
    const declaration = { ...(m.declaration || m) };
    delete declaration.fichiers;
    delete declaration.service_code;
    return {
      reference_guichet: d.numero_suivi,
      type_document: d.service_code,
      uin_demandeur: d.uin,
      declaration,
      pieces,
    };
  }

  const n = parseInt(m.nb_copies, 10);
  return {
    reference_guichet: d.numero_suivi,
    type_document: 'ActeNaissance',
    uin_demandeur: d.uin,
    uin_concerne: m.mairie.uin_concerne,
    qualite_demandeur: m.mairie.qualite_demandeur,
    motif: m.motif ? String(m.motif).slice(0, 500) : null,
    nb_copies: Number.isInteger(n) && n >= 1 && n <= 10 ? n : 1,
    pieces,
  };
}

// Les demandes à transmettre : toute démarche confiée à un partenaire ACTIF
// du registre, en attente, et dont le citoyen consent toujours au partage
// avec lui (le code de consentement est celui du partenaire : 'MAIRIE',
// 'MINISTERE_TRANSPORTS'…). Pour un partenaire intégré, la demande doit en
// plus avoir été préparée à son intention au dépôt (metadata.mairie,
// metadata.transport) : les demandes plus anciennes que ce partenariat ne
// partent pas. Un partenaire suspendu ne reçoit rien : ses demandes
// attendent sa réactivation. Verrouillées le temps de l'envoi : deux
// transmetteurs ne transmettent pas la même.
const A_TRANSMETTRE = `
  SELECT d.id, d.numero_suivi, d.metadata, d.citoyen_id, c.uin, ts.libelle AS service, ts.code AS service_code,
         p.code AS partenaire_code
    FROM demandes d
    JOIN citoyens c        ON c.id = d.citoyen_id
    JOIN types_services ts ON ts.id = d.type_service_id
    JOIN partenaires p     ON p.id = ts.partenaire_id AND p.actif
    JOIN consentements co  ON co.citoyen_id = d.citoyen_id AND co.actif
                          AND co.service_code = p.consentement_code
   WHERE d.statut = 'EN_ATTENTE'
     AND (NOT p.integre OR d.metadata ? lower(p.code))
     AND ($1::uuid IS NULL OR d.id = $1::uuid)
   ORDER BY d.date_soumission
   FOR UPDATE OF d SKIP LOCKED
   LIMIT 5`;

let enCours = false;

/** Transmet ce qui attend — ou la seule demande `id`, juste après son dépôt. */
async function transmettre(id = null) {
  if (enCours && !id) return;
  if (!id) enCours = true;
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(A_TRANSMETTRE, [id]);
    for (const d of rows) {
      const partenaire = await registre.parSlug(d.partenaire_code);
      const autorite = `« ${partenaire.libelle} »`;
      const r = await registre.transmettreDossier(partenaire, dossierPour(d, partenaire));
      if (r.ok) {
        await client.query(
          "UPDATE demandes SET statut = 'TRANSMISE' WHERE id = $1 AND statut = 'EN_ATTENTE'", [d.id]);
        await client.query(
          `UPDATE partenaires SET premiere_transmission = NOW()
            WHERE code = $1 AND premiere_transmission IS NULL`, [partenaire.code]);
        await client.query(
          `INSERT INTO historique_demandes (demande_id, action, commentaire)
           VALUES ($1, 'TRANSMISE', $2)`,
          [d.id, `Transmise à ${partenaire.libelle} pour instruction`]);
        notifier({ demande_id: d.id, citoyen_id: d.citoyen_id, canal: 'EMAIL', type: 'TRANSMISE',
                   numero: d.numero_suivi, service: d.service });
        console.log(`[transmission] ${d.numero_suivi} transmise à ${autorite}${r.data?.deja_recu ? ' (déjà reçue)' : ''}`);
      } else if (r.status === 409 || r.status === 422) {
        // Refus définitif : l'autorité ne recevra jamais ce dossier tel
        // qu'il est. Le laisser en attente le ferait renvoyer indéfiniment ;
        // le rejeter, motivé, le rend au citoyen qui peut redéposer.
        const motif = `Dossier refusé par ${autorite} : ${r.data?.message || `HTTP ${r.status}`}`;
        await client.query(
          `UPDATE demandes SET statut = 'REJETE', motif_rejet = $2, date_traitement = NOW()
            WHERE id = $1 AND statut = 'EN_ATTENTE'`, [d.id, motif.slice(0, 500)]);
        await client.query(
          `INSERT INTO historique_demandes (demande_id, action, commentaire) VALUES ($1, 'REJETE', $2)`,
          [d.id, motif]);
        console.warn(`[transmission] ${d.numero_suivi} refusée : ${motif}`);
      } else {
        // Autorité injoignable, clé absente… : on réessaiera au prochain tour.
        console.warn(`[transmission] ${d.numero_suivi} en attente : ${r.data?.message || `HTTP ${r.status}`}`);
      }
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[transmission]', err.message);
  } finally {
    client.release();
    if (!id) enCours = false;
  }
}

function demarrer() {
  setInterval(() => transmettre(), INTERVALLE_MS).unref();
}

module.exports = {
  preparer, preparerDeclaration, preparerDeclarationDeces, preparerDeclarationMariage,
  preparerDeclarationResidence, preparerDemandePermis, transmettre, demarrer, POUR_QUI,
};
