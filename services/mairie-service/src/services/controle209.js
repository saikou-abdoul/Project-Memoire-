// ══════════════════════════════════════════════════════════════
// LE CONTRÔLE DE L'ARTICLE 209 (Code civil de 2019)
//
// « Seuls peuvent obtenir copie de l'acte de naissance d'autrui […] les
// ascendants et descendants en ligne directe, le conjoint, le tuteur ou le
// représentant légal […]. »
//
// Le demandeur DÉCLARE sa qualité au guichet. Ici, on confronte cette
// déclaration au registre. Trois résultats, et aucun n'est une décision :
//
//   CONFIRME    le registre établit le lien déclaré ;
//   A_VERIFIER  le registre ne permet pas de l'établir — la preuve est dans
//               une pièce, que l'agent doit examiner ;
//   NON_FONDE   le dossier ne peut pas aboutir en l'état (personne concernée
//               absente du registre, déclaration contradictoire).
//
// Le système qualifie ; l'agent décide. Et ce qui est conservé du contrôle
// ne contient AUCUN nom : des rôles, un degré, une raison. L'identité reste
// au registre.
// ══════════════════════════════════════════════════════════════
const { identiteParUin, IDENTIFIANT } = require('./registre');

const PARENTS = ['PERE', 'MERE'];   // DECLARANT n'est pas un lien de parenté
const DEGRE_MAX = 2;                // parents, puis grands-parents

const PIECES = {
  ASCENDANT:  'livret de famille, ou acte de naissance établissant le lien',
  DESCENDANT: 'livret de famille, ou acte de naissance du demandeur',
  CONJOINT:   'acte de mariage',
  TUTEUR:     'décision de tutelle ou de représentation légale',
};

/**
 * Cherche `uinAncetre` parmi les ascendants de `personne`, jusqu'au degré 2.
 * Rend le chemin (ex. ['MERE'] ou ['PERE', 'MERE'] pour la grand-mère
 * paternelle), ou null.
 *
 * Seul le numéro d'identification relie un parent au registre ; un parent
 * décrit par son seul nom ne peut pas être reconnu — c'est la limite
 * déclarée à la section 8 de l'étude.
 */
async function cheminAscendant(personne, uinAncetre, degre = 1, lire = identiteParUin) {
  const parents = (personne.filiation || []).filter((p) => PARENTS.includes(p.role));
  for (const p of parents) {
    if (p.numero_identification && p.numero_identification === uinAncetre) return [p.role];
  }
  if (degre >= DEGRE_MAX) return null;
  for (const p of parents) {
    if (!p.numero_identification) continue;
    const parent = await lire(p.numero_identification);
    if (!parent) continue;
    const suite = await cheminAscendant(parent, uinAncetre, degre + 1, lire);
    if (suite) return [p.role, ...suite];
  }
  return null;
}

// Le chemin se lit depuis le descendant ; la phrase, depuis l'ascendant :
// ['PERE', 'MERE'] — la mère de son père — donne « mère du père ».
const LIBELLE = { PERE: 'père', MERE: 'mère' };
const COMPLEMENT = { PERE: 'du père', MERE: 'de la mère' };
const decrire = (chemin) => {
  const [premier, ...suite] = [...chemin].reverse();
  return [LIBELLE[premier], ...suite.map((r) => COMPLEMENT[r])].join(' ');
};

/** Nombre de parents décrits sans numéro d'identification — utile à l'agent. */
const nonRelies = (personne) => (personne.filiation || [])
  .filter((p) => PARENTS.includes(p.role) && !p.numero_identification).length;

/**
 * Le contrôle complet d'un dossier. Lève RegistreIndisponible si le
 * registre ne répond pas : dans ce cas on ne qualifie rien, plutôt que de
 * qualifier à tort.
 *
 * Rend { controle, concerne, demandeur } — les deux identités servent à
 * l'affichage de l'instruction et ne sont PAS enregistrées.
 */
async function controler(dossier, lire = identiteParUin) {
  const base = {
    qualite: dossier.qualite_demandeur,
    controle_le: new Date().toISOString(),
    source: `registre national, poste ${IDENTIFIANT}`,
  };
  const resultat = (r, raison, suppl = {}) => ({ ...base, resultat: r, raison, ...suppl });

  const concerne = await lire(dossier.uin_concerne);
  if (!concerne) {
    return { concerne: null, demandeur: null,
      controle: resultat('NON_FONDE', 'la personne concernée n\'est pas enrôlée au registre national : '
        + 'aucun acte ne peut être délivré sur ce fondement') };
  }

  const q = dossier.qualite_demandeur;
  if (q === 'INTERESSE') {
    // Le dépôt a déjà refusé un INTERESSE dont les deux UIN diffèrent ;
    // le contrôle le redit, pour ne dépendre de personne.
    return { concerne, demandeur: concerne,
      controle: dossier.uin_demandeur === dossier.uin_concerne
        ? resultat('CONFIRME', 'le demandeur est la personne concernée')
        : resultat('NON_FONDE', 'le demandeur n\'est pas la personne concernée') };
  }

  const demandeur = await lire(dossier.uin_demandeur);
  if (!demandeur) {
    return { concerne, demandeur: null,
      controle: resultat('NON_FONDE', 'le demandeur n\'est pas enrôlé au registre national') };
  }

  if (q === 'ASCENDANT' || q === 'DESCENDANT') {
    // Ascendant : le demandeur est dans l'ascendance du concerné.
    // Descendant : le concerné est dans l'ascendance du demandeur.
    const [bas, haut] = q === 'ASCENDANT' ? [concerne, dossier.uin_demandeur] : [demandeur, dossier.uin_concerne];
    const chemin = await cheminAscendant(bas, haut, 1, lire);
    if (chemin) {
      const lien = decrire(chemin);
      return { concerne, demandeur, controle: resultat('CONFIRME',
        q === 'ASCENDANT'
          ? `le demandeur est inscrit comme ${lien} de la personne concernée`
          : `la personne concernée est inscrite comme ${lien} du demandeur`,
        { lien: chemin, degre: chemin.length }) };
    }
    const n = nonRelies(bas);
    return { concerne, demandeur, controle: resultat('A_VERIFIER',
      `le registre n'établit pas le lien jusqu'au ${DEGRE_MAX}e degré`
        + (n ? ` (${n} parent(s) inscrit(s) sans numéro d'identification)` : ''),
      { piece_exigee: PIECES[q] }) };
  }

  // Conjoint, tuteur : le registre ne tient ni les mariages ni les tutelles.
  return { concerne, demandeur, controle: resultat('A_VERIFIER',
    `le registre ne tient pas les ${q === 'CONJOINT' ? 'mariages' : 'tutelles'}`,
    { piece_exigee: PIECES[q] }) };
}

module.exports = { controler, cheminAscendant };
