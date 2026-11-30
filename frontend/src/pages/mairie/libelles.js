// Les mots de la mairie. Les codes restent ceux de l'API ; l'écran parle
// la langue des agents.

export const ROLES = {
  AGENT_ETAT_CIVIL: "Agent de l'état civil",
  OFFICIER_ETAT_CIVIL: "Officier de l'état civil",
  ADMIN_MAIRIE: 'Administrateur de la mairie',
};

export const STATUTS = {
  RECU:           ['Reçu', 'recu'],
  EN_INSTRUCTION: ['En instruction', 'instruction'],
  A_SIGNER:       ['À signer', 'signer'],
  SIGNE:          ['Signé - en cours de remise', 'signe'],
  DELIVRE:        ['Délivré', 'delivre'],
  REJETE:         ['Rejeté', 'rejete'],
};

// Code civil de 2019, art. 209 — ce que le demandeur a déclaré être.
export const QUALITES = {
  INTERESSE:  'La personne elle-même',
  ASCENDANT:  'Ascendant (parent, grand-parent)',
  DESCENDANT: 'Descendant (enfant, petit-enfant)',
  CONJOINT:   'Conjoint',
  TUTEUR:     'Tuteur ou représentant légal',
};

export const CONTROLES = {
  CONFIRME:   ['Lien confirmé au registre', 'confirme'],
  A_VERIFIER: ['À vérifier sur pièce', 'verifier'],
  NON_FONDE:  ['Non fondé', 'non-fonde'],
};

export const ACTIONS = {
  RECU: 'Reçu du guichet',
  EN_INSTRUCTION: 'Instruction ouverte',
  CONTROLE_209_REFAIT: 'Contrôle de l\'art. 209 refait',
  A_SIGNER: 'Transmis pour signature',
  RENVOYE: 'Renvoyé en instruction',
  REJETE: 'Rejeté',
  SIGNE: 'Acte signé',
  DELIVRE: 'Reçu par le guichet',
  ACTE_REVOQUE: 'Acte révoqué',
  ACTE_RETABLI: 'Acte rétabli',
  PIECE_CONSULTEE: 'Pièce consultée',
  EVENEMENT_RELANCE: 'Événement relancé',
};

const LIENS = { PERE: 'père', MERE: 'mère' };
/** ['PERE', 'MERE'] — la mère du père — se lit « mère du père ». */
export function lien(chemin) {
  if (!chemin?.length) return null;
  const [premier, ...suite] = [...chemin].reverse();
  return [LIENS[premier], ...suite.map((r) => (r === 'PERE' ? 'du père' : 'de la mère'))].join(' ');
}

export const date = (v) => (v ? new Date(v).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '-');
export const dateHeure = (v) => (v ? new Date(v).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : '-');
