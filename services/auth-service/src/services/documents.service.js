// ══════════════════════════════════════════════════════════════
// LES DOCUMENTS ADMINISTRATIFS COMME PREUVES VÉRIFIABLES
//
// Jusqu'ici, un dossier validé produisait un PDF. Un PDF se photocopie, se
// retouche, et ne se vérifie qu'à l'œil — le cachet et la signature
// manuscrite y font office de preuve, ce qui n'en est pas une.
//
// Chaque acte administratif devient donc AUSSI une attestation signée par
// le ministère qui l'a délivrée. Le PDF reste : il se présente à un guichet,
// se range dans un dossier, se lit sans outil. Mais à côté de lui existe
// désormais un document que n'importe qui peut vérifier
// cryptographiquement, sans appeler l'administration qui l'a émis.
//
// C'est la même mécanique que l'attestation d'identité, appliquée aux cinq
// services. La différence tient au contenu : un passeport ne dit pas la
// même chose qu'une attestation de résidence, et leurs durées de validité
// n'ont rien à voir.
// ══════════════════════════════════════════════════════════════

/**
 * Le catalogue. Pour chaque service, ce que l'attestation affirme et
 * combien de temps.
 *
 * `champs` désigne ce qui est repris depuis le dossier et l'état civil. On
 * n'y met que ce que le document doit prouver : une attestation de
 * résidence n'a pas à porter le numéro de passeport, et l'inverse non plus.
 * Un document qui embarque plus que nécessaire transforme chaque
 * présentation en divulgation.
 */
const CATALOGUE = {
  ACTE_NAISSANCE: {
    // Le titre imprimé sur le document, distinct de l'intitulé du service.
    titre:    "Acte de naissance",
    type:     'ActeNaissance',
    libelle:  'Certificat de naissance',
    annees:   0,          // sans expiration : un acte de naissance ne périme pas
    couleur:  '#0B5D3B',
    // L'état civil relève de la COMMUNE, non du ministère : l'acte est donc
    // signé par la clé de la mairie et révocable par elle seule. Les autres
    // documents restent sous la clé de l'État, faute d'autorité distincte
    // déployée pour eux.
    autorite: 'MAIRIE',
    // Un acte de naissance dit DE QUI on est né. Sans filiation, ce qu'on
    // délivre est un extrait d'identité portant le titre d'acte — le
    // document affirme plus que la donnée ne permet.
    filiation: true,
    champs:   ['nom', 'prenom', 'date_naissance', 'heure_naissance',
               'lieu_naissance', 'region_naissance', 'prefecture_naissance',
               'sous_prefecture_naissance', 'sexe', 'nationalite',
               'numero_acte', 'acte_dresse_le', 'officier_etat_civil',
               'pere', 'mere', 'declarant', 'uin'],
    affichage: {
      nom:            'Nom',
      prenom:         'Prénom',
      date_naissance: 'Date de naissance',
      heure_naissance: 'Heure de naissance',
      lieu_naissance: 'Lieu de naissance',
      region_naissance: 'Région',
      prefecture_naissance: 'Préfecture',
      sous_prefecture_naissance: 'Sous-préfecture',
      sexe:           'Sexe',
      nationalite:    'Nationalité',
      numero_acte:    "Numéro de l'acte",
      officier_etat_civil: "Officier d'état civil",
      acte_dresse_le: "Acte dressé le",
      pere:           'Père',
      mere:           'Mère',
      declarant:      'Déclarant',
      uin:            "Numéro d'identité (UIN)",
    },
  },

  CNI: {
    // Le titre imprimé sur le document, distinct de l'intitulé du service.
    titre:    "Carte nationale d'identite",
    type:     'CarteIdentiteNationale',
    libelle:  "Carte Nationale d'Identité",
    annees:   10,
    couleur:  '#0B5D3B',
    champs:   ['nom', 'prenom', 'date_naissance', 'lieu_naissance', 'nationalite', 'uin', 'face'],
    affichage: {
      nom: 'Nom', prenom: 'Prénom', date_naissance: 'Date de naissance',
      lieu_naissance: 'Lieu de naissance', nationalite: 'Nationalité',
      uin: "Numéro d'identité (UIN)", face: 'Portrait',
    },
  },

  PASSEPORT: {
    // Le titre imprimé sur le document, distinct de l'intitulé du service.
    titre:    "Passeport",
    type:     'PasseportBiometrique',
    libelle:  'Passeport biométrique',
    annees:   5,
    couleur:  '#1B3A5C',   // le bleu des documents de voyage, non le vert national
    champs:   ['nom', 'prenom', 'date_naissance', 'lieu_naissance', 'nationalite',
               'numero_document', 'uin', 'face'],
    affichage: {
      nom: 'Nom', prenom: 'Prénom', date_naissance: 'Date de naissance',
      lieu_naissance: 'Lieu de naissance', nationalite: 'Nationalité',
      numero_document: 'Numéro de passeport', uin: "Numéro d'identité (UIN)",
      face: 'Portrait',
    },
  },

  ATTESTATION_RES: {
    // Le titre imprimé sur le document, distinct de l'intitulé du service.
    titre:    "Attestation de residence",
    type:     'AttestationResidence',
    libelle:  'Attestation de résidence',
    annees:   1,           // une adresse change : une attestation qui ne périme pas ment
    couleur:  '#6B4E16',
    champs:   ['nom', 'prenom', 'adresse', 'uin'],
    affichage: {
      nom: 'Nom', prenom: 'Prénom', adresse: 'Adresse déclarée',
      uin: "Numéro d'identité (UIN)",
    },
  },

  PERMIS_CONDUIRE: {
    // Le titre imprimé sur le document, distinct de l'intitulé du service.
    titre:    "Permis de conduire",
    type:     'PermisConduire',
    libelle:  'Permis de conduire',
    // Délivré par le centre SIGPC (transport-service), pas par le guichet :
    // comme ACTE_NAISSANCE/MAIRIE, emettreDocument refuse désormais ce
    // document — seul transport-service détient la clé qui le signe.
    autorite: 'TRANSPORT',
    annees:   10,
    couleur:  '#5C2E2E',
    champs:   ['nom', 'prenom', 'date_naissance', 'categories', 'numero_document', 'uin', 'face'],
    affichage: {
      nom: 'Nom', prenom: 'Prénom', date_naissance: 'Date de naissance',
      categories: 'Catégories', numero_document: 'Numéro de permis',
      uin: "Numéro d'identité (UIN)", face: 'Portrait',
    },
  },
};

/** Le modèle attaché à un code de service, ou null si le service n'en a pas. */
function modele(codeService) {
  return CATALOGUE[codeService] || null;
}

/**
 * Compose les attributs du document à partir de l'état civil du citoyen et
 * des données propres au dossier.
 *
 * Les données du dossier l'emportent : c'est là que figure ce qui ne
 * concerne que cet acte — un numéro de passeport, des catégories de permis.
 * L'état civil sert de fond, et n'est repris que pour les champs déclarés.
 */
function composerAttributs(codeService, { citoyen = {}, dossier = {}, registre = null,
                                          delivrePar = null }) {
  const m = modele(codeService);
  if (!m) return null;

  // Les mentions d'état civil viennent du REGISTRE, jamais du guichet : il
  // en est l'autorité, et une filiation recopiée ailleurs cesserait d'être
  // vraie au premier écart.
  const r = registre || {};
  const parent = (role) => {
    const p = (r.filiation || []).find((x) => x.role === role);
    if (!p) return null;
    // Sur un acte, un parent est une personne, pas un tableau de colonnes.
    // On compose une mention lisible, et on garde à part ce qui distingue.
    const mention = { nom: p.nom };
    if (p.prenom) mention.prenom = p.prenom;
    if (p.date_naissance) mention.date_naissance = p.date_naissance;
    if (p.nationalite) mention.nationalite = p.nationalite;
    if (p.profession) mention.profession = p.profession;
    if (p.lien_parente) mention.lien_parente = p.lien_parente;
    return mention;
  };

  const source = {
    nom:            citoyen.nom,
    prenom:         citoyen.prenom,
    // L'ordre n'est pas indifférent : le REGISTRE l'emporte sur la copie
    // que le guichet garde en base. La date de naissance n'existe d'ailleurs
    // pas côté guichet — elle arrivait vide sur l'acte, qui affirmait donc
    // une naissance sans date.
    date_naissance: r.date_naissance || dossier.date_naissance || citoyen.date_naissance,
    lieu_naissance: r.lieu_naissance || dossier.lieu_naissance || citoyen.lieu_naissance,
    nationalite:    citoyen.nationalite || 'Guinéenne',
    adresse:        dossier.adresse || citoyen.adresse,
    uin:            citoyen.uin,
    face:           citoyen.photo_url,
    numero_document: dossier.numero_document,
    categories:     dossier.categories,

    // Mentions de l'acte, tenues par le registre.
    sexe:                      r.sexe,
    heure_naissance:           r.heure_naissance ? String(r.heure_naissance).slice(0, 5) : null,
    region_naissance:          r.region_naissance,
    prefecture_naissance:      r.prefecture_naissance,
    sous_prefecture_naissance: r.sous_prefecture_naissance,
    numero_acte:               r.numero_acte,
    officier_etat_civil:       r.officier_etat_civil,
    acte_dresse_le:            r.acte_dresse_le ? String(r.acte_dresse_le).slice(0, 10) : null,
    pere:                      parent('PERE'),
    mere:                      parent('MERE'),
    declarant:                 parent('DECLARANT'),
  };

  const attributs = {};
  for (const champ of m.champs) {
    if (source[champ] != null && source[champ] !== '') attributs[champ] = source[champ];
  }

  // Qui a délivré — pour tous les documents, et non pour le seul acte : une
  // copie « revêtue de la signature de l'autorité qui l'a délivrée » (Code
  // civil, art. 191) nomme quelqu'un. Le nom est DANS l'attestation, donc
  // couvert par sa signature : imprimé à côté, il se changerait sur une copie
  // sans que la vérification le remarque.
  if (delivrePar && delivrePar.nom) {
    attributs.delivre_par = {
      nom:     String(delivrePar.nom),
      ...(delivrePar.prenom  ? { prenom:  String(delivrePar.prenom)  } : {}),
      ...(delivrePar.qualite ? { qualite: String(delivrePar.qualite) } : {}),
    };
  }
  return attributs;
}

/**
 * Un numéro propre au document, distinct de l'identifiant national.
 *
 * Un passeport et son porteur ne sont pas la même chose : le numéro change
 * à chaque renouvellement, l'identifiant jamais. Les confondre rendrait
 * l'identifiant national lisible sur chaque document présenté.
 */
function numeroDocument(codeService, numeroSuivi) {
  const prefixes = {
    PASSEPORT: 'GN-P', PERMIS_CONDUIRE: 'GN-C',
    CNI: 'GN-I', ACTE_NAISSANCE: 'GN-N', ATTESTATION_RES: 'GN-R',
  };
  const suffixe = String(numeroSuivi || '').replace(/[^A-Za-z0-9]/g, '').slice(-8).toUpperCase();
  return `${prefixes[codeService] || 'GN-D'}${suffixe}`;
}

module.exports = { CATALOGUE, modele, composerAttributs, numeroDocument };
