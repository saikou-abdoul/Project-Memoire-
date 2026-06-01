// ══════════════════════════════════════════════════════════════
// SCHÉMAS DES FORMULAIRES PAR SERVICE
// ══════════════════════════════════════════════════════════════

export const FORMULAIRES = {
  ACTE_NAISSANCE: {
    titre: 'Demande de Certificat de Naissance',
    sections: [
      {
        titre: "Informations sur l'enfant",
        champs: [
          { id: 'enfant_nom',            label: 'Nom de famille',      type: 'text',   required: true,  placeholder: 'Ex : DIALLO' },
          { id: 'enfant_prenom',         label: 'Prénom(s)',           type: 'text',   required: true,  placeholder: 'Ex : Mamadou Aliou' },
          { id: 'enfant_date_naissance', label: 'Date de naissance',   type: 'date',   required: true },
          { id: 'enfant_lieu_naissance', label: 'Lieu de naissance',   type: 'text',   required: true,  placeholder: 'Ex : Conakry, Kindia...' },
          { id: 'enfant_sexe',           label: 'Sexe',                type: 'select', required: true,  options: ['Masculin', 'Féminin'] },
        ],
      },
      {
        titre: 'Informations sur les parents',
        champs: [
          { id: 'pere_nom_prenom', label: 'Nom & prénom du père',    type: 'text', required: true,  placeholder: 'Ex : DIALLO Ibrahim' },
          { id: 'mere_nom_prenom', label: 'Nom & prénom de la mère', type: 'text', required: true,  placeholder: 'Ex : BAH Fatoumata' },
          { id: 'parents_adresse', label: 'Adresse des parents',     type: 'text', required: false, placeholder: 'Quartier, commune...' },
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

  CNI: {
    titre: "Demande de Carte Nationale d'Identité",
    sections: [
      {
        titre: 'État civil (pré-rempli depuis MOSIP)',
        champs: [
          { id: 'nom',            label: 'Nom de famille',         type: 'text',   required: true,  fromKyc: 'nom',    placeholder: 'Nom de famille' },
          { id: 'prenom',         label: 'Prénom(s)',              type: 'text',   required: true,  fromKyc: 'prenom', placeholder: 'Prénom(s)' },
          { id: 'date_naissance', label: 'Date de naissance',      type: 'date',   required: true },
          { id: 'lieu_naissance', label: 'Lieu de naissance',      type: 'text',   required: true,  placeholder: 'Commune, préfecture...' },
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
          { id: 'date_naissance', label: 'Date de naissance', type: 'date',   required: true },
          { id: 'lieu_naissance', label: 'Lieu de naissance', type: 'text',   required: true,  placeholder: 'Commune, préfecture...' },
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

  ATTESTATION_RES: {
    titre: "Demande d'Attestation de Résidence",
    sections: [
      {
        titre: 'Informations personnelles',
        champs: [
          { id: 'nom',            label: 'Nom de famille',    type: 'text', required: true, fromKyc: 'nom' },
          { id: 'prenom',         label: 'Prénom(s)',         type: 'text', required: true, fromKyc: 'prenom' },
          { id: 'date_naissance', label: 'Date de naissance', type: 'date', required: true },
          { id: 'telephone',      label: 'Téléphone',         type: 'tel',  required: true, fromKyc: 'telephone' },
        ],
      },
      {
        titre: 'Adresse de résidence',
        champs: [
          { id: 'adresse_rue',     label: 'Rue / quartier',                      type: 'text',   required: true, placeholder: 'Ex : Quartier Madina, rue KA-047' },
          { id: 'commune',         label: 'Commune',                             type: 'text',   required: true, placeholder: 'Ex : Matoto, Ratoma, Dixinn...' },
          { id: 'prefecture',      label: 'Préfecture / Ville',                  type: 'text',   required: true, placeholder: 'Ex : Conakry, Kindia...' },
          { id: 'duree_residence', label: 'Durée de résidence à cette adresse',  type: 'select', required: true, options: ['Moins de 6 mois', '6 mois à 1 an', '1 à 3 ans', 'Plus de 3 ans'] },
        ],
      },
      {
        titre: "Usage de l'attestation",
        champs: [
          { id: 'motif',     label: 'Motif de la demande', type: 'select', required: true, options: ['Ouverture de compte bancaire', 'Inscription scolaire', 'Démarche administrative', "Recherche d'emploi", 'Autre'] },
          { id: 'nb_copies', label: 'Nombre de copies',    type: 'select', required: true, options: ['1', '2', '3'] },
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
          { id: 'date_naissance', label: 'Date de naissance', type: 'date', required: true },
          { id: 'lieu_naissance', label: 'Lieu de naissance', type: 'text', required: true },
          { id: 'telephone',      label: 'Téléphone',         type: 'tel',  required: true, fromKyc: 'telephone' },
          { id: 'adresse',        label: 'Adresse',           type: 'text', required: true },
        ],
      },
      {
        titre: 'Détails du permis',
        champs: [
          { id: 'categorie',       label: 'Catégorie demandée',                       type: 'select', required: true,  options: ['A - Motocyclette', 'B - Voiture légère', 'C - Poids lourd', 'D - Transport en commun', 'B+C', 'B+D'] },
          { id: 'type_demande',    label: 'Type de demande',                          type: 'select', required: true,  options: ['Première demande', 'Renouvellement', 'Duplicata (perte/vol)', 'Conversion permis étranger'] },
          { id: 'auto_ecole',      label: 'Auto-école fréquentée',                    type: 'text',   required: false, placeholder: "Nom de l'auto-école" },
          { id: 'num_attestation', label: 'N° attestation de réussite aux examens',   type: 'text',   required: true,  placeholder: "Délivré par le centre d'examen" },
          { id: 'date_examen',     label: 'Date de réussite aux examens',             type: 'date',   required: true },
        ],
      },
    ],
  },
};
