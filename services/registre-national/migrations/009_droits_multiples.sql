-- ═══════════════════════════════════════════════════════════════════
-- LOT 8 — LES DROITS D'UN POSTE DEVIENNENT UN ENSEMBLE
--
-- Jusqu'ici, un poste avait UN droit : ENROLEMENT (tout) ou CONSULTATION
-- (lire une identité par UIN, rien d'autre). C'était suffisant tant que la
-- mairie ne faisait que délivrer des COPIES d'actes déjà dressés.
--
-- Ce n'est plus le cas : le Code civil (art. 181) fait du maire un OFFICIER
-- DE L'ÉTAT CIVIL, qui DRESSE l'acte de naissance — il ne se contente pas
-- d'en lire une copie. La mairie doit donc pouvoir déclarer une naissance
-- (créer la personne, poser sa filiation), tout en gardant sa capacité de
-- lecture pour les copies, et sans jamais retrouver les pouvoirs d'un poste
-- d'enrôlement — biométrie, déduplication, liste de toute la population,
-- purge.
--
--   ENROLEMENT    tout ce que le registre expose (inchangé) ;
--   CONSULTATION  lire une identité par UIN ;
--   DECLARATION   créer un individu et poser sa filiation — jamais lire ou
--                 modifier une identité qu'on n'a pas soi-même déclarée,
--                 jamais de biométrie.
--
-- Un poste peut désormais cumuler plusieurs droits. La mairie aura les
-- deux qui la concernent ; le guichet et les postes d'enrôlement gardent
-- ENROLEMENT seul, qui les couvre tous.
-- ═══════════════════════════════════════════════════════════════════
ALTER TABLE registre.poste ADD COLUMN IF NOT EXISTS droits_multiples TEXT[];

UPDATE registre.poste SET droits_multiples = ARRAY[droits]
 WHERE droits_multiples IS NULL;

-- La mairie garde sa consultation (copies d'actes existants) et gagne la
-- déclaration (dresser un acte pour quelqu'un qui n'existe pas encore).
UPDATE registre.poste SET droits_multiples = ARRAY['CONSULTATION', 'DECLARATION']
 WHERE identifiant = 'service-mairie-conakry';

ALTER TABLE registre.poste ALTER COLUMN droits_multiples SET NOT NULL;
ALTER TABLE registre.poste ALTER COLUMN droits_multiples SET DEFAULT ARRAY['ENROLEMENT'];

DO $$ BEGIN
  ALTER TABLE registre.poste ADD CONSTRAINT poste_droits_valides_multi CHECK (
    droits_multiples <@ ARRAY['ENROLEMENT', 'CONSULTATION', 'DECLARATION']
    AND array_length(droits_multiples, 1) > 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- L'ancienne colonne reste, pour ne rien casser d'un déploiement qui ne
-- relirait qu'elle ; le code applicatif lit désormais `droits_multiples`.
