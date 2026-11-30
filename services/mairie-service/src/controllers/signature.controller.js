// ══════════════════════════════════════════════════════════════
// LA SIGNATURE ET LA RÉVOCATION — le geste de l'officier
//
//   A_SIGNER ──signer──▶ SIGNE ──(le guichet accuse réception)──▶ DELIVRE
//
// Trois garanties, chacune tenue à deux niveaux :
//   • seul un officier signe                 — rôle exigé par la route ;
//   • il ne signe pas ce qu'il a instruit    — refus du serveur, et
//                                              contrainte de la base ;
//   • rien n'est signé sans relire le        — registre injoignable : 503,
//     registre                                  et le dossier reste à signer.
// ══════════════════════════════════════════════════════════════
const crypto = require('crypto');
const db = require('../config/database');
const ssi = require('../services/ssi');
const statut = require('../services/statut');
const { composer, composerDeces, composerMariage, composerResidence } = require('../services/acte');
const { enfiler } = require('../services/evenements');
const { identiteParUin, creerIndividu, poserFiliation, declarerDeces, creerMariage, RegistreIndisponible } = require('../services/registre');

/** Un échec métier (personne déjà décédée, introuvable...) — distinct d'une
 * panne réseau : il se traduit en 409, pas en 500 générique. */
class ErreurMetier extends Error {}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const erreur = (res, code, message) => res.status(code).json({ success: false, message });
const motifValide = (m) => typeof m === 'string' && m.trim().length >= 5 && m.trim().length <= 500;
const SEXE_CODE = { Masculin: 'M', Féminin: 'F' };

async function journaliser(client, dossierId, agentId, action, commentaire) {
  await client.query(
    'INSERT INTO historique_dossier (dossier_id, agent_id, action, commentaire) VALUES ($1, $2, $3, $4)',
    [dossierId, agentId, action, commentaire]);
}

/**
 * Dresse l'acte d'une déclaration de naissance (lot 8) : crée l'individu
 * au registre — il n'y existait pas —, y pose sa filiation, et compose les
 * mentions de l'acte à partir de ce qui vient d'être déclaré, pas d'une
 * relecture (inutile : on vient d'écrire exactement ce qu'on relirait).
 *
 * Volontairement HORS de la transaction locale qui suit : ce sont des
 * appels réseau vers un autre service, et le marquage `individu_declare_id`
 * doit survivre même si la transaction locale échoue ensuite — sans quoi
 * une reprise de la signature rouvrirait un second dossier au registre pour
 * le même enfant. La séquence des numéros d'acte, elle, n'a pas besoin de
 * cette précaution : comme celle des positions de révocation, elle tolère
 * un trou plutôt qu'une répétition.
 *
 * Aucun UIN sur l'acte : il n'en existe pas encore, et un acte de
 * naissance n'en porte pas dans la pratique guinéenne — l'UIN viendra de
 * l'enrôlement biométrique, des années plus tard, sur la foi de cet acte.
 */
async function signerDeclaration(d, { etabliPar, delivrePar }) {
  const decl = d.declaration;
  const enfant = decl.enfant;

  let individuId = d.individu_declare_id;
  if (!individuId) {
    const cree = await creerIndividu({
      nom: enfant.nom,
      prenom: enfant.prenom,
      date_naissance: enfant.date_naissance,
      lieu_naissance: enfant.lieu_naissance,
      sexe: SEXE_CODE[enfant.sexe] || null,
    });
    individuId = cree.id;
    await db.query('UPDATE dossier SET individu_declare_id = $1 WHERE id = $2', [individuId, d.id]);
  }

  const { rows: seq } = await db.query("SELECT nextval('seq_numero_acte_mairie') AS n");
  const numeroActe = `${seq[0].n}/${new Date().getFullYear()}`;
  const acteDresseLe = new Date().toISOString().slice(0, 10);
  // Le nom complet, pas le seul nom de famille : l'acte identifie l'officier
  // qui l'a dressé, pas seulement sa lignée.
  const nomOfficier = [delivrePar.prenom, delivrePar.nom].filter(Boolean).join(' ');

  const parents = [];
  if (decl.pere?.nom) parents.push({ role: 'PERE', ...decl.pere });
  if (decl.mere?.nom) parents.push({ role: 'MERE', ...decl.mere });
  if (decl.declarant?.nom) parents.push({ role: 'DECLARANT', ...decl.declarant });

  await poserFiliation(individuId, {
    heure_naissance: enfant.heure_naissance || null,
    region_naissance: enfant.region_naissance || null,
    prefecture_naissance: enfant.prefecture_naissance || null,
    sous_prefecture_naissance: enfant.sous_prefecture_naissance || null,
    numero_acte: numeroActe,
    acte_dresse_le: acteDresseLe,
    officier_etat_civil: nomOfficier,
    parents,
  });

  const r = {
    nom: enfant.nom, prenom: enfant.prenom, sexe: SEXE_CODE[enfant.sexe] || null,
    date_naissance: enfant.date_naissance, heure_naissance: enfant.heure_naissance,
    lieu_naissance: enfant.lieu_naissance, sous_prefecture_naissance: enfant.sous_prefecture_naissance,
    prefecture_naissance: enfant.prefecture_naissance, region_naissance: enfant.region_naissance,
    numero_acte: numeroActe, acte_dresse_le: acteDresseLe, officier_etat_civil: nomOfficier,
    filiation: parents,
  };
  return composer(r, undefined, { etabliPar, delivrePar });
}

/**
 * Dresse l'acte d'une déclaration de décès : relit le défunt ET le
 * déclarant au registre au moment de signer (jamais ce qui a été lu à
 * l'instruction — un dossier a pu attendre), clôt l'identité du défunt, et
 * compose l'acte à partir de ce qui vient d'être déclaré et de ce que le
 * registre savait déjà de lui (nom, naissance).
 *
 * Deux échecs sont des refus métier, pas des pannes : la personne n'est
 * plus enrôlée, ou elle a déjà été déclarée décédée (par un autre dossier,
 * entre l'instruction et la signature). Dans les deux cas, ErreurMetier
 * porte un message déjà prêt pour le citoyen.
 */
async function signerDeces(d, { etabliPar, delivrePar }) {
  const decl = d.declaration;

  const defunt = await identiteParUin(d.uin_concerne);
  if (!defunt) throw new ErreurMetier("La personne concernée n'est plus enrôlée au registre national");
  if (defunt.statut === 'DECEDE') throw new ErreurMetier('Cette personne a déjà été déclarée décédée');

  // Le déclarant, pour la mention sur l'acte — best effort : son UIN peut
  // être celui du défunt lui-même si INTERESSE n'a pas de sens ici (il n'en
  // a pas : on ne déclare jamais son propre décès), donc toujours distinct.
  const demandeur = await identiteParUin(d.uin_demandeur).catch(() => null);

  const { rows: seq } = await db.query("SELECT nextval('seq_numero_acte_deces_mairie') AS n");
  const numeroActe = `${seq[0].n}/${new Date().getFullYear()}`;
  const nomOfficier = [delivrePar.prenom, delivrePar.nom].filter(Boolean).join(' ');

  await declarerDeces(defunt.id, {
    date_deces: decl.date_deces,
    heure_deces: decl.heure_deces || null,
    lieu_deces: decl.lieu_deces,
  });

  return composerDeces(defunt, demandeur, d.uin_concerne, {
    etabliPar, delivrePar, numeroActe,
    dateDeces: decl.date_deces, heureDeces: decl.heure_deces, lieuDeces: decl.lieu_deces,
    officierEtatCivil: nomOfficier,
  });
}

/**
 * Dresse l'acte d'une déclaration de mariage : relit les DEUX conjoints au
 * registre au moment de signer (jamais ce qui a été lu à l'instruction), et
 * enregistre l'union — c'est ce dernier appel, pas l'instruction, qui crée
 * la ligne au registre. Le registre revalide tout (âge, parenté, statut
 * matrimonial) : un refus là-bas est un refus métier, pas une panne.
 */
async function signerMariage(d, { etabliPar, delivrePar }) {
  const decl = d.declaration;
  const [epouxUin, epouseUin] = d.qualite_demandeur === 'EPOUX'
    ? [d.uin_demandeur, d.uin_concerne] : [d.uin_concerne, d.uin_demandeur];

  const epoux = await identiteParUin(epouxUin);
  if (!epoux) throw new ErreurMetier("L'époux n'est plus enrôlé au registre national");
  const epouse = epouxUin === epouseUin ? epoux : await identiteParUin(epouseUin);
  if (!epouse) throw new ErreurMetier("L'épouse n'est plus enrôlée au registre national");

  const { rows: seq } = await db.query("SELECT nextval('seq_numero_acte_mariage_mairie') AS n");
  const numeroActe = `${seq[0].n}/${new Date().getFullYear()}`;
  const nomOfficier = [delivrePar.prenom, delivrePar.nom].filter(Boolean).join(' ');

  try {
    await creerMariage({
      epoux_uin: epouxUin, epouse_uin: epouseUin, date_mariage: decl.date_mariage,
      lieu_mariage: decl.lieu_mariage || null, region_mariage: decl.region_mariage || null,
      prefecture_mariage: decl.prefecture_mariage || null,
      sous_prefecture_mariage: decl.sous_prefecture_mariage || null,
      regime: decl.regime, consentement_polygame: Boolean(decl.consentement_polygame),
      temoin_epoux: decl.temoin_epoux?.nom ? decl.temoin_epoux : null,
      temoin_epouse: decl.temoin_epouse?.nom ? decl.temoin_epouse : null,
      numero_acte: numeroActe, officier_etat_civil: nomOfficier,
    });
  } catch (err) {
    if (err instanceof RegistreIndisponible) throw err;
    // Le registre a répondu, mais a refusé (409 : âge, parenté, statut
    // matrimonial) — un dossier a pu rester à signer assez longtemps pour
    // qu'un autre événement change la situation entre l'instruction et ici.
    const detail = err.message.replace(/^Registre : HTTP \d+\s*—?\s*/, '');
    throw new ErreurMetier(detail || 'Mariage refusé par le registre national');
  }

  return composerMariage(epoux, epouse, {
    etabliPar, delivrePar, numeroActe,
    dateMariage: decl.date_mariage, lieuMariage: decl.lieu_mariage,
    regionMariage: decl.region_mariage, prefectureMariage: decl.prefecture_mariage,
    sousPrefectureMariage: decl.sous_prefecture_mariage,
    regime: decl.regime, consentementPolygame: Boolean(decl.consentement_polygame),
    professionEpoux: decl.epoux?.profession, nationaliteEpoux: decl.epoux?.nationalite, domicileEpoux: decl.epoux?.domicile,
    professionEpouse: decl.epouse?.profession, nationaliteEpouse: decl.epouse?.nationalite, domicileEpouse: decl.epouse?.domicile,
    dotEspeces: decl.dot_especes, dotNature: decl.dot_nature,
    contratMariage: decl.contrat_mariage, notaire: decl.notaire,
    temoinEpoux: decl.temoin_epoux, temoinEpouse: decl.temoin_epouse, officierEtatCivil: nomOfficier,
  });
}

/**
 * Dresse une attestation de résidence : relit le demandeur au registre au
 * moment de signer — jamais ce qui a été lu à l'instruction —, et compose
 * à partir de son identité (nom, filiation) et de ce qui reste déclaratif
 * (profession, secteur, concession, motif). Ne touche à aucune identité du
 * registre : contrairement aux actes d'état civil, ce document ATTESTE un
 * fait, il n'en constitue aucun.
 */
async function signerResidence(d, { etabliPar, delivrePar }) {
  const decl = d.declaration;

  const demandeur = await identiteParUin(d.uin_demandeur);
  if (!demandeur) throw new ErreurMetier("Le demandeur n'est plus enrôlé au registre national");

  const { rows: seq } = await db.query("SELECT nextval('seq_numero_residence_mairie') AS n");
  const numeroActe = `${seq[0].n}/${new Date().getFullYear()}`;
  const nomOfficier = [delivrePar.prenom, delivrePar.nom].filter(Boolean).join(' ');

  return composerResidence(demandeur, {
    etabliPar, delivrePar, numeroActe, officierEtatCivil: nomOfficier,
    profession: decl.profession, secteur: decl.secteur, concession: decl.concession, motif: decl.motif,
  });
}

/** POST /dossiers/:id/signer — l'officier signe ; l'acte part vers le guichet. */
exports.signer = async (req, res) => {
  const officier = req.agent;
  try {
    if (!UUID.test(req.params.id)) return erreur(res, 404, 'Dossier inconnu');
    const { rows } = await db.query('SELECT * FROM dossier WHERE id = $1', [req.params.id]);
    const d = rows[0];
    if (!d) return erreur(res, 404, 'Dossier inconnu');
    if (d.statut !== 'A_SIGNER') return erreur(res, 409, `Dossier à l'état ${d.statut} : il ne se signe pas`);
    // La séparation des tâches, dite en clair. La base la refuserait de
    // toute façon (separation_des_taches), mais avec un message que
    // personne ne comprendrait.
    if (d.instruit_par === officier.id) {
      return erreur(res, 403, 'Vous avez instruit ce dossier : un autre officier doit le signer');
    }
    if (!ssi.disponible()) return erreur(res, 503, 'Signature indisponible : clé de la mairie non configurée');

    const { rows: ag } = await db.query('SELECT id, nom, prenom, role, fonction FROM agent_mairie WHERE id = $1', [d.instruit_par]);
    // La signature manuscrite de l'officier qui signe ICI — jamais celle de
    // l'instructeur, jamais dans l'attestation elle-même (voir migration
    // 008_signature_officier.sql).
    const { rows: sig } = await db.query('SELECT signature_image FROM agent_mairie WHERE id = $1', [officier.id]);
    const signatureImage = sig[0]?.signature_image || null;

    let attributs;
    if (d.type_document === 'DeclarationNaissance') {
      try {
        attributs = await signerDeclaration(d, { etabliPar: ag[0], delivrePar: officier });
      } catch (err) {
        if (err instanceof RegistreIndisponible) return erreur(res, 503, 'Registre national injoignable : signature reportée');
        throw err;
      }
    } else if (d.type_document === 'DeclarationDeces') {
      try {
        attributs = await signerDeces(d, { etabliPar: ag[0], delivrePar: officier });
      } catch (err) {
        if (err instanceof RegistreIndisponible) return erreur(res, 503, 'Registre national injoignable : signature reportée');
        if (err instanceof ErreurMetier) return erreur(res, 409, err.message);
        throw err;
      }
    } else if (d.type_document === 'DeclarationMariage') {
      try {
        attributs = await signerMariage(d, { etabliPar: ag[0], delivrePar: officier });
      } catch (err) {
        if (err instanceof RegistreIndisponible) return erreur(res, 503, 'Registre national injoignable : signature reportée');
        if (err instanceof ErreurMetier) return erreur(res, 409, err.message);
        throw err;
      }
    } else if (d.type_document === 'DeclarationResidence') {
      try {
        attributs = await signerResidence(d, { etabliPar: ag[0], delivrePar: officier });
      } catch (err) {
        if (err instanceof RegistreIndisponible) return erreur(res, 503, 'Registre national injoignable : signature reportée');
        if (err instanceof ErreurMetier) return erreur(res, 409, err.message);
        throw err;
      }
    } else {
      // Relire le registre au moment de signer, et non se fier à ce qu'on a
      // lu à l'instruction : une filiation corrigée entre-temps doit figurer
      // sur l'acte, et une personne radiée ne doit pas en recevoir.
      let r;
      try {
        r = await identiteParUin(d.uin_concerne);
      } catch (err) {
        if (err instanceof RegistreIndisponible) return erreur(res, 503, 'Registre national injoignable : signature reportée');
        throw err;
      }
      if (!r) return erreur(res, 409, "La personne concernée n'est plus enrôlée au registre national");
      if (!(r.filiation || []).some((p) => p.role === 'PERE' || p.role === 'MERE')) {
        return erreur(res, 409, 'Filiation absente au registre : un acte de naissance ne peut être délivré sans père ni mère');
      }
      attributs = composer(r, d.uin_concerne, { etabliPar: ag[0], delivrePar: officier });
    }

    const typeActe = d.type_document === 'DeclarationDeces' ? 'ActeDeces'
      : d.type_document === 'DeclarationMariage' ? 'ActeMariage'
      : d.type_document === 'DeclarationResidence' ? 'AttestationResidence' : 'ActeNaissance';

    const acte = await db.transaction(async (client) => {
      // Le verrou, puis la relecture de l'état : deux officiers qui signent au
      // même instant n'émettent pas deux actes.
      const { rows: verrou } = await client.query(
        "SELECT id FROM dossier WHERE id = $1 AND statut = 'A_SIGNER' FOR UPDATE", [d.id]);
      if (!verrou.length) return null;

      const { rows: pos } = await client.query("SELECT nextval('seq_index_statut_mairie') AS n");
      const position = Number(pos[0].n);
      const id = crypto.randomUUID();
      const { vcJsonLd, vcJwt } = await ssi.signerActe({ attributs, statut: statut.bloc(position), type: typeActe });

      await client.query(
        `INSERT INTO acte_delivre (id, dossier_id, type_vc, credential_id, vc_jsonld, vc_jwt,
                                   index_statut, etabli_par, signe_par)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [id, d.id, typeActe, `urn:uuid:${id}`, JSON.stringify(vcJsonLd), vcJwt, position, d.instruit_par, officier.id]);
      await client.query("UPDATE dossier SET statut = 'SIGNE', maj_le = NOW() WHERE id = $1", [d.id]);
      await journaliser(client, d.id, officier.id, 'SIGNE', `acte signé - position de révocation ${position}`);
      await enfiler(client, d.id, 'DELIVRE', {
        statut: 'SIGNE',
        attestation: { credential_id: `urn:uuid:${id}`, index_statut: position, vc_jsonld: vcJsonLd, vc_jwt: vcJwt,
                       signature_image: signatureImage },
      });
      return { id, position, vcJsonLd };
    });
    if (!acte) return erreur(res, 409, 'Le dossier a changé entre-temps');

    console.log(`[mairie] acte signé — dossier ${d.reference_guichet}, position ${acte.position}`);
    return res.status(201).json({ success: true, acte: {
      id: acte.id, index_statut: acte.position, emetteur: ssi.DID,
      etabli_par: attributs.etabli_par, delivre_par: attributs.delivre_par,
      vc_jsonld: acte.vcJsonLd,
    } });
  } catch (err) {
    console.error('[mairie] signature :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};

// ─── Les actes délivrés ──────────────────────────────────────────────

/** GET /actes — les actes signés par la mairie, sans leurs mentions. */
exports.lister = async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT a.id, a.dossier_id, d.reference_guichet, a.type_vc, a.index_statut, a.statut, a.delivre_le,
              a.revoque_le, a.motif_revocation,
              e.prenom || ' ' || e.nom AS etabli_par, s.prenom || ' ' || s.nom AS signe_par
         FROM acte_delivre a JOIN dossier d ON d.id = a.dossier_id
         JOIN agent_mairie e ON e.id = a.etabli_par JOIN agent_mairie s ON s.id = a.signe_par
        ORDER BY a.delivre_le DESC LIMIT 200`);
    const { rows: repris } = await db.query(
      `SELECT index_statut, credential_id, type_vc, delivre_le, statut, revoque_le, motif_revocation
         FROM acte_repris ORDER BY index_statut`);
    return res.json({ success: true, actes: rows, actes_repris: repris });
  } catch (err) {
    console.error('[mairie] liste des actes :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};

/**
 * Révoquer (POST) ou rétablir (DELETE) un acte délivré par la mairie.
 * Le motif est exigé dans les deux sens : rétablir un acte, c'est revenir
 * sur une décision, et cela se justifie autant que la prendre.
 */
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
    console.error('[mairie] révocation :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};
exports.revoquer = basculer(true);
exports.retablir = basculer(false);

/**
 * Les actes signés par le guichet avant le déplacement de la clé. La mairie
 * est désormais la seule à pouvoir les révoquer ; ils n'ont pas de dossier
 * ici, donc pas d'événement : la liste publiée fait foi.
 */
const basculerRepris = (revoquer) => async (req, res) => {
  const { motif } = req.body || {};
  if (!motifValide(motif)) return erreur(res, 422, 'Motif requis (5 à 500 caractères)');
  const index = Number(req.params.index);
  if (!Number.isInteger(index) || index < 0 || index >= 65536) return erreur(res, 404, 'Acte inconnu');
  try {
    const { rows } = await db.query(
      revoquer
        ? `UPDATE acte_repris SET statut = 'REVOQUE', revoque_le = NOW(), motif_revocation = $2, revoque_par = $3
            WHERE index_statut = $1 AND statut = 'VALIDE' RETURNING index_statut`
        : `UPDATE acte_repris SET statut = 'VALIDE', revoque_le = NULL, motif_revocation = NULL, revoque_par = NULL
            WHERE index_statut = $1 AND statut = 'REVOQUE' RETURNING index_statut`,
      revoquer ? [index, motif.trim(), req.agent.id] : [index]);
    if (!rows.length) return erreur(res, 409, 'Acte inconnu, ou déjà dans cet état');
    console.log(`[mairie] acte repris ${index} ${revoquer ? 'révoqué' : 'rétabli'} par ${req.agent.email} — ${motif.trim()}`);
    statut.oublier();
    return res.json({ success: true, index_statut: index, statut: revoquer ? 'REVOQUE' : 'VALIDE' });
  } catch (err) {
    console.error('[mairie] révocation (acte repris) :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};
exports.revoquerRepris = basculerRepris(true);
exports.retablirRepris = basculerRepris(false);

/** GET /statut/1 — PUBLIC : un vérificateur n'a pas de compte à la mairie. */
exports.liste = async (req, res) => {
  if (!ssi.disponible()) return res.status(503).json({ error: 'status_list_unavailable' });
  try {
    const vc = await statut.liste();
    // Cinq minutes au plus : une révocation doit se propager en minutes.
    res.set('Cache-Control', 'public, max-age=300');
    return res.json(vc);
  } catch (err) {
    console.error('[mairie] liste de révocation :', err.message);
    return res.status(500).json({ error: 'status_list_unavailable' });
  }
};
