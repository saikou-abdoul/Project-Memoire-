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
  nom:           { label: 'Nom de famille',                icone: 'user' },
  prenom:        { label: 'Prénom',                        icone: 'user' },
  uin:           { label: 'Identifiant biométrique (UIN)', icone: 'idCard' },
  telephone:     { label: 'Numéro de téléphone',           icone: 'phone' },
  email:         { label: 'Adresse e-mail',                icone: 'mail' },
  adresse:       { label: 'Adresse de résidence',          icone: 'home' },
  nationalite:   { label: 'Nationalité',                   icone: 'globe' },
  num_passeport: { label: 'Numéro de passeport',           icone: 'passport' },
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
// `icon` = nom d'icône SVG (voir components/Icon.jsx)
export const VC_META = {
  IDENTITE_NUMERIQUE_MOSIP: {
    icon: 'shield', label: 'Identité Numérique MOSIP',
    note: "Attestation automatique délivrée par le registre biométrique national lors de votre enrôlement MOSIP. Ce credential prouve la vérification de votre identité — il ne remplace pas la Carte d'Identité Nationale physique.",
  },
  IDENTITE_NATIONALE: {
    icon: 'shield', label: 'Identité Numérique MOSIP',
    note: "Attestation automatique délivrée par le registre biométrique national lors de votre enrôlement MOSIP. Ce credential prouve la vérification de votre identité — il ne remplace pas la Carte d'Identité Nationale physique.",
  },
  CARTE_IDENTITE: {
    icon: 'idCard', label: "Carte d'Identité Nationale",
    note: "Document officiel délivré par le Ministère de l'Intérieur suite à l'instruction de votre demande.",
  },
  NAISSANCE: { icon: 'scroll',   label: 'Acte de Naissance',        note: "Extrait d'acte de naissance certifié électroniquement." },
  RESIDENCE: { icon: 'home',     label: 'Attestation de Résidence', note: 'Attestation de résidence délivrée par votre commune.' },
  PASSEPORT: { icon: 'passport', label: 'Passeport Biométrique',    note: 'Passeport certifié électroniquement.' },
  DIPLOME:   { icon: 'award',    label: 'Diplôme Certifié',         note: "Diplôme certifié par l'établissement émetteur." },
};
