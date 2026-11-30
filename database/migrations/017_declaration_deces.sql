-- ═══════════════════════════════════════════════════════════════════
-- LA DÉCLARATION DE DÉCÈS, AU CATALOGUE DU GUICHET
--
-- Même autorité que la naissance — la mairie —, mais un acte qui CLÔT une
-- identité déjà enrôlée plutôt que d'en créer une. Code civil guinéen :
-- trois jours pour déclarer, passé quoi un jugement du tribunal compétent
-- est exigé. Seuls les proches déclarent (art. 209) — contrairement à la
-- naissance, où le déclarant agit pour son propre enfant.
-- ═══════════════════════════════════════════════════════════════════
INSERT INTO types_services (code, libelle, description, ministere, delai_traitement, documents_requis)
SELECT 'DECLARATION_DECES', 'Déclaration de décès',
       'Déclarer le décès d''un proche et obtenir l''acte de décès — dans les trois jours suivant le décès',
       'Mairie', 2,
       '["Document de l''hôpital confirmant le décès", "Attestation des autorités locales (quartier)"]'
WHERE NOT EXISTS (SELECT 1 FROM types_services WHERE code = 'DECLARATION_DECES');

UPDATE types_services SET mode_retrait = 'NUMERIQUE', cout = '5 000 GNF'
 WHERE code = 'DECLARATION_DECES';
