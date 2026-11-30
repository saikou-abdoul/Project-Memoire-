// ══════════════════════════════════════════════════════════════
// LA COMPOSITION DU PERMIS DE CONDUIRE
//
// L'identité vient du REGISTRE, lue au moment de signer. Ce qui est propre
// au permis (catégorie, examen médical, examen théorique/pratique) est
// déclaratif — saisi par l'agent qui instruit, jamais lu d'un autre
// système : la DNTT et le centre médical restent hors de la plateforme.
// ══════════════════════════════════════════════════════════════

const QUALITE_ROLE = {
  AGENT_SIGPC: 'Agent du centre SIGPC',
  // Le signataire du permis, d'après le document réel : « Direction
  // Nationale des Transports Terrestres », signé par « Le Directeur
  // National » — pas un responsable de centre SIGPC (qui enrôle et imprime,
  // mais ne signe pas l'autorité délivrée).
  DIRECTEUR_DNTT: 'Directeur National (DNTT)',
};

function qualite(agent) {
  return QUALITE_ROLE[agent.role] || 'Agent';
}

const personne = (agent) => ({
  nom: String(agent.nom),
  ...(agent.prenom ? { prenom: String(agent.prenom) } : {}),
  qualite: qualite(agent),
});

/** Un parent est une personne sur le permis, pas une ligne de table. */
function mention(filiation, role) {
  const p = (filiation || []).find((x) => x.role === role);
  if (!p) return null;
  const m = { nom: p.nom };
  for (const k of ['prenom']) {
    if (p[k] != null && p[k] !== '') m[k] = p[k];
  }
  return m;
}

/**
 * Les mentions du permis. `demandeur` est l'identité lue au registre ;
 * `etabliPar` l'agent qui a instruit, `delivrePar` le responsable qui signe.
 */
function composerPermisConduire(demandeur, {
  etabliPar, delivrePar, numeroDocument, categorie,
  examenMedicalValide, examenReussi, dateExamen,
}) {
  const jour = (v) => (v ? String(v).slice(0, 10) : null);
  const source = {
    nom: demandeur.nom,
    prenom: demandeur.prenom,
    date_naissance: jour(demandeur.date_naissance),
    lieu_naissance: demandeur.lieu_naissance,
    uin: demandeur.uin,
    // Le portrait de l'enrôlement d'origine — jamais une nouvelle capture :
    // un permis « biométrique » réutilise l'identité biométrique déjà
    // enrôlée au registre national, il n'en crée pas une seconde.
    face: demandeur.portrait || null,
    pere: mention(demandeur.filiation, 'PERE'),
    mere: mention(demandeur.filiation, 'MERE'),
    categorie_permis: categorie,
    examen_medical_valide: examenMedicalValide,
    examen_reussi: examenReussi,
    date_examen: jour(dateExamen),
    numero_document: numeroDocument,
    acte_dresse_le: jour(new Date().toISOString()),
    etabli_par: personne(etabliPar),
    delivre_par: personne(delivrePar),
  };
  return Object.fromEntries(Object.entries(source).filter(([, v]) => v != null && v !== ''));
}

module.exports = { composerPermisConduire, qualite };
