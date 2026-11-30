-- ═══════════════════════════════════════════════════════════════════
-- LA DÉCLARATION DE DÉCÈS
--
-- Troisième type de dossier, et le premier à avoir BESOIN des deux familles
-- de colonnes à la fois :
--
--   uin_concerne / qualite_demandeur   comme une copie d'acte de naissance
--                                      — la personne concernée (le défunt)
--                                      existe déjà, et l'art. 209 s'applique
--                                      (seuls les proches déclarent) ;
--   declaration / hors_delai           comme une déclaration de naissance
--                                      — ce qui est déclaré (date, heure,
--                                      lieu du décès) ne vient pas du
--                                      registre, et un délai légal court
--                                      (3 jours, Code civil) s'applique.
--
-- Une déclaration de naissance n'avait ni l'un ni l'autre réunis ; une
-- copie d'acte n'avait que le premier. Le décès a les deux : la contrainte
-- de cohérence du dossier s'enrichit d'un troisième cas plutôt que de se
-- réécrire.
-- ═══════════════════════════════════════════════════════════════════
ALTER TABLE dossier DROP CONSTRAINT IF EXISTS dossier_coherence_type;
ALTER TABLE dossier ADD CONSTRAINT dossier_coherence_type CHECK (
  (type_document = 'ActeNaissance'        AND uin_concerne IS NOT NULL AND qualite_demandeur IS NOT NULL AND declaration IS NULL)
  OR
  (type_document = 'DeclarationNaissance' AND uin_concerne IS NULL     AND qualite_demandeur IS NULL     AND declaration IS NOT NULL)
  OR
  (type_document = 'DeclarationDeces'     AND uin_concerne IS NOT NULL AND qualite_demandeur IS NOT NULL AND declaration IS NOT NULL)
);

-- Le contrôle du délai de décès se mène à part de celui de l'art. 209 — les
-- deux questions sont indépendantes (qui déclare ? dans les temps ?) et
-- toutes deux peuvent exiger de l'agent qu'il vérifie une pièce. Les
-- confondre dans controle_209 aurait rendu l'un ou l'autre invisible selon
-- lequel l'écrase en dernier.
ALTER TABLE dossier ADD COLUMN IF NOT EXISTS controle_delai JSONB;

-- Un registre d'actes de décès distinct de celui des naissances — comme
-- dans un état civil réel, qui tient des registres séparés par nature
-- d'acte plutôt qu'une numérotation unique.
CREATE SEQUENCE IF NOT EXISTS seq_numero_acte_deces_mairie START 1;
