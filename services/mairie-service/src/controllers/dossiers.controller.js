const db = require('../config/database');
const { enfiler } = require('../services/evenements');

// Code civil de 2019, art. 209 : ceux qui peuvent obtenir copie de l'acte de
// naissance d'autrui. Ne concerne pas une déclaration : le déclarant agit
// pour son propre enfant, pas pour un tiers.
const QUALITES = ['INTERESSE', 'ASCENDANT', 'DESCENDANT', 'CONJOINT', 'TUTEUR'];
// Un décès se déclare toujours pour autrui — jamais INTERESSE : on ne
// déclare pas son propre décès.
const QUALITES_DECES = ['ASCENDANT', 'DESCENDANT', 'CONJOINT', 'TUTEUR'];
// Un mariage se déclare toujours pour soi-même, au nom des deux conjoints
// (décision confirmée) : qualite_demandeur dit quel rôle joue le
// demandeur, pas un degré de parenté — l'art. 209 ne s'applique pas ici.
const QUALITES_MARIAGE = ['EPOUX', 'EPOUSE'];
// La mairie délivre l'état civil ; elle refuse le reste plutôt que de
// recevoir un dossier qu'elle ne saurait pas traiter.
const DOCUMENTS = ['ActeNaissance', 'DeclarationNaissance', 'DeclarationDeces', 'DeclarationMariage', 'DeclarationResidence'];
const SEXES = ['Masculin', 'Féminin'];
const REGIMES = ['MONOGAME', 'POLYGAME'];

const estTexte = (v, max = 200) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const estDate = (v) => /^\d{4}-\d{2}-\d{2}/.test(v || '');

/** Deux mois depuis la naissance (Code de l'Enfant, art. 103) — recalculé
 * ici, jamais repris tel quel du guichet : c'est ce qui commande si un
 * jugement supplétif est exigé, la mairie ne le délègue à personne. */
function horsDelai(dateNaissance) {
  const n = new Date(dateNaissance);
  if (Number.isNaN(n.getTime())) return true;
  const jours = Math.floor((Date.now() - n.getTime()) / 86400000);
  return jours > 60;
}

/** Trois jours depuis le décès (Code civil guinéen) — même logique que pour
 * la naissance : recalculé ici, jamais repris tel quel du guichet. */
function horsDelaiDeces(dateDeces) {
  const n = new Date(dateDeces);
  if (Number.isNaN(n.getTime())) return true;
  const jours = Math.floor((Date.now() - n.getTime()) / 86400000);
  return jours > 3;
}

/** La forme d'une déclaration de naissance, contrôlée. */
function controlerDeclaration(d) {
  const e = [];
  if (!d || typeof d !== 'object') { e.push('declaration manquante'); return e; }
  const enfant = d.enfant || {};
  const declarant = d.declarant || {};
  const pere = d.pere || {};
  const mere = d.mere || {};
  const jugement = d.jugement_suppletif || {};

  if (!estTexte(enfant.nom)) e.push('declaration.enfant.nom requis');
  if (!estTexte(enfant.prenom)) e.push('declaration.enfant.prenom requis');
  if (!SEXES.includes(enfant.sexe)) e.push(`declaration.enfant.sexe parmi ${SEXES.join(', ')}`);
  if (!estDate(enfant.date_naissance)) e.push('declaration.enfant.date_naissance invalide (AAAA-MM-JJ)');
  if (!estTexte(enfant.lieu_naissance)) e.push('declaration.enfant.lieu_naissance requis');

  if (!estTexte(declarant.nom)) e.push('declaration.declarant.nom requis');
  if (!estTexte(declarant.prenom)) e.push('declaration.declarant.prenom requis');
  if (!estTexte(declarant.lien_parente, 100)) e.push('declaration.declarant.lien_parente requis');

  if (!estTexte(pere.nom) && !estTexte(mere.nom)) e.push('au moins un parent (père ou mère) doit être nommé');

  if (horsDelai(enfant.date_naissance)) {
    if (!estTexte(jugement.numero, 100)) e.push('declaration.jugement_suppletif.numero requis (délai dépassé)');
    if (!estTexte(jugement.tribunal, 200)) e.push('declaration.jugement_suppletif.tribunal requis (délai dépassé)');
    if (!estDate(jugement.date)) e.push('declaration.jugement_suppletif.date requise (délai dépassé)');
  }
  return e;
}

/** La forme d'une déclaration de décès, contrôlée. */
function controlerDeclarationDeces(d) {
  const e = [];
  if (!d || typeof d !== 'object') { e.push('declaration manquante'); return e; }
  const jugement = d.jugement_tribunal || {};

  if (!estDate(d.date_deces)) e.push('declaration.date_deces invalide (AAAA-MM-JJ)');
  else if (new Date(d.date_deces).getTime() > Date.now()) e.push('declaration.date_deces ne peut être future');
  if (!estTexte(d.lieu_deces)) e.push('declaration.lieu_deces requis');

  if (horsDelaiDeces(d.date_deces)) {
    if (!estTexte(jugement.numero, 100)) e.push('declaration.jugement_tribunal.numero requis (délai dépassé)');
    if (!estTexte(jugement.tribunal, 200)) e.push('declaration.jugement_tribunal.tribunal requis (délai dépassé)');
    if (!estDate(jugement.date)) e.push('declaration.jugement_tribunal.date requise (délai dépassé)');
  }
  return e;
}

/** La forme d'une déclaration de mariage, contrôlée. Pas de délai légal ici
 * (le mariage est dressé le jour même) : seule la forme compte, le fond
 * (âge, parenté, statut matrimonial) se contrôle à l'instruction, contre
 * le registre. */
const CONTRATS_MARIAGE = ['SANS_CONTRAT', 'AVEC_CONTRAT'];

function controlerDeclarationMariage(d) {
  const e = [];
  if (!d || typeof d !== 'object') { e.push('declaration manquante'); return e; }
  const epoux = d.epoux || {};
  const epouse = d.epouse || {};
  const temoinEpoux = d.temoin_epoux || {};
  const temoinEpouse = d.temoin_epouse || {};

  if (!estDate(d.date_mariage)) e.push('declaration.date_mariage invalide (AAAA-MM-JJ)');
  else if (new Date(d.date_mariage).getTime() > Date.now()) e.push('declaration.date_mariage ne peut être future');
  if (!estTexte(d.lieu_mariage)) e.push('declaration.lieu_mariage requis');
  if (!REGIMES.includes(d.regime)) e.push(`declaration.regime parmi ${REGIMES.join(', ')}`);
  if (d.consentement_polygame != null && typeof d.consentement_polygame !== 'boolean') {
    e.push('declaration.consentement_polygame doit être un booléen');
  }

  // Ce que le registre ne tient pas de chaque époux — le reste (nom, date
  // et lieu de naissance, filiation) se relit au registre, jamais saisi ici.
  if (!estTexte(epoux.profession)) e.push('declaration.epoux.profession requis');
  if (!estTexte(epoux.nationalite)) e.push('declaration.epoux.nationalite requise');
  if (!estTexte(epoux.domicile)) e.push('declaration.epoux.domicile requis');
  if (!estTexte(epouse.profession)) e.push('declaration.epouse.profession requis');
  if (!estTexte(epouse.nationalite)) e.push('declaration.epouse.nationalite requise');
  if (!estTexte(epouse.domicile)) e.push('declaration.epouse.domicile requis');

  if (d.contrat_mariage != null && !CONTRATS_MARIAGE.includes(d.contrat_mariage)) {
    e.push(`declaration.contrat_mariage parmi ${CONTRATS_MARIAGE.join(', ')}`);
  }
  if (d.contrat_mariage === 'AVEC_CONTRAT' && !estTexte(d.notaire, 200)) {
    e.push('declaration.notaire requis (contrat avec notaire)');
  }

  if (d.temoin_epoux != null && !estTexte(temoinEpoux.nom)) e.push('declaration.temoin_epoux.nom requis');
  if (d.temoin_epouse != null && !estTexte(temoinEpouse.nom)) e.push('declaration.temoin_epouse.nom requis');
  return e;
}

/** La forme d'une déclaration de résidence, contrôlée. Toujours pour
 * soi-même : ni UIN concerné, ni qualité — rien de tout cela n'a de sens
 * quand on ne demande jamais l'attestation d'autrui. */
function controlerDeclarationResidence(d) {
  const e = [];
  if (!d || typeof d !== 'object') { e.push('declaration manquante'); return e; }
  if (!estTexte(d.profession)) e.push('declaration.profession requis');
  if (!estTexte(d.secteur)) e.push('declaration.secteur requis');
  if (!estTexte(d.concession, 200)) e.push('declaration.concession requis');
  if (!estTexte(d.motif, 300)) e.push('declaration.motif requis');
  return e;
}

/** La forme d'un dépôt, contrôlée ; une liste d'erreurs, vide si tout va. */
function controler(c) {
  const e = [];
  if (!/^[A-Z0-9-]{6,40}$/.test(c.reference_guichet || '')) e.push('reference_guichet invalide');
  if (!DOCUMENTS.includes(c.type_document)) e.push(`type_document parmi ${DOCUMENTS.join(', ')}`);
  if (!/^\d{10,20}$/.test(c.uin_demandeur || '')) e.push('uin_demandeur invalide');

  if (c.type_document === 'DeclarationNaissance') {
    e.push(...controlerDeclaration(c.declaration));
  } else if (c.type_document === 'DeclarationDeces') {
    if (!/^\d{10,20}$/.test(c.uin_concerne || '')) e.push('uin_concerne invalide');
    if (!QUALITES_DECES.includes(c.qualite_demandeur)) e.push(`qualite_demandeur parmi ${QUALITES_DECES.join(', ')}`);
    if (c.uin_demandeur && c.uin_concerne && c.uin_demandeur === c.uin_concerne) {
      e.push('on ne peut pas déclarer son propre décès');
    }
    e.push(...controlerDeclarationDeces(c.declaration));
  } else if (c.type_document === 'DeclarationMariage') {
    if (!/^\d{10,20}$/.test(c.uin_concerne || '')) e.push('uin_concerne invalide');
    if (!QUALITES_MARIAGE.includes(c.qualite_demandeur)) e.push(`qualite_demandeur parmi ${QUALITES_MARIAGE.join(', ')}`);
    if (c.uin_demandeur && c.uin_concerne && c.uin_demandeur === c.uin_concerne) {
      e.push('les deux conjoints doivent être deux identités distinctes');
    }
    e.push(...controlerDeclarationMariage(c.declaration));
  } else if (c.type_document === 'DeclarationResidence') {
    e.push(...controlerDeclarationResidence(c.declaration));
  } else {
    if (!/^\d{10,20}$/.test(c.uin_concerne || '')) e.push('uin_concerne invalide');
    if (!QUALITES.includes(c.qualite_demandeur)) e.push(`qualite_demandeur parmi ${QUALITES.join(', ')}`);

    // Une déclaration contradictoire se voit sans consulter personne : on
    // demande pour soi-même ou pour autrui, pas les deux. La refuser au dépôt
    // évite qu'un dossier incohérent occupe un agent.
    if (c.qualite_demandeur === 'INTERESSE' && c.uin_demandeur !== c.uin_concerne) {
      e.push('INTERESSE suppose que le demandeur soit la personne concernée');
    }
    if (c.qualite_demandeur && c.qualite_demandeur !== 'INTERESSE' && c.uin_demandeur === c.uin_concerne) {
      e.push(`${c.qualite_demandeur} suppose une personne concernée distincte du demandeur`);
    }
    const n = c.nb_copies == null ? 1 : Number(c.nb_copies);
    if (!Number.isInteger(n) || n < 1 || n > 10) e.push('nb_copies entre 1 et 10');
  }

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

// Les champs qui définissent un dossier. Deux dépôts de la même référence
// doivent coïncider sur eux, faute de quoi ce n'est pas une relance mais un
// autre dossier sous un nom déjà pris.
function champsCles(typeDocument) {
  if (typeDocument === 'DeclarationNaissance') return ['type_document', 'uin_demandeur', 'motif', 'hors_delai'];
  if (typeDocument === 'DeclarationDeces') {
    return ['type_document', 'uin_demandeur', 'uin_concerne', 'qualite_demandeur', 'motif', 'hors_delai'];
  }
  if (typeDocument === 'DeclarationMariage') {
    return ['type_document', 'uin_demandeur', 'uin_concerne', 'qualite_demandeur', 'motif'];
  }
  if (typeDocument === 'DeclarationResidence') return ['type_document', 'uin_demandeur', 'motif'];
  return ['type_document', 'uin_demandeur', 'uin_concerne', 'qualite_demandeur', 'nb_copies', 'motif'];
}

function normaliser(c) {
  const commun = { type_document: c.type_document, uin_demandeur: c.uin_demandeur, motif: c.motif ?? null };
  if (c.type_document === 'DeclarationNaissance') {
    return { ...commun, declaration: c.declaration, hors_delai: horsDelai(c.declaration?.enfant?.date_naissance) };
  }
  if (c.type_document === 'DeclarationDeces') {
    return { ...commun, uin_concerne: c.uin_concerne, qualite_demandeur: c.qualite_demandeur,
             declaration: c.declaration, hors_delai: horsDelaiDeces(c.declaration?.date_deces) };
  }
  if (c.type_document === 'DeclarationMariage') {
    return { ...commun, uin_concerne: c.uin_concerne, qualite_demandeur: c.qualite_demandeur,
             declaration: c.declaration };
  }
  if (c.type_document === 'DeclarationResidence') {
    return { ...commun, declaration: c.declaration };
  }
  return { ...commun, uin_concerne: c.uin_concerne, qualite_demandeur: c.qualite_demandeur,
           nb_copies: c.nb_copies == null ? 1 : Number(c.nb_copies) };
}

async function existant(reference) {
  const { rows } = await db.query(
    `SELECT id, reference_guichet, statut, type_document, uin_demandeur, uin_concerne, qualite_demandeur,
            nb_copies, motif, declaration, hors_delai, recu_le
       FROM dossier WHERE reference_guichet = $1`, [reference]);
  return rows[0] || null;
}

/** Répondre à un dépôt dont la référence existe déjà. */
function repondreExistant(res, dossier, demande) {
  const attendu = normaliser(demande);
  const champs = champsCles(attendu.type_document);
  const different = champs.filter((k) => String(dossier[k] ?? '') !== String(attendu[k] ?? ''));
  if (['DeclarationNaissance', 'DeclarationDeces', 'DeclarationMariage', 'DeclarationResidence'].includes(attendu.type_document)
      && JSON.stringify(dossier.declaration) !== JSON.stringify(attendu.declaration)) {
    different.push('declaration');
  }
  if (different.length) {
    // Le guichet relancerait un dépôt ; il n'aurait aucune raison d'en
    // changer le contenu. Renvoyer le dossier existant, ici, ferait croire
    // au guichet que sa nouvelle demande est reçue alors qu'elle ne l'est pas.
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
      let rows;
      if (d.type_document === 'DeclarationNaissance') {
        ({ rows } = await client.query(
          `INSERT INTO dossier (reference_guichet, type_document, uin_demandeur, motif, declaration, hors_delai)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING id, reference_guichet, statut, recu_le`,
          [c.reference_guichet, d.type_document, d.uin_demandeur, d.motif, JSON.stringify(d.declaration), d.hors_delai]));
      } else if (d.type_document === 'DeclarationDeces') {
        ({ rows } = await client.query(
          `INSERT INTO dossier (reference_guichet, type_document, uin_demandeur, uin_concerne,
                                qualite_demandeur, motif, declaration, hors_delai)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           RETURNING id, reference_guichet, statut, recu_le`,
          [c.reference_guichet, d.type_document, d.uin_demandeur, d.uin_concerne,
           d.qualite_demandeur, d.motif, JSON.stringify(d.declaration), d.hors_delai]));
      } else if (d.type_document === 'DeclarationMariage') {
        // Pas de hors_delai : aucun délai légal ne s'applique à un mariage,
        // la colonne garde son défaut (FALSE), sans signification ici.
        ({ rows } = await client.query(
          `INSERT INTO dossier (reference_guichet, type_document, uin_demandeur, uin_concerne,
                                qualite_demandeur, motif, declaration)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING id, reference_guichet, statut, recu_le`,
          [c.reference_guichet, d.type_document, d.uin_demandeur, d.uin_concerne,
           d.qualite_demandeur, d.motif, JSON.stringify(d.declaration)]));
      } else if (d.type_document === 'DeclarationResidence') {
        ({ rows } = await client.query(
          `INSERT INTO dossier (reference_guichet, type_document, uin_demandeur, motif, declaration)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, reference_guichet, statut, recu_le`,
          [c.reference_guichet, d.type_document, d.uin_demandeur, d.motif, JSON.stringify(d.declaration)]));
      } else {
        ({ rows } = await client.query(
          `INSERT INTO dossier (reference_guichet, type_document, uin_demandeur, uin_concerne,
                                qualite_demandeur, motif, nb_copies)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING id, reference_guichet, statut, recu_le`,
          [c.reference_guichet, d.type_document, d.uin_demandeur, d.uin_concerne,
           d.qualite_demandeur, d.motif, d.nb_copies]));
      }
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
      // Dans la même transaction : si le dossier existe, l'événement aussi.
      await enfiler(client, dossier.id, 'RECU', { statut: 'RECU' });
      return dossier;
    });
    return res.status(201).json({ success: true, dossier: cree });
  } catch (err) {
    // Deux dépôts simultanés de la même référence : la base n'en accepte
    // qu'un. Le second relit ce qu'a écrit le premier et répond comme une
    // relance — ou comme un conflit, si le contenu diffère.
    if (err.code === '23505') {
      const gagnant = await existant(c.reference_guichet);
      if (gagnant) return repondreExistant(res, gagnant, c);
    }
    console.error('[mairie] dépôt :', err.message);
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
    console.error('[mairie] état du dossier :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};
