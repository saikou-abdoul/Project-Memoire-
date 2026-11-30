// Les mots du centre SIGPC. Les codes restent ceux de l'API ; l'écran
// parle la langue des agents.

export const ROLES = {
  AGENT_SIGPC: 'Agent du centre SIGPC',
  DIRECTEUR_DNTT: 'Directeur National (DNTT)',
  ADMIN_TRANSPORT: 'Administrateur du centre',
};

export const STATUTS = {
  RECU:           ['Reçu', 'recu'],
  EN_INSTRUCTION: ['En instruction', 'instruction'],
  A_SIGNER:       ['À signer', 'signer'],
  SIGNE:          ['Signé - en cours de remise', 'signe'],
  DELIVRE:        ['Délivré', 'delivre'],
  REJETE:         ['Rejeté', 'rejete'],
};

export const CONTROLES = {
  CONFIRME:   ['Confirmé', 'confirme'],
  NON_FONDE:  ['Non fondé', 'non-fonde'],
};

export const ACTIONS = {
  RECU: 'Reçu du guichet',
  EN_INSTRUCTION: 'Instruction ouverte',
  CONTROLE_REFAIT: 'Contrôle refait',
  A_SIGNER: 'Transmis pour signature',
  RENVOYE: 'Renvoyé en instruction',
  REJETE: 'Rejeté',
  SIGNE: 'Permis signé',
  DELIVRE: 'Reçu par le guichet',
  ACTE_REVOQUE: 'Permis révoqué',
  ACTE_RETABLI: 'Permis rétabli',
  PIECE_CONSULTEE: 'Pièce consultée',
};

export const date = (v) => (v ? new Date(v).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '-');
export const dateHeure = (v) => (v ? new Date(v).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : '-');
