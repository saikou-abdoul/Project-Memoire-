// ══════════════════════════════════════════════════════════════
// LE CONTRÔLE DU DÉLAI DE DÉCLARATION (Code de l'Enfant, art. 103)
//
// Une déclaration de naissance n'a pas de tiers à vérifier — le déclarant
// agit pour son propre enfant, pas pour autrui : l'art. 209 ne s'applique
// pas. Ce qui s'y substitue est un délai : deux mois depuis la naissance,
// passé lequel l'officier ne peut plus dresser l'acte sans un jugement
// supplétif (Code civil, art. 201).
//
// Le registre n'atteste ni l'un ni l'autre — il n'a encore jamais entendu
// parler de cet enfant. Dans les délais, rien à vérifier : CONFIRME, comme
// un lien de filiation retrouvé au registre. Hors délai, le jugement
// supplétif est une pièce qu'un humain doit avoir examinée — A_VERIFIER,
// exactement comme un acte de mariage pour un conjoint.
//
// Même forme que le contrôle de l'art. 209 : la suite du circuit
// (transmettre, rejeter) n'a pas besoin de savoir de quel dossier il s'agit.
// ══════════════════════════════════════════════════════════════

function controlerDelai(dossier) {
  const base = { qualite: null, controle_le: new Date().toISOString(), source: 'déclaration du guichet' };
  if (!dossier.hors_delai) {
    return { ...base, resultat: 'CONFIRME',
      raison: 'déclaration dans le délai légal de deux mois (Code de l\'Enfant, art. 103)' };
  }
  return { ...base, resultat: 'A_VERIFIER',
    raison: 'déclaration au-delà du délai légal de deux mois (Code de l\'Enfant, art. 103)',
    piece_exigee: 'jugement supplétif tenant lieu d\'acte de naissance (Code civil, art. 201)' };
}

// ══════════════════════════════════════════════════════════════
// LE DÉLAI DE DÉCLARATION D'UN DÉCÈS (Code civil guinéen) — trois jours.
// Passé ce délai, l'officier ne peut transcrire la déclaration qu'au vu
// d'un jugement du tribunal compétent du lieu du décès (ou, à défaut, de la
// résidence du demandeur). Même logique que le délai de naissance : dans
// les temps, rien à vérifier ; hors délai, le jugement est une pièce que
// l'agent doit avoir examinée.
// ══════════════════════════════════════════════════════════════
function controlerDelaiDeces(dossier) {
  const base = { qualite: null, controle_le: new Date().toISOString(), source: 'déclaration du guichet' };
  if (!dossier.hors_delai) {
    return { ...base, resultat: 'CONFIRME',
      raison: 'déclaration dans le délai légal de trois jours (Code civil)' };
  }
  return { ...base, resultat: 'A_VERIFIER',
    raison: 'déclaration au-delà du délai légal de trois jours (Code civil)',
    piece_exigee: 'jugement du tribunal compétent (lieu du décès, ou à défaut résidence du demandeur)' };
}

module.exports = { controlerDelai, controlerDelaiDeces };
