// ══════════════════════════════════════════════════════════════
// LE CONTRÔLE DU MARIAGE (Code civil de 2019)
//
// Trois conditions, vérifiées ici pour donner un retour à l'agent avant
// qu'il tente de signer — le registre revalidera tout de toute façon au
// moment de l'enregistrement (POST /mariages) : c'est lui qui a le dernier
// mot, jamais la mairie. Ce contrôle est donc préventif, pas une décision.
//
//   âge          18 ans révolus, pour les deux ;
//   parenté      ni lien direct (parent-enfant), ni parent commun (fratrie) ;
//   statut       l'épouse n'a aucun mariage actif ; l'époux, selon le
//                régime déclaré (monogame : aucun ; polygame : moins de
//                quatre, et le consentement coché s'il en a déjà une).
//
// Même forme que le contrôle de l'art. 209 : CONFIRME ou NON_FONDE,
// jamais A_VERIFIER — il n'y a ici aucune pièce à produire, la déclaration
// de polygamie étant, par décision, purement déclarative (une case cochée).
// ══════════════════════════════════════════════════════════════
const { identiteParUin, IDENTIFIANT } = require('./registre');

const PARENTS = ['PERE', 'MERE'];

function age(dateNaissance) {
  if (!dateNaissance) return null;
  const n = new Date(dateNaissance);
  if (Number.isNaN(n.getTime())) return null;
  const aujourdhui = new Date();
  let a = aujourdhui.getFullYear() - n.getFullYear();
  if (aujourdhui.getMonth() < n.getMonth()
      || (aujourdhui.getMonth() === n.getMonth() && aujourdhui.getDate() < n.getDate())) a -= 1;
  return a;
}

/** Numéros d'identification des parents connus — PERE/MERE seulement. */
const parentsIdentifies = (personne) => new Set(
  (personne.filiation || []).filter((p) => PARENTS.includes(p.role) && p.numero_identification)
    .map((p) => p.numero_identification));

/**
 * Le contrôle complet d'un dossier de mariage. Lève RegistreIndisponible
 * si le registre ne répond pas — on ne qualifie rien plutôt que de
 * qualifier à tort.
 *
 * `qui` vaut 'EPOUX' ou 'EPOUSE' : le rôle du demandeur (uin_demandeur),
 * dossier.uin_concerne étant l'autre conjoint.
 */
async function controlerMariage(dossier, lire = identiteParUin) {
  const base = { qualite: dossier.qualite_demandeur, controle_le: new Date().toISOString(),
    source: `registre national, poste ${IDENTIFIANT}` };
  const resultat = (r, raison, suppl = {}) => ({ ...base, resultat: r, raison, ...suppl });

  const [epouxUin, epouseUin] = dossier.qualite_demandeur === 'EPOUX'
    ? [dossier.uin_demandeur, dossier.uin_concerne]
    : [dossier.uin_concerne, dossier.uin_demandeur];

  const epoux = await lire(epouxUin);
  if (!epoux) {
    return { epoux: null, epouse: null,
      controle: resultat('NON_FONDE', 'l\'époux n\'est pas enrôlé au registre national') };
  }
  const epouse = await lire(epouseUin);
  if (!epouse) {
    return { epoux, epouse: null,
      controle: resultat('NON_FONDE', 'l\'épouse n\'est pas enrôlée au registre national') };
  }

  const ageEpoux = age(epoux.date_naissance);
  if (ageEpoux == null || ageEpoux < 18) {
    return { epoux, epouse, controle: resultat('NON_FONDE',
      'l\'époux n\'a pas l\'âge matrimonial légal (18 ans, Code civil)') };
  }
  const ageEpouse = age(epouse.date_naissance);
  if (ageEpouse == null || ageEpouse < 18) {
    return { epoux, epouse, controle: resultat('NON_FONDE',
      'l\'épouse n\'a pas l\'âge matrimonial légal (18 ans, Code civil)') };
  }

  const parentsEpoux = parentsIdentifies(epoux);
  const parentsEpouse = parentsIdentifies(epouse);
  if (parentsEpoux.has(epouseUin) || parentsEpouse.has(epouxUin)) {
    return { epoux, epouse, controle: resultat('NON_FONDE',
      'lien de parenté directe entre les deux identités — mariage interdit (Code civil)') };
  }
  const commun = [...parentsEpoux].some((id) => parentsEpouse.has(id));
  if (commun) {
    return { epoux, epouse, controle: resultat('NON_FONDE',
      'parent commun entre les deux identités — mariage interdit (Code civil)') };
  }

  if ((epouse.mariages_actifs || 0) > 0) {
    return { epoux, epouse, controle: resultat('NON_FONDE', 'l\'épouse est déjà mariée') };
  }
  const mariagesEpoux = epoux.mariages_actifs || 0;
  if (dossier.declaration?.regime === 'MONOGAME' && mariagesEpoux > 0) {
    return { epoux, epouse, controle: resultat('NON_FONDE',
      'l\'époux est déjà marié — un nouveau mariage suppose le régime polygame') };
  }
  if (dossier.declaration?.regime === 'POLYGAME') {
    if (mariagesEpoux >= 4) {
      return { epoux, epouse, controle: resultat('NON_FONDE',
        'l\'époux a atteint le maximum de quatre épouses (Code civil)') };
    }
    if (mariagesEpoux > 0 && !dossier.declaration?.consentement_polygame) {
      return { epoux, epouse, controle: resultat('NON_FONDE',
        'le consentement de la ou des épouse(s) actuelle(s) est requis (case non cochée)') };
    }
  }

  return { epoux, epouse, controle: resultat('CONFIRME',
    'les deux identités sont enrôlées, majeures, sans lien de parenté ni empêchement matrimonial constatés') };
}

module.exports = { controlerMariage, age };
