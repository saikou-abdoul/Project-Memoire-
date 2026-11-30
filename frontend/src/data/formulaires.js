// ══════════════════════════════════════════════════════════════
// SCHÉMAS DES FORMULAIRES PAR SERVICE
// ══════════════════════════════════════════════════════════════

export const FORMULAIRES = {
  ACTE_NAISSANCE: {
    titre: 'Demande de Certificat de Naissance',
    sections: [
      // L'acte est délivré par la Mairie de Conakry, d'après le REGISTRE
      // national : on ne demande donc ni nom, ni date, ni parents — ils y
      // sont déjà, et une saisie à la main ne ferait que les contredire. On
      // demande POUR QUI, et à quel titre : le Code civil (art. 209) ne
      // permet d'obtenir l'acte d'autrui qu'aux ascendants et descendants,
      // au conjoint et au tuteur. La mairie vérifie le lien au registre.
      {
        titre: 'Personne concernée',
        note: "Cette demande délivre la COPIE d'un acte déjà existant, et suppose que la personne concernée a déjà "
          + "un numéro national (UIN). Si elle vient de naître et n'a pas encore de certificat de naissance, ne "
          + "demandez pas de copie ici : utilisez plutôt le service « Déclaration de naissance ».",
        champs: [
          { id: 'pour_qui', label: "Pour qui demandez-vous l'acte ?", type: 'select', required: true,
            options: ['Moi-même', 'Mon enfant', 'Mon petit-enfant', 'Mon père ou ma mère',
                      'Mon grand-père ou ma grand-mère', 'Mon conjoint', 'Une personne dont je suis le tuteur'] },
          { id: 'uin_concerne', label: 'UIN de la personne concernée', type: 'text', required: false,
            placeholder: 'Numéro national à 14 chiffres - laisser vide si « Moi-même »' },
        ],
      },
      {
        titre: 'Détails de la demande',
        champs: [
          { id: 'motif',     label: 'Motif de la demande',          type: 'select',   required: true,  options: ['Inscription scolaire', 'Démarche administrative', 'Voyage / passeport', 'Mariage', 'Autre'] },
          { id: 'nb_copies', label: 'Nombre de copies souhaitées',  type: 'select',   required: true,  options: ['1', '2', '3'] },
          { id: 'remarques', label: 'Remarques éventuelles',        type: 'textarea', required: false, placeholder: 'Informations complémentaires...' },
        ],
      },
    ],
  },

  // L'acte de naissance (ci-dessus) délivre une COPIE d'un acte déjà
  // dressé — il suppose un enfant déjà enrôlé, donc muni d'un UIN. Un
  // nouveau-né n'en a pas : c'est l'acte lui-même qu'il faut dresser pour
  // la première fois (Code civil, art. 181), dans les deux mois de la
  // naissance (Code de l'Enfant, art. 103). D'où un formulaire différent :
  // ni UIN, ni qualité au sens de l'art. 209 — l'identité complète de
  // l'enfant et de ses parents, que la mairie n'a encore nulle part.
  //
  // Les identifiants en « a.b.c » s'imbriquent automatiquement dans les
  // métadonnées de la demande (DemandeFormModal) : c'est ce qui permet à ce
  // formulaire, imbriqué, de rester décrit ici sans composant sur mesure.
  DECLARATION_NAISSANCE: {
    titre: 'Déclaration de naissance',
    sections: [
      {
        titre: "L'enfant",
        champs: [
          { id: 'declaration.enfant.nom',    label: 'Nom',     type: 'text', required: true },
          { id: 'declaration.enfant.prenom', label: 'Prénom(s)', type: 'text', required: true },
          { id: 'declaration.enfant.sexe',   label: 'Sexe',    type: 'select', required: true, options: ['Masculin', 'Féminin'] },
          { id: 'declaration.enfant.date_naissance', label: 'Date de naissance', type: 'date', required: true },
          { id: 'declaration.enfant.heure_naissance', label: 'Heure de naissance', type: 'text', required: false, placeholder: 'HH:MM' },
          { id: 'declaration.enfant.lieu_naissance', label: 'Lieu de naissance', type: 'text', required: true, placeholder: 'Commune, sous-préfecture...' },
          { id: 'declaration.enfant.region_naissance', label: 'Région de naissance', type: 'text', required: false },
          { id: 'declaration.enfant.prefecture_naissance', label: 'Préfecture de naissance', type: 'text', required: false },
          { id: 'declaration.enfant.sous_prefecture_naissance', label: 'Sous-préfecture / commune de naissance', type: 'text', required: false },
        ],
      },
      {
        titre: 'Le père',
        note: "Laissez ces champs vides si le père n'est pas reconnu à ce jour.",
        champs: [
          { id: 'declaration.pere.nom',            label: 'Nom',            type: 'text', required: false },
          { id: 'declaration.pere.prenom',         label: 'Prénom(s)',      type: 'text', required: false },
          { id: 'declaration.pere.date_naissance', label: 'Date de naissance', type: 'date', required: false },
          { id: 'declaration.pere.nationalite',    label: 'Nationalité',    type: 'text', required: false },
          { id: 'declaration.pere.profession',     label: 'Profession',     type: 'text', required: false },
        ],
      },
      {
        titre: 'La mère',
        champs: [
          { id: 'declaration.mere.nom',            label: 'Nom',            type: 'text', required: false },
          { id: 'declaration.mere.prenom',         label: 'Prénom(s)',      type: 'text', required: false },
          { id: 'declaration.mere.date_naissance', label: 'Date de naissance', type: 'date', required: false },
          { id: 'declaration.mere.nationalite',    label: 'Nationalité',    type: 'text', required: false },
          { id: 'declaration.mere.profession',     label: 'Profession',     type: 'text', required: false },
        ],
      },
      {
        titre: 'Le déclarant',
        note: 'Au moins un parent (père ou mère) doit être renseigné ci-dessus.',
        champs: [
          { id: 'declaration.declarant.nom',    label: 'Nom',    type: 'text', required: true },
          { id: 'declaration.declarant.prenom', label: 'Prénom(s)', type: 'text', required: true },
          { id: 'declaration.declarant.lien_parente', label: "Lien avec l'enfant", type: 'select', required: true,
            options: ['Père', 'Mère', 'Autre (tuteur, proche...)'] },
        ],
      },
      {
        titre: 'Jugement supplétif',
        note: "À remplir UNIQUEMENT si plus de deux mois se sont écoulés depuis la naissance "
          + "(Code de l'Enfant, art. 103) : passé ce délai, un jugement supplétif (Code civil, "
          + 'art. 201) est indispensable pour que l\'officier puisse dresser l\'acte.',
        champs: [
          { id: 'declaration.jugement_suppletif.numero',   label: 'Numéro du jugement', type: 'text', required: false },
          { id: 'declaration.jugement_suppletif.tribunal', label: 'Tribunal',           type: 'text', required: false },
          { id: 'declaration.jugement_suppletif.date',     label: 'Date du jugement',   type: 'date', required: false },
        ],
      },
    ],
  },

  // La déclaration de décès cumule deux choses que la naissance n'avait
  // jamais ensemble : une personne déjà enrôlée (comme une copie d'acte —
  // uin_concerne, qualité au sens de l'art. 209) ET des circonstances
  // déclarées, propres à cet événement (comme une déclaration de naissance —
  // imbriquées sous « declaration », par la même notation à points).
  DECLARATION_DECES: {
    titre: 'Déclaration de décès',
    sections: [
      {
        titre: 'Personne décédée',
        note: "Cette démarche suppose que la personne décédée était déjà enrôlée (elle avait un UIN). "
          + "Code civil guinéen : seuls les proches peuvent déclarer un décès — jamais la personne elle-même.",
        champs: [
          { id: 'pour_qui', label: 'Quel était votre lien avec la personne décédée ?', type: 'select', required: true,
            options: ['Mon enfant', 'Mon petit-enfant', 'Mon père ou ma mère',
                      'Mon grand-père ou ma grand-mère', 'Mon conjoint (épouse ou époux)',
                      "Une personne dont j'étais le tuteur"] },
          { id: 'uin_concerne', label: 'UIN de la personne décédée', type: 'text', required: true,
            placeholder: 'Numéro national à 14 chiffres' },
        ],
      },
      {
        titre: 'Circonstances du décès',
        champs: [
          { id: 'declaration.date_deces', label: 'Date du décès', type: 'date', required: true },
          { id: 'declaration.heure_deces', label: 'Heure du décès', type: 'text', required: false, placeholder: 'HH:MM' },
          { id: 'declaration.lieu_deces', label: 'Lieu du décès', type: 'text', required: true,
            placeholder: 'Commune, sous-préfecture...' },
          { id: 'declaration.region_deces', label: 'Région', type: 'text', required: false },
          { id: 'declaration.prefecture_deces', label: 'Préfecture', type: 'text', required: false },
          { id: 'declaration.sous_prefecture_deces', label: 'Sous-préfecture / commune', type: 'text', required: false },
        ],
      },
      {
        titre: 'Jugement du tribunal',
        note: "À remplir UNIQUEMENT si plus de trois jours se sont écoulés depuis le décès (Code civil guinéen) : "
          + 'passé ce délai, un jugement du tribunal compétent (lieu du décès, ou à défaut résidence du '
          + "demandeur) est indispensable pour que l'officier puisse dresser l'acte.",
        champs: [
          { id: 'declaration.jugement_tribunal.numero',   label: 'Numéro du jugement', type: 'text', required: false },
          { id: 'declaration.jugement_tribunal.tribunal', label: 'Tribunal',           type: 'text', required: false },
          { id: 'declaration.jugement_tribunal.date',     label: 'Date du jugement',   type: 'date', required: false },
        ],
      },
    ],
  },

  // Un seul des deux époux dépose, au nom des deux (décision confirmée) :
  // pas de uin_concerne au sens de l'art. 209 (lien de parenté avec un
  // tiers), mais l'UIN du CONJOINT — déjà enrôlé, comme le déposant. Le
  // fond (âge, parenté, statut matrimonial) se contrôle à la mairie, contre
  // le registre, jamais sur la seule foi de ce qui est déclaré ici.
  DECLARATION_MARIAGE: {
    titre: 'Déclaration de mariage',
    sections: [
      {
        titre: 'Les conjoints',
        note: 'Cette démarche suppose que les deux conjoints sont déjà enrôlés (ils ont chacun un UIN). '
          + 'Leur nom, date et lieu de naissance, ainsi que leur filiation, sont relus au registre — inutile de '
          + 'les ressaisir ici.',
        champs: [
          { id: 'pour_qui', label: 'Vous êtes', type: 'select', required: true,
            options: ["Je suis l'époux", "Je suis l'épouse"] },
          { id: 'uin_conjoint', label: 'UIN de votre conjoint', type: 'text', required: true,
            placeholder: 'Numéro national à 14 chiffres' },
        ],
      },
      {
        titre: "Profession, nationalité et domicile de l'époux",
        champs: [
          { id: 'declaration.epoux.profession', label: 'Profession', type: 'text', required: true },
          { id: 'declaration.epoux.nationalite', label: 'Nationalité', type: 'text', required: true,
            placeholder: 'Ex : Guinéenne' },
          { id: 'declaration.epoux.domicile', label: 'Domicile', type: 'text', required: true,
            placeholder: 'Quartier, commune...' },
        ],
      },
      {
        titre: "Profession, nationalité et domicile de l'épouse",
        champs: [
          { id: 'declaration.epouse.profession', label: 'Profession', type: 'text', required: true },
          { id: 'declaration.epouse.nationalite', label: 'Nationalité', type: 'text', required: true,
            placeholder: 'Ex : Guinéenne' },
          { id: 'declaration.epouse.domicile', label: 'Domicile', type: 'text', required: true,
            placeholder: 'Quartier, commune...' },
        ],
      },
      {
        titre: 'Le mariage',
        champs: [
          { id: 'declaration.date_mariage', label: 'Date du mariage', type: 'date', required: true },
          { id: 'declaration.lieu_mariage', label: 'Lieu du mariage', type: 'text', required: true,
            placeholder: 'Commune, sous-préfecture...' },
          { id: 'declaration.region_mariage', label: 'Région', type: 'text', required: false },
          { id: 'declaration.prefecture_mariage', label: 'Préfecture / Commune', type: 'text', required: false },
          { id: 'declaration.sous_prefecture_mariage', label: "Centre d'état civil (sous-préfecture / commune)",
            type: 'text', required: false },
          { id: 'declaration.regime', label: 'Régime matrimonial', type: 'select', required: true,
            options: ['Monogame', 'Polygame'] },
          { id: 'declaration.consentement_polygame', type: 'checkbox', required: false,
            label: "Je certifie que la ou les épouse(s) actuelle(s) de l'époux ont donné leur accord à ce "
              + "mariage (Code civil) — à cocher seulement si le régime est polygame et que l'époux a déjà "
              + 'une épouse' },
        ],
      },
      {
        titre: 'Dot et contrat de mariage',
        note: 'Facultatif.',
        champs: [
          { id: 'declaration.dot_especes', label: 'Dot - montant en espèces', type: 'text', required: false,
            placeholder: 'Ex : 500 000 GNF' },
          { id: 'declaration.dot_nature', label: 'Dot - en nature', type: 'text', required: false,
            placeholder: 'Ex : bétail, bijoux...' },
          { id: 'declaration.contrat_mariage', label: 'Contrat de mariage', type: 'select', required: false,
            options: ['Sans contrat', 'Avec contrat'] },
          { id: 'declaration.notaire', label: 'Reçu par (notaire)', type: 'text', required: false,
            placeholder: "À remplir si « Avec contrat »" },
        ],
      },
      {
        titre: 'Témoins',
        note: 'Facultatif.',
        champs: [
          { id: 'declaration.temoin_epoux.nom', label: "Témoin de l'époux - Nom", type: 'text', required: false },
          { id: 'declaration.temoin_epoux.prenom', label: "Témoin de l'époux - Prénom(s)", type: 'text', required: false },
          { id: 'declaration.temoin_epoux.piece_identite', label: "Témoin de l'époux - Pièce d'identité",
            type: 'text', required: false, placeholder: 'Type et numéro' },
          { id: 'declaration.temoin_epouse.nom', label: "Témoin de l'épouse - Nom", type: 'text', required: false },
          { id: 'declaration.temoin_epouse.prenom', label: "Témoin de l'épouse - Prénom(s)", type: 'text', required: false },
          { id: 'declaration.temoin_epouse.piece_identite', label: "Témoin de l'épouse - Pièce d'identité",
            type: 'text', required: false, placeholder: 'Type et numéro' },
        ],
      },
    ],
  },

  CNI: {
    titre: "Demande de Carte Nationale d'Identité",
    sections: [
      {
        titre: 'État civil (pré-rempli depuis le registre national)',
        champs: [
          { id: 'nom',            label: 'Nom de famille',         type: 'text',   required: true,  fromKyc: 'nom',    placeholder: 'Nom de famille' },
          { id: 'prenom',         label: 'Prénom(s)',              type: 'text',   required: true,  fromKyc: 'prenom', placeholder: 'Prénom(s)' },
          { id: 'date_naissance', label: 'Date de naissance',      type: 'date',   required: true,  fromKyc: 'date_naissance' },
          { id: 'lieu_naissance', label: 'Lieu de naissance',      type: 'text',   required: true,  fromKyc: 'lieu_naissance', placeholder: 'Commune, préfecture...' },
          { id: 'sexe',           label: 'Sexe',                   type: 'select', required: true,  options: ['Masculin', 'Féminin'] },
          { id: 'situation_mat',  label: 'Situation matrimoniale', type: 'select', required: true,  options: ['Célibataire', 'Marié(e)', 'Divorcé(e)', 'Veuf/Veuve'] },
        ],
      },
      {
        titre: 'Coordonnées',
        champs: [
          { id: 'adresse',   label: 'Adresse de résidence', type: 'text',  required: true,  placeholder: 'Quartier, rue, numéro...' },
          { id: 'commune',   label: 'Commune',              type: 'text',  required: true,  placeholder: 'Ex : Ratoma, Kaloum...' },
          { id: 'telephone', label: 'Numéro de téléphone',  type: 'tel',   required: true,  fromKyc: 'telephone', placeholder: '+224 6XX XXX XXX' },
          { id: 'email',     label: 'Adresse email',        type: 'email', required: false, fromKyc: 'email',     placeholder: 'exemple@email.com' },
        ],
      },
      {
        titre: 'Informations complémentaires',
        champs: [
          { id: 'profession',   label: 'Profession',              type: 'text',   required: true,  placeholder: 'Ex : Enseignant, Commerçant...' },
          { id: 'type_demande', label: 'Type de demande',         type: 'select', required: true,  options: ['Première demande', 'Renouvellement', 'Duplicata (perte/vol)'] },
          { id: 'nom_pere',     label: 'Nom & prénom du père',    type: 'text',   required: true,  placeholder: 'Ex : DIALLO Ibrahim' },
          { id: 'nom_mere',     label: 'Nom & prénom de la mère', type: 'text',   required: true,  placeholder: 'Ex : BAH Fatoumata' },
        ],
      },
    ],
  },

  PASSEPORT: {
    titre: 'Demande de Passeport Biométrique',
    sections: [
      {
        titre: 'Informations personnelles',
        champs: [
          { id: 'nom',            label: 'Nom de famille',    type: 'text',   required: true,  fromKyc: 'nom' },
          { id: 'prenom',         label: 'Prénom(s)',         type: 'text',   required: true,  fromKyc: 'prenom' },
          { id: 'date_naissance', label: 'Date de naissance', type: 'date',   required: true,  fromKyc: 'date_naissance' },
          { id: 'lieu_naissance', label: 'Lieu de naissance', type: 'text',   required: true,  fromKyc: 'lieu_naissance', placeholder: 'Commune, préfecture...' },
          { id: 'sexe',           label: 'Sexe',              type: 'select', required: true,  options: ['Masculin', 'Féminin'] },
          { id: 'telephone',      label: 'Téléphone',         type: 'tel',    required: true,  fromKyc: 'telephone' },
          { id: 'email',          label: 'Email',             type: 'email',  required: false, fromKyc: 'email' },
        ],
      },
      {
        titre: 'Détails de la demande',
        champs: [
          { id: 'type_demande',         label: 'Type de demande',                          type: 'select', required: true,  options: ['Première demande', 'Renouvellement', 'Duplicata (perte/vol)', 'Urgence'] },
          { id: 'motif_voyage',         label: 'Motif principal du voyage',                type: 'select', required: true,  options: ['Tourisme', 'Affaires', 'Études', 'Traitement médical', 'Famille', 'Autre'] },
          { id: 'pays_destination',     label: 'Pays de destination principal',            type: 'text',   required: false, placeholder: 'Ex : France, Maroc, Sénégal...' },
          { id: 'num_ancien_passeport', label: 'N° ancien passeport (si renouvellement)',  type: 'text',   required: false, placeholder: 'Ex : PB123456' },
        ],
      },
    ],
  },

  // Délivrée par la Mairie de Conakry (même circuit que les actes d'état
  // civil : un agent instruit, un officier signe) — pas par le guichet.
  // Nom, date et lieu de naissance, filiation viennent du registre ;
  // inutile de les ressaisir ici.
  ATTESTATION_RES: {
    titre: "Demande d'Attestation de Résidence",
    sections: [
      {
        titre: 'Votre résidence',
        note: 'Cette démarche suppose que vous êtes déjà enrôlé(e) (vous avez un UIN).',
        champs: [
          { id: 'declaration.profession', label: 'Profession', type: 'text', required: true },
          { id: 'declaration.secteur', label: 'Secteur de résidence', type: 'text', required: true,
            placeholder: 'Ex : Madina, Dixinn-Centre...' },
          { id: 'declaration.concession', label: 'Concession', type: 'text', required: true,
            placeholder: 'Ex : Concession Camara, lot 12' },
          { id: 'declaration.motif', label: 'Motif de la demande', type: 'select', required: true,
            options: ['Ouverture de compte bancaire', 'Inscription scolaire', 'Démarche administrative',
                      "Recherche d'emploi", 'Autre'] },
        ],
      },
    ],
  },

  PERMIS_CONDUIRE: {
    titre: 'Demande de Permis de Conduire',
    sections: [
      {
        titre: 'Informations personnelles',
        champs: [
          { id: 'nom',            label: 'Nom de famille',    type: 'text', required: true, fromKyc: 'nom' },
          { id: 'prenom',         label: 'Prénom(s)',         type: 'text', required: true, fromKyc: 'prenom' },
          { id: 'date_naissance', label: 'Date de naissance', type: 'date', required: true, fromKyc: 'date_naissance' },
          { id: 'lieu_naissance', label: 'Lieu de naissance', type: 'text', required: true, fromKyc: 'lieu_naissance' },
          { id: 'telephone',      label: 'Téléphone',         type: 'tel',  required: true, fromKyc: 'telephone' },
          { id: 'adresse',        label: 'Adresse',           type: 'text', required: true },
        ],
      },
      {
        titre: 'Détails du permis',
        champs: [
          // v1 : seule la catégorie B est acceptée côté centre SIGPC (voir
          // transmission.js, CATEGORIES_PERMIS) — proposer les autres
          // mènerait à un rejet systématique, quel que soit le choix.
          { id: 'declaration.categorie', label: 'Catégorie demandée', type: 'select', required: true,
            options: [{ value: 'B', label: 'B - Voiture légère' }] },
          { id: 'type_demande',    label: 'Type de demande',                          type: 'select', required: true,  options: ['Première demande', 'Renouvellement', 'Duplicata (perte/vol)', 'Conversion permis étranger'] },
          { id: 'auto_ecole',      label: 'Auto-école fréquentée',                    type: 'text',   required: false, placeholder: "Nom de l'auto-école" },
          { id: 'num_attestation', label: 'N° attestation de réussite aux examens',   type: 'text',   required: true,  placeholder: "Délivré par le centre d'examen" },
          { id: 'date_examen',     label: 'Date de réussite aux examens',             type: 'date',   required: true },
        ],
      },
    ],
  },
};
