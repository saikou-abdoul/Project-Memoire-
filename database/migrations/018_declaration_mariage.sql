-- ═══════════════════════════════════════════════════════════════════
-- LA DÉCLARATION DE MARIAGE, AU CATALOGUE DU GUICHET
--
-- Même autorité que la naissance et le décès — la mairie —, mais un acte
-- qui LIE deux identités déjà enrôlées, sans en créer ni en clore aucune.
-- Un seul des deux conjoints dépose, au nom des deux (décision confirmée) :
-- pas de tiers déclarant, contrairement au décès.
-- ═══════════════════════════════════════════════════════════════════
INSERT INTO types_services (code, libelle, description, ministere, delai_traitement, documents_requis)
SELECT 'DECLARATION_MARIAGE', 'Déclaration de mariage',
       'Déclarer un mariage et obtenir l''acte de mariage — l''un des deux époux dépose, au nom des deux',
       'Mairie', 2,
       '["Pièce d''identité du conjoint", "Attestation des autorités locales (quartier)"]'
WHERE NOT EXISTS (SELECT 1 FROM types_services WHERE code = 'DECLARATION_MARIAGE');

UPDATE types_services SET mode_retrait = 'NUMERIQUE', cout = '5 000 GNF'
 WHERE code = 'DECLARATION_MARIAGE';
