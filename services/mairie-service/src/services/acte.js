// ══════════════════════════════════════════════════════════════
// LA COMPOSITION D'UNE COPIE D'ACTE DE NAISSANCE
//
// Toutes les mentions viennent du REGISTRE, lues au moment de signer, et
// portent sur la PERSONNE CONCERNÉE — non sur le demandeur. C'est la
// correction de l'anomalie constatée au guichet, où l'acte d'un enfant
// sortait au nom du parent qui le demandait : il était composé à partir de
// l'UIN du demandeur.
// ══════════════════════════════════════════════════════════════

const QUALITE_ROLE = {
  AGENT_ETAT_CIVIL: "Agent de l'état civil",
  OFFICIER_ETAT_CIVIL: "Officier de l'état civil",
};

/** Ce qui s'imprime sous un nom : « Maire, officier de l'état civil ». */
function qualite(agent) {
  const base = QUALITE_ROLE[agent.role] || 'Agent';
  return agent.fonction ? `${agent.fonction}, ${base.charAt(0).toLowerCase()}${base.slice(1)}` : base;
}

const personne = (agent) => ({
  nom: String(agent.nom),
  ...(agent.prenom ? { prenom: String(agent.prenom) } : {}),
  qualite: qualite(agent),
});

/** Un parent est une personne sur l'acte, pas une ligne de table. */
function mention(filiation, role) {
  const p = (filiation || []).find((x) => x.role === role);
  if (!p) return null;
  const m = { nom: p.nom };
  for (const k of ['prenom', 'date_naissance', 'nationalite', 'profession', 'lien_parente']) {
    if (p[k] != null && p[k] !== '') m[k] = p[k];
  }
  return m;
}

/**
 * La nationalité de l'enfant, déduite de celle de ses parents.
 *
 * Est guinéen d'origine l'enfant né d'un père ou d'une mère guinéen : il
 * suffit donc qu'UN parent inscrit au registre soit de nationalité guinéenne.
 * Le registre, lui, ne tient la nationalité que des parents.
 *
 * Seule la nationalité guinéenne est déduite. Celle d'un enfant de deux
 * parents étrangers dépend de la loi de leur pays, que la mairie n'applique
 * pas : la mention est alors omise plutôt que devinée.
 */
function nationaliteParFiliation(filiation) {
  const guineen = (v) => /^guin[ée]en(ne)?$/i.test(String(v || '').trim());
  return (filiation || []).some((p) => (p.role === 'PERE' || p.role === 'MERE') && guineen(p.nationalite))
    ? 'Guinéenne' : null;
}

/**
 * Les mentions de l'acte. `r` est l'identité lue au registre pour la
 * personne concernée ; `etabliPar` l'agent qui a instruit, `delivrePar`
 * l'officier qui signe.
 *
 * La nationalité de l'enfant n'est pas une donnée du registre : elle est
 * DÉDUITE de la filiation (voir nationaliteParFiliation), et omise quand la
 * filiation ne permet pas de la déduire. Le guichet l'écrivait autrefois par
 * défaut (« Guinéenne »), c'est-à-dire qu'il affirmait ce que rien n'établissait.
 */
function composer(r, uin, { etabliPar, delivrePar }) {
  const jour = (v) => (v ? String(v).slice(0, 10) : null);
  const source = {
    nom: r.nom,
    prenom: r.prenom,
    sexe: r.sexe,
    nationalite: nationaliteParFiliation(r.filiation),
    date_naissance: jour(r.date_naissance),
    heure_naissance: r.heure_naissance ? String(r.heure_naissance).slice(0, 5) : null,
    lieu_naissance: r.lieu_naissance,
    sous_prefecture_naissance: r.sous_prefecture_naissance,
    prefecture_naissance: r.prefecture_naissance,
    region_naissance: r.region_naissance,
    numero_acte: r.numero_acte,
    acte_dresse_le: jour(r.acte_dresse_le),
    officier_etat_civil: r.officier_etat_civil,
    pere: mention(r.filiation, 'PERE'),
    mere: mention(r.filiation, 'MERE'),
    declarant: mention(r.filiation, 'DECLARANT'),
    uin,
    etabli_par: personne(etabliPar),
    delivre_par: personne(delivrePar),
  };
  return Object.fromEntries(Object.entries(source).filter(([, v]) => v != null && v !== ''));
}

/**
 * Les mentions d'un acte de décès. `defunt` est l'identité lue au registre
 * pour la personne concernée — ses propres mentions de naissance y
 * figurent déjà, l'acte de décès les reprend plutôt que de les redemander.
 * `demandeur` est le déclarant, s'il a pu être identifié au registre ; sans
 * lui, la mention est omise plutôt qu'inventée.
 */
function composerDeces(defunt, demandeur, uin,
    { etabliPar, delivrePar, numeroActe, dateDeces, heureDeces, lieuDeces, officierEtatCivil }) {
  const jour = (v) => (v ? String(v).slice(0, 10) : null);
  const source = {
    nom: defunt.nom,
    prenom: defunt.prenom,
    sexe: defunt.sexe,
    date_naissance: jour(defunt.date_naissance),
    lieu_naissance: defunt.lieu_naissance,
    uin,
    date_deces: jour(dateDeces),
    heure_deces: heureDeces ? String(heureDeces).slice(0, 5) : null,
    lieu_deces: lieuDeces,
    numero_acte: numeroActe,
    acte_dresse_le: jour(new Date().toISOString()),
    officier_etat_civil: officierEtatCivil,
    declarant: demandeur ? { nom: demandeur.nom, ...(demandeur.prenom ? { prenom: demandeur.prenom } : {}) } : null,
    etabli_par: personne(etabliPar),
    delivre_par: personne(delivrePar),
  };
  return Object.fromEntries(Object.entries(source).filter(([, v]) => v != null && v !== ''));
}

/**
 * Les mentions d'un acte de mariage. `epoux` et `epouse` sont les deux
 * identités lues au registre au moment de signer — leurs propres mentions
 * de naissance ET leur filiation y figurent déjà (« fils de… et de… »,
 * comme sur l'acte ONECI), tirées de ce que le registre sait d'eux, jamais
 * ressaisies. Profession, nationalité et domicile, eux, ne sont pas tenus
 * par le registre : ils restent déclaratifs.
 */
function composerMariage(epoux, epouse, {
  etabliPar, delivrePar, numeroActe, dateMariage, lieuMariage, regionMariage, prefectureMariage,
  sousPrefectureMariage, regime, consentementPolygame,
  professionEpoux, nationaliteEpoux, domicileEpoux, professionEpouse, nationaliteEpouse, domicileEpouse,
  dotEspeces, dotNature, contratMariage, notaire, temoinEpoux, temoinEpouse, officierEtatCivil,
}) {
  const jour = (v) => (v ? String(v).slice(0, 10) : null);
  // L'UIN de chacun, contrairement à l'acte de naissance (où l'enfant n'en
  // a pas encore) : les deux conjoints sont déjà enrôlés, et le porter ici
  // permet au guichet de vérifier que l'acte reçu porte bien sur les deux
  // identités attendues — pas seulement sur un couple de noms.
  const conjoint = (p, profession, nationalite, domicile) => Object.fromEntries(Object.entries({
    nom: p.nom, prenom: p.prenom, date_naissance: jour(p.date_naissance), lieu_naissance: p.lieu_naissance,
    uin: p.uin, profession, nationalite, adresse: domicile,
    pere: mention(p.filiation, 'PERE'), mere: mention(p.filiation, 'MERE'),
  }).filter(([, v]) => v != null && v !== ''));
  const temoin = (t) => (t?.nom ? Object.fromEntries(Object.entries(
    { nom: t.nom, prenom: t.prenom, piece_identite: t.piece_identite }).filter(([, v]) => v != null && v !== '')) : null);
  const source = {
    epoux: conjoint(epoux, professionEpoux, nationaliteEpoux, domicileEpoux),
    epouse: conjoint(epouse, professionEpouse, nationaliteEpouse, domicileEpouse),
    date_mariage: jour(dateMariage),
    lieu_mariage: lieuMariage,
    region_mariage: regionMariage,
    prefecture_mariage: prefectureMariage,
    sous_prefecture_mariage: sousPrefectureMariage,
    regime_matrimonial: regime,
    // Vrai seulement s'il avait un sens à l'enregistrer : un régime
    // monogame ne pose jamais la question du consentement d'une épouse
    // déjà là.
    consentement_polygame: regime === 'POLYGAME' ? consentementPolygame : null,
    dot_especes: dotEspeces,
    dot_nature: dotNature,
    contrat_mariage: contratMariage,
    notaire: contratMariage === 'AVEC_CONTRAT' ? notaire : null,
    temoin_epoux: temoin(temoinEpoux),
    temoin_epouse: temoin(temoinEpouse),
    numero_acte: numeroActe,
    acte_dresse_le: jour(new Date().toISOString()),
    officier_etat_civil: officierEtatCivil,
    etabli_par: personne(etabliPar),
    delivre_par: personne(delivrePar),
  };
  return Object.fromEntries(Object.entries(source).filter(([, v]) => v != null && v !== ''));
}

/**
 * Les mentions d'une attestation de résidence. `demandeur` est l'identité
 * lue au registre au moment de signer — nom, naissance et filiation en
 * viennent, comme pour les autres actes. Profession, secteur, concession et
 * motif restent déclaratifs : le registre ne tient pas où vit quelqu'un.
 */
function composerResidence(demandeur, { etabliPar, delivrePar, numeroActe, officierEtatCivil,
    profession, secteur, concession, motif }) {
  const jour = (v) => (v ? String(v).slice(0, 10) : null);
  const source = {
    nom: demandeur.nom,
    prenom: demandeur.prenom,
    date_naissance: jour(demandeur.date_naissance),
    lieu_naissance: demandeur.lieu_naissance,
    uin: demandeur.uin,
    pere: mention(demandeur.filiation, 'PERE'),
    mere: mention(demandeur.filiation, 'MERE'),
    profession,
    secteur,
    concession,
    motif,
    numero_document: numeroActe,
    acte_dresse_le: jour(new Date().toISOString()),
    officier_etat_civil: officierEtatCivil,
    etabli_par: personne(etabliPar),
    delivre_par: personne(delivrePar),
  };
  return Object.fromEntries(Object.entries(source).filter(([, v]) => v != null && v !== ''));
}

module.exports = { composer, composerDeces, composerMariage, composerResidence, qualite, nationaliteParFiliation };
