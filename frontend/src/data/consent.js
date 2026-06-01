// ══════════════════════════════════════════════════════════════
// CONSENTEMENT SSI — constantes miroir du backend
// ══════════════════════════════════════════════════════════════

export const MINISTERE_TO_CODE = {
  "Ministère de l'Intérieur":          'MINISTERE_INTERIEUR',
  "Ministère de la Justice":            'MINISTERE_JUSTICE',
  "Ministère des Affaires Étrangères":  'MINISTERE_AFF_ETRANGERES',
  "Ministère des Transports":           'MINISTERE_TRANSPORTS',
  "Mairie":                             'MAIRIE',
};

export const CHAMPS_META = {
  nom:           { label: 'Nom de famille',                icone: '👤' },
  prenom:        { label: 'Prénom',                        icone: '👤' },
  uin:           { label: 'Identifiant biométrique (UIN)', icone: '🪪' },
  telephone:     { label: 'Numéro de téléphone',           icone: '📞' },
  email:         { label: 'Adresse e-mail',                icone: '📧' },
  adresse:       { label: 'Adresse de résidence',          icone: '🏠' },
  nationalite:   { label: 'Nationalité',                   icone: '🌍' },
  num_passeport: { label: 'Numéro de passeport',           icone: '🛂' },
};

export const TOUS_LES_CHAMPS = Object.keys(CHAMPS_META);

export const CHAMPS_MAX_PAR_SERVICE = {
  GUICHET_UNIQUE:           ['nom','prenom','telephone','email'],
  MINISTERE_INTERIEUR:      ['nom','prenom','uin','telephone','email','nationalite','adresse'],
  MINISTERE_JUSTICE:        ['nom','prenom','uin','adresse','telephone','email'],
  MINISTERE_AFF_ETRANGERES: ['nom','prenom','uin','num_passeport','nationalite','telephone','email'],
  MINISTERE_TRANSPORTS:     ['nom','prenom','uin','adresse','telephone','email'],
  MAIRIE:                   ['nom','prenom','uin','adresse','telephone','email'],
};

// Métadonnées par type de Verifiable Credential
export const VC_META = {
  IDENTITE_NUMERIQUE_MOSIP: {
    icon: '🛡️', label: 'Identité Numérique MOSIP',
    note: "Attestation automatique délivrée par le registre biométrique national lors de votre enrôlement MOSIP. Ce credential prouve la vérification de votre identité — il ne remplace pas la Carte d'Identité Nationale physique.",
  },
  IDENTITE_NATIONALE: {
    icon: '🛡️', label: 'Identité Numérique MOSIP',
    note: "Attestation automatique délivrée par le registre biométrique national lors de votre enrôlement MOSIP. Ce credential prouve la vérification de votre identité — il ne remplace pas la Carte d'Identité Nationale physique.",
  },
  CARTE_IDENTITE: {
    icon: '🪪', label: "Carte d'Identité Nationale",
    note: "Document officiel délivré par le Ministère de l'Intérieur suite à l'instruction de votre demande.",
  },
  NAISSANCE: { icon: '📜', label: 'Acte de Naissance',       note: "Extrait d'acte de naissance certifié électroniquement." },
  RESIDENCE: { icon: '🏠', label: 'Attestation de Résidence', note: 'Attestation de résidence délivrée par votre commune.' },
  PASSEPORT: { icon: '🛂', label: 'Passeport Biométrique',    note: 'Passeport certifié électroniquement.' },
  DIPLOME:   { icon: '🎓', label: 'Diplôme Certifié',         note: "Diplôme certifié par l'établissement émetteur." },
};
