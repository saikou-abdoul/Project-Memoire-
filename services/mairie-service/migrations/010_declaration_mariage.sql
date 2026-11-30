-- ═══════════════════════════════════════════════════════════════════
-- LA DÉCLARATION DE MARIAGE
--
-- Un seul des deux conjoints dépose, au nom des deux (décision confirmée) :
-- il n'y a donc jamais de tiers déclarant, contrairement au décès. Les deux
-- identités sont déjà enrôlées — contrairement à une naissance.
--
--   uin_demandeur        l'époux ou l'épouse qui dépose ;
--   uin_concerne         l'autre conjoint — jamais un tiers ;
--   qualite_demandeur    'EPOUX' ou 'EPOUSE' : quel rôle joue le demandeur,
--                         pas un degré de parenté (l'art. 209 ne s'applique
--                         pas, personne ne demande copie de l'acte d'autrui) ;
--   declaration           date/lieu du mariage, régime, consentement
--                         polygame déclaratif, témoins.
--
-- Mêmes trois colonnes renseignées que pour une déclaration de décès, mais
-- un type_document différent les distingue sans ambiguïté.
-- ═══════════════════════════════════════════════════════════════════
ALTER TABLE dossier DROP CONSTRAINT IF EXISTS dossier_coherence_type;
ALTER TABLE dossier ADD CONSTRAINT dossier_coherence_type CHECK (
  (type_document = 'ActeNaissance'        AND uin_concerne IS NOT NULL AND qualite_demandeur IS NOT NULL AND declaration IS NULL)
  OR
  (type_document = 'DeclarationNaissance' AND uin_concerne IS NULL     AND qualite_demandeur IS NULL     AND declaration IS NOT NULL)
  OR
  (type_document = 'DeclarationDeces'     AND uin_concerne IS NOT NULL AND qualite_demandeur IS NOT NULL AND declaration IS NOT NULL)
  OR
  (type_document = 'DeclarationMariage'   AND uin_concerne IS NOT NULL AND qualite_demandeur IS NOT NULL AND declaration IS NOT NULL)
);

-- 'EPOUX'/'EPOUSE' ne sont pas des degrés de parenté au sens de l'art. 209
-- (déjà listés ici pour les autres dossiers) : c'est bien la même colonne,
-- qui porte selon le type de dossier un degré de parenté OU un rôle dans
-- le mariage — la contrainte doit donc accepter les deux vocabulaires.
ALTER TABLE dossier DROP CONSTRAINT IF EXISTS dossier_qualite_demandeur_check;
ALTER TABLE dossier ADD CONSTRAINT dossier_qualite_demandeur_check
  CHECK (qualite_demandeur IN ('INTERESSE', 'ASCENDANT', 'DESCENDANT', 'CONJOINT', 'TUTEUR', 'EPOUX', 'EPOUSE'));

-- Un registre d'actes de mariage distinct, comme pour le décès.
CREATE SEQUENCE IF NOT EXISTS seq_numero_acte_mariage_mairie START 1;
