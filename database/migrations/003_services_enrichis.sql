-- Enrichissement des types de services
ALTER TABLE types_services
  ADD COLUMN IF NOT EXISTS description_longue TEXT,
  ADD COLUMN IF NOT EXISTS prerequis          JSONB DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS etapes             JSONB DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS faq               JSONB DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS services_lies      JSONB DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS cout              VARCHAR(100) DEFAULT 'Gratuit',
  ADD COLUMN IF NOT EXISTS validite          VARCHAR(100),
  ADD COLUMN IF NOT EXISTS taux_reussite     INTEGER DEFAULT 95,
  ADD COLUMN IF NOT EXISTS vues              INTEGER DEFAULT 0;

-- ── ACTE DE NAISSANCE ─────────────────────────────────────────
UPDATE types_services SET
  description_longue = 'Le certificat de naissance est un document officiel délivré par l''état civil attestant de la naissance d''une personne sur le territoire guinéen. Il est indispensable pour toute démarche administrative, scolaire ou juridique. La déclaration de naissance doit être faite dans les 45 jours suivant la naissance.',
  prerequis = '[
    "Livret de famille des parents ou acte de mariage",
    "Pièce d''identité du déclarant (père, mère ou tuteur légal)",
    "Attestation médicale ou certificat d''accouchement",
    "Fiche de déclaration de naissance remplie"
  ]',
  etapes = '[
    {"numero": 1, "titre": "Soumission en ligne", "description": "Remplissez le formulaire et joignez vos documents numérisés"},
    {"numero": 2, "titre": "Vérification du dossier", "description": "L''agent de la Justice vérifie la conformité de votre dossier"},
    {"numero": 3, "titre": "Établissement de l''acte", "description": "L''acte est établi et signé par l''officier d''état civil"},
    {"numero": 4, "titre": "Retrait du document", "description": "Récupérez votre certificat au guichet ou recevez-le par voie électronique"}
  ]',
  faq = '[
    {"question": "Puis-je obtenir un acte de naissance pour un enfant né à l''étranger ?", "reponse": "Oui, sous réserve de présenter les documents consulaires correspondants."},
    {"question": "Combien de copies puis-je demander ?", "reponse": "Vous pouvez demander jusqu''à 3 copies certifiées conformes par demande."},
    {"question": "Mon acte est perdu, que faire ?", "reponse": "Vous pouvez demander un duplicata en précisant l''année et le lieu de naissance."}
  ]',
  services_lies = '["CNI", "PASSEPORT"]',
  cout = 'Gratuit',
  validite = 'Sans limite de durée',
  taux_reussite = 96,
  vues = 1240
WHERE code = 'ACTE_NAISSANCE';

-- ── CNI ───────────────────────────────────────────────────────
UPDATE types_services SET
  description_longue = 'La Carte Nationale d''Identité (CNI) est le document officiel d''identification biométrique délivré à tout citoyen guinéen de plus de 15 ans. Elle est obligatoire pour voter, ouvrir un compte bancaire, signer un contrat ou effectuer toute démarche administrative. La présence physique est requise pour la prise d''empreintes digitales et la photo biométrique.',
  prerequis = '[
    "Acte de naissance original ou copie légalisée (moins de 3 mois)",
    "Justificatif de domicile de moins de 3 mois",
    "2 photos d''identité récentes format 4x4 fond blanc",
    "Ancienne CNI (en cas de renouvellement)"
  ]',
  etapes = '[
    {"numero": 1, "titre": "Pré-inscription en ligne", "description": "Remplissez le formulaire et prenez rendez-vous pour la prise biométrique"},
    {"numero": 2, "titre": "Rendez-vous biométrique", "description": "Présentez-vous au centre d''enrôlement avec vos originaux pour la prise d''empreintes"},
    {"numero": 3, "titre": "Traitement du dossier", "description": "Vérification des données et personnalisation de la carte"},
    {"numero": 4, "titre": "Retrait de la CNI", "description": "Récupérez votre CNI au guichet sur présentation du récépissé"}
  ]',
  faq = '[
    {"question": "La présence physique est-elle obligatoire ?", "reponse": "Oui, la prise d''empreintes et la photo biométrique nécessitent votre présence au centre."},
    {"question": "Que faire en cas de perte ou vol ?", "reponse": "Déposez une déclaration de perte/vol à la police, puis faites une demande de duplicata."},
    {"question": "La CNI est-elle valide pour voyager en zone CEDEAO ?", "reponse": "Oui, la CNI guinéenne est acceptée pour les déplacements dans les pays membres de la CEDEAO."}
  ]',
  services_lies = '["ACTE_NAISSANCE", "PASSEPORT", "PERMIS_CONDUIRE"]',
  cout = 'Gratuit',
  validite = '10 ans',
  taux_reussite = 94,
  vues = 3870
WHERE code = 'CNI';

-- ── PASSEPORT ─────────────────────────────────────────────────
UPDATE types_services SET
  description_longue = 'Le passeport biométrique guinéen est le titre de voyage officiel permettant à tout citoyen guinéen de se déplacer à l''international. Il intègre une puce électronique contenant les données biométriques du titulaire. Il est exigé pour tous les voyages hors de la zone CEDEAO.',
  prerequis = '[
    "CNI en cours de validité",
    "Acte de naissance original ou copie légalisée",
    "Justificatif de domicile de moins de 3 mois",
    "2 photos biométriques récentes fond blanc",
    "Ancien passeport (en cas de renouvellement)"
  ]',
  etapes = '[
    {"numero": 1, "titre": "Demande en ligne", "description": "Soumettez votre dossier complet sur la plateforme"},
    {"numero": 2, "titre": "Prise biométrique", "description": "Rendez-vous au centre pour la photo et les empreintes digitales"},
    {"numero": 3, "titre": "Traitement & personnalisation", "description": "Fabrication et personnalisation du passeport biométrique"},
    {"numero": 4, "titre": "Retrait", "description": "Récupérez votre passeport au guichet des Affaires Étrangères"}
  ]',
  faq = '[
    {"question": "Puis-je voyager avec mon récépissé en attendant mon passeport ?", "reponse": "Non, le récépissé n''est pas un titre de voyage valide. Attendez le passeport final."},
    {"question": "Mon passeport est expiré, puis-je le renouveler depuis l''étranger ?", "reponse": "Oui, via l''ambassade ou le consulat guinéen de votre pays de résidence."},
    {"question": "Quelle est la durée de validité ?", "reponse": "Le passeport biométrique est valide 5 ans pour les adultes et 2 ans pour les mineurs."}
  ]',
  services_lies = '["CNI", "ACTE_NAISSANCE"]',
  cout = '150 000 GNF',
  validite = '5 ans (adulte) / 2 ans (mineur)',
  taux_reussite = 91,
  vues = 2150
WHERE code = 'PASSEPORT';

-- ── ATTESTATION DE RÉSIDENCE ──────────────────────────────────
UPDATE types_services SET
  description_longue = 'L''attestation de résidence est un document officiel délivré par la mairie de votre commune, certifiant que vous résidez effectivement à l''adresse indiquée. Elle est requise pour de nombreuses démarches administratives, bancaires ou scolaires.',
  prerequis = '[
    "Pièce d''identité en cours de validité (CNI ou passeport)",
    "Justificatif de domicile récent (facture eau, électricité, quittance de loyer)",
    "Formulaire de demande signé"
  ]',
  etapes = '[
    {"numero": 1, "titre": "Demande en ligne", "description": "Remplissez le formulaire avec votre adresse complète et joignez vos justificatifs"},
    {"numero": 2, "titre": "Vérification", "description": "L''agent de la mairie vérifie votre dossier"},
    {"numero": 3, "titre": "Délivrance", "description": "L''attestation est signée et tamponnée par le maire ou son délégué"}
  ]',
  faq = '[
    {"question": "Combien de temps est-elle valable ?", "reponse": "L''attestation de résidence est généralement valable 3 mois à compter de sa date de délivrance."},
    {"question": "Puis-je la demander pour quelqu''un d''autre ?", "reponse": "Oui, avec une procuration légalisée et la pièce d''identité du mandataire."}
  ]',
  services_lies = '["CNI", "ACTE_NAISSANCE"]',
  cout = 'Gratuit',
  validite = '3 mois',
  taux_reussite = 98,
  vues = 890
WHERE code = 'ATTESTATION_RES';

-- ── PERMIS DE CONDUIRE ────────────────────────────────────────
UPDATE types_services SET
  description_longue = 'Le permis de conduire guinéen est le titre officiel autorisant son titulaire à conduire un véhicule à moteur sur le territoire national. Il est délivré après réussite des examens théorique (code de la route) et pratique (conduite). Plusieurs catégories sont disponibles selon le type de véhicule.',
  prerequis = '[
    "CNI en cours de validité",
    "Certificat médical d''aptitude à la conduite (médecin agréé)",
    "2 photos d''identité récentes",
    "Attestation de réussite aux examens code et conduite",
    "Justificatif de domicile"
  ]',
  etapes = '[
    {"numero": 1, "titre": "Inscription en ligne", "description": "Soumettez votre dossier avec vos documents et l''attestation de réussite aux examens"},
    {"numero": 2, "titre": "Vérification du dossier", "description": "L''agent du Ministère des Transports vérifie la conformité des documents"},
    {"numero": 3, "titre": "Fabrication", "description": "Personnalisation et impression du permis de conduire sécurisé"},
    {"numero": 4, "titre": "Retrait", "description": "Récupérez votre permis au guichet sur présentation du récépissé"}
  ]',
  faq = '[
    {"question": "Mon permis étranger est-il valide en Guinée ?", "reponse": "Les permis CEDEAO sont reconnus. Les autres nécessitent une conversion ou un permis international."},
    {"question": "Comment obtenir un duplicata en cas de perte ?", "reponse": "Déposez une déclaration de perte à la police, puis faites une demande de duplicata avec les pièces requises."},
    {"question": "Quelles catégories sont disponibles ?", "reponse": "A (moto), B (voiture), C (poids lourd), D (transport en commun) et leurs sous-catégories."}
  ]',
  services_lies = '["CNI", "ATTESTATION_RES"]',
  cout = '75 000 GNF',
  validite = '10 ans',
  taux_reussite = 89,
  vues = 1560
WHERE code = 'PERMIS_CONDUIRE';
