-- ═══════════════════════════════════════════════════════════════════
-- LOT 8 — LA DÉCLARATION DE NAISSANCE
--
-- Jusqu'ici, la mairie ne savait faire qu'une chose : délivrer une COPIE
-- d'un acte déjà dressé — ce qui suppose que la personne concernée est
-- déjà enrôlée au registre, donc munie d'un UIN.
--
-- Un nouveau-né n'a pas d'UIN : il n'existe encore nulle part. C'est
-- justement l'objet de la déclaration de naissance — dresser l'acte pour
-- la première fois, au sens de l'art. 181 du Code civil (le maire, officier
-- de l'état civil). L'enrôlement biométrique, lui, viendra des années plus
-- tard ; il ne conditionne pas l'acte.
--
-- Un même dossier sert donc désormais deux objets, distingués par
-- `type_document` :
--
--   ActeNaissance        copie d'un acte déjà dressé — uin_concerne obligatoire,
--                        contrôle de l'art. 209 (qui a le droit de la demander).
--   DeclarationNaissance dresser l'acte pour la première fois — pas d'UIN à
--                        ce stade, pas d'art. 209 (le déclarant agit pour son
--                        propre enfant, pas pour un tiers), mais un délai
--                        légal à respecter (Code de l'Enfant, art. 103).
-- ═══════════════════════════════════════════════════════════════════

-- Une déclaration n'a ni personne déjà concernée, ni qualité au sens de
-- l'art. 209 : c'est le contraire d'une copie, ces deux colonnes cessent
-- d'être obligatoires pour elle.
ALTER TABLE dossier ALTER COLUMN uin_concerne DROP NOT NULL;
ALTER TABLE dossier ALTER COLUMN qualite_demandeur DROP NOT NULL;

-- Ce que porte une déclaration : identité de l'enfant, parents, déclarant,
-- et si le délai légal est dépassé, la référence du jugement supplétif qui
-- seul permet alors à l'officier de signer (Code civil, art. 201).
-- Aucune donnée personnelle n'est dupliquée ailleurs qu'ici avant la
-- signature : c'est l'acte signé, une fois établi, qui en devient le seul
-- porteur côté mairie — comme pour une copie.
ALTER TABLE dossier ADD COLUMN IF NOT EXISTS declaration JSONB;

-- Cohérence selon le type de document : une copie porte une personne
-- concernée et une qualité ; une déclaration porte les données à déclarer,
-- et ni l'une ni l'autre des deux premières.
ALTER TABLE dossier DROP CONSTRAINT IF EXISTS dossier_coherence_type;
ALTER TABLE dossier ADD CONSTRAINT dossier_coherence_type CHECK (
  (type_document = 'ActeNaissance'        AND uin_concerne IS NOT NULL AND qualite_demandeur IS NOT NULL AND declaration IS NULL)
  OR
  (type_document = 'DeclarationNaissance' AND uin_concerne IS NULL     AND qualite_demandeur IS NULL     AND declaration IS NOT NULL)
);

-- Le délai légal calculé au dépôt (art. 103 du Code de l'Enfant : deux
-- mois). Conservé tel quel plutôt que recalculé à chaque lecture : la date
-- du jour avance, la question posée à l'instruction — « était-ce dans les
-- délais au moment du dépôt ? » — ne doit pas changer de réponse ensuite.
-- Toujours vrai pour une copie d'acte, qui n'a pas de délai.
ALTER TABLE dossier ADD COLUMN IF NOT EXISTS hors_delai BOOLEAN NOT NULL DEFAULT FALSE;
