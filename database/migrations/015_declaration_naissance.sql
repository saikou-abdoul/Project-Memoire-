-- ═══════════════════════════════════════════════════════════════════
-- LOT 8 — LA DÉCLARATION DE NAISSANCE, AU CATALOGUE DU GUICHET
--
-- Jusqu'ici, le guichet ne savait offrir qu'une COPIE d'un acte déjà
-- dressé (ACTE_NAISSANCE) — ce qui suppose que l'enfant est déjà enrôlé,
-- donc muni d'un UIN. Un nouveau-né n'en a pas : c'est l'acte lui-même
-- qu'il faut dresser pour la première fois (Code civil, art. 181), dans
-- le délai de deux mois que fixe le Code de l'Enfant (art. 103).
--
-- Même autorité que l'acte de naissance — la mairie —, mais un service
-- distinct : le parent qui déclare son enfant n'a ni UIN à donner, ni
-- qualité à justifier au sens de l'art. 209 (il agit pour son propre
-- enfant, pas pour un tiers).
-- ═══════════════════════════════════════════════════════════════════
INSERT INTO types_services (code, libelle, description, ministere, delai_traitement, documents_requis)
SELECT 'DECLARATION_NAISSANCE', 'Déclaration de naissance',
       'Dresser l''acte de naissance d''un enfant qui n''en a pas encore - dans les deux mois de sa naissance',
       'Mairie', 5,
       '["Certificat d''accouchement (hôpital, clinique ou sage-femme)"]'
WHERE NOT EXISTS (SELECT 1 FROM types_services WHERE code = 'DECLARATION_NAISSANCE');

UPDATE types_services SET mode_retrait = 'NUMERIQUE' WHERE code = 'DECLARATION_NAISSANCE';
