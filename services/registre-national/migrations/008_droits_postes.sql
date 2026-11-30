-- ═══════════════════════════════════════════════════════════════════
-- Les droits d'un poste
--
-- Jusqu'ici, tout poste authentifié pouvait tout faire : enrôler, poser une
-- filiation, trancher un litige de déduplication, lister tous les individus.
-- C'était acceptable tant que les seuls postes étaient ceux de l'enrôlement.
-- Ce ne l'est plus depuis qu'une AUTRE autorité — la mairie — s'y connecte
-- pour instruire ses dossiers : elle n'a besoin que de LIRE une identité
-- dont on lui donne l'UIN, et rien d'autre.
--
--   ENROLEMENT    tout ce que le registre expose aux postes (défaut : les
--                 postes existants gardent ce qu'ils avaient) ;
--   CONSULTATION  la seule lecture d'une identité par son UIN — ni liste,
--                 ni journal, ni écriture.
-- ═══════════════════════════════════════════════════════════════════
ALTER TABLE registre.poste ADD COLUMN IF NOT EXISTS droits VARCHAR(16) NOT NULL DEFAULT 'ENROLEMENT';

DO $$ BEGIN
  ALTER TABLE registre.poste ADD CONSTRAINT poste_droits_valides
    CHECK (droits IN ('ENROLEMENT', 'CONSULTATION'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- La mairie consulte ; elle n'enrôle pas.
UPDATE registre.poste SET droits = 'CONSULTATION' WHERE identifiant = 'service-mairie-conakry';
