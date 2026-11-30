-- ═══════════════════════════════════════════════════════════════════
-- LE DÉCÈS — un troisième événement d'état civil, après la naissance
--
-- Contrairement à la déclaration de naissance, le décès ne CRÉE personne :
-- il CLÔT une identité déjà enrôlée. L'individu existe déjà au registre
-- (souvent muni d'un UIN) ; on y ajoute un statut terminal et les
-- circonstances du décès, sans toucher à ce qui a déjà été enrôlé.
--
-- Un nouveau droit de poste, DECES, distinct de DECLARATION : poser une
-- filiation à la naissance et clore une identité au décès ne sont pas le
-- même pouvoir, et un poste qui n'a que l'un ne doit pas pouvoir l'autre.
-- ═══════════════════════════════════════════════════════════════════

-- Un décès n'invalide pas l'identité : une copie de l'acte de naissance
-- d'une personne décédée doit rester possible (succession, état civil des
-- enfants...). DECEDE rejoint donc ENROLE comme statut « réel » d'une
-- identité, à la différence d'EN_COURS (dossier pas encore enrôlé) ou
-- REJETE (dossier refusé).
ALTER TABLE etat_civil.individu DROP CONSTRAINT IF EXISTS individu_statut_check;
ALTER TABLE etat_civil.individu ADD CONSTRAINT individu_statut_check
  CHECK (statut IN ('EN_COURS', 'LITIGE', 'ENROLE', 'REJETE', 'DECEDE'));

ALTER TABLE etat_civil.individu ADD COLUMN IF NOT EXISTS date_deces  DATE;
ALTER TABLE etat_civil.individu ADD COLUMN IF NOT EXISTS heure_deces TIME;
ALTER TABLE etat_civil.individu ADD COLUMN IF NOT EXISTS lieu_deces  VARCHAR(150);

-- Le droit de clore une identité. La mairie l'obtient aux côtés de
-- CONSULTATION et DECLARATION — toujours pas ENROLEMENT, qui resterait
-- réservé aux postes d'enrôlement biométrique.
DO $$ BEGIN
  ALTER TABLE registre.poste DROP CONSTRAINT IF EXISTS poste_droits_valides_multi;
  ALTER TABLE registre.poste ADD CONSTRAINT poste_droits_valides_multi CHECK (
    droits_multiples <@ ARRAY['ENROLEMENT', 'CONSULTATION', 'DECLARATION', 'DECES']
    AND array_length(droits_multiples, 1) > 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

UPDATE registre.poste SET droits_multiples = ARRAY['CONSULTATION', 'DECLARATION', 'DECES']
 WHERE identifiant = 'service-mairie-conakry';
