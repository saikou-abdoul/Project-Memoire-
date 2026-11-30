-- L'index idx_vc_index_statut (migration 011) était unique sur index_statut
-- SEUL — correct tant qu'une seule autorité externe (la mairie) existait.
-- Avec une deuxième (le transport), le défaut apparaît : chaque autorité
-- publie SA PROPRE liste de révocation, à sa propre adresse
-- (mairie/statut/1, transport/statut/1) — la position 65539 de la mairie
-- et la position 65539 du transport ne désignent pas la même chose, elles
-- ne devraient donc jamais entrer en conflit. L'unicité doit porter sur le
-- COUPLE (émetteur, position), pas sur la position seule.
DROP INDEX IF EXISTS idx_vc_index_statut;

CREATE UNIQUE INDEX IF NOT EXISTS idx_vc_index_statut
    ON verifiable_credentials (emetteur_did, index_statut)
    WHERE index_statut IS NOT NULL;
