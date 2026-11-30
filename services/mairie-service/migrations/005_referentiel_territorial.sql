-- ═══════════════════════════════════════════════════════════════════
-- LE RÉFÉRENTIEL TERRITORIAL ET LA MAIRIE
--
-- La mairie n'était, jusqu'ici, qu'un mot : « Conakry », dans une colonne de
-- l'agent. Elle devient une entité, et son RESSORT une liste de communes.
--
-- Le découpage suit celui de la Guinée, et non celui des Comores :
--
--     Région  →  Préfecture  →  Commune
--
-- Conakry a un statut particulier : ville et région à la fois, sans
-- préfecture au sens des autres régions. Le registre l'enregistre comme
-- « région Conakry, préfecture Conakry » ; le référentiel fait de même, pour
-- que les deux se rejoignent sans traduction.
--
-- Pourquoi cela compte : une mairie ne délivre copie que des actes inscrits
-- dans SES registres. La commune où l'acte a été dressé dit donc si le
-- dossier relève d'elle — ce qu'aucune colonne ne permettait de vérifier.
--
-- Référentiel, et non copie de personnes : on y trouve des lieux, jamais
-- quelqu'un.
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS region (
    id   SMALLSERIAL PRIMARY KEY,
    nom  VARCHAR(60) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS prefecture (
    id         SMALLSERIAL PRIMARY KEY,
    region_id  SMALLINT    NOT NULL REFERENCES region (id),
    nom        VARCHAR(60) NOT NULL,
    UNIQUE (region_id, nom)
);

CREATE TABLE IF NOT EXISTS mairie (
    id         SMALLSERIAL PRIMARY KEY,
    nom        VARCHAR(120) NOT NULL UNIQUE,
    adresse    VARCHAR(200),
    telephone  VARCHAR(30),
    -- L'identité sous laquelle elle signe ses actes.
    did        VARCHAR(200) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS commune (
    id             SMALLSERIAL PRIMARY KEY,
    prefecture_id  SMALLINT    NOT NULL REFERENCES prefecture (id),
    nom            VARCHAR(60) NOT NULL,
    type           VARCHAR(8)  NOT NULL DEFAULT 'URBAINE' CHECK (type IN ('URBAINE', 'RURALE')),
    -- La mairie dans le ressort de laquelle sont tenus les registres de
    -- l'état civil de cette commune. NULL : aucune mairie de la plateforme.
    mairie_id      SMALLINT    REFERENCES mairie (id),
    UNIQUE (prefecture_id, nom)
);

-- ─── Les huit régions et leurs préfectures ──────────────────────────
INSERT INTO region (nom) VALUES
  ('Boké'), ('Conakry'), ('Faranah'), ('Kankan'), ('Kindia'), ('Labé'), ('Mamou'), ('Nzérékoré')
ON CONFLICT (nom) DO NOTHING;

INSERT INTO prefecture (region_id, nom)
SELECT r.id, p.nom FROM (VALUES
  ('Boké', 'Boffa'), ('Boké', 'Boké'), ('Boké', 'Fria'), ('Boké', 'Gaoual'), ('Boké', 'Koundara'),
  ('Conakry', 'Conakry'),
  ('Faranah', 'Dabola'), ('Faranah', 'Dinguiraye'), ('Faranah', 'Faranah'), ('Faranah', 'Kissidougou'),
  ('Kankan', 'Kankan'), ('Kankan', 'Kérouané'), ('Kankan', 'Kouroussa'), ('Kankan', 'Mandiana'), ('Kankan', 'Siguiri'),
  ('Kindia', 'Coyah'), ('Kindia', 'Dubréka'), ('Kindia', 'Forécariah'), ('Kindia', 'Kindia'), ('Kindia', 'Télimélé'),
  ('Labé', 'Koubia'), ('Labé', 'Labé'), ('Labé', 'Lélouma'), ('Labé', 'Mali'), ('Labé', 'Tougué'),
  ('Mamou', 'Dalaba'), ('Mamou', 'Mamou'), ('Mamou', 'Pita'),
  ('Nzérékoré', 'Beyla'), ('Nzérékoré', 'Guéckédou'), ('Nzérékoré', 'Lola'), ('Nzérékoré', 'Macenta'),
  ('Nzérékoré', 'Nzérékoré'), ('Nzérékoré', 'Yomou')
) AS p(region, nom) JOIN region r ON r.nom = p.region
ON CONFLICT (region_id, nom) DO NOTHING;

-- ─── La mairie de la plateforme, et son ressort ─────────────────────
INSERT INTO mairie (nom, adresse, did) VALUES
  ('Mairie de Conakry — service de l''état civil', 'Kaloum, Conakry', 'did:web:gudustech.com:mairie-conakry')
ON CONFLICT (nom) DO NOTHING;

-- Les cinq communes urbaines historiques de la ville de Conakry. Le
-- découpage de la capitale a fait l'objet de réformes : la liste se tient à
-- jour ici, sans toucher au code.
INSERT INTO commune (prefecture_id, nom, type, mairie_id)
SELECT p.id, c.nom, 'URBAINE', (SELECT id FROM mairie WHERE did = 'did:web:gudustech.com:mairie-conakry')
  FROM (VALUES ('Kaloum'), ('Dixinn'), ('Matam'), ('Ratoma'), ('Matoto')) AS c(nom)
  JOIN prefecture p ON p.nom = 'Conakry'
ON CONFLICT (prefecture_id, nom) DO NOTHING;

-- ─── Les agents appartiennent à une mairie ──────────────────────────
ALTER TABLE agent_mairie ADD COLUMN IF NOT EXISTS mairie_id SMALLINT REFERENCES mairie (id);
UPDATE agent_mairie SET mairie_id = (SELECT id FROM mairie WHERE did = 'did:web:gudustech.com:mairie-conakry')
 WHERE mairie_id IS NULL;
ALTER TABLE agent_mairie ALTER COLUMN mairie_id SET NOT NULL;

-- ─── La commune où l'acte a été dressé ──────────────────────────────
-- Déterminée à l'instruction, d'après le lieu de naissance lu au registre.
-- NULL : lieu inconnu du référentiel — l'agent le constate, rien n'est deviné.
ALTER TABLE dossier ADD COLUMN IF NOT EXISTS commune_acte_id SMALLINT REFERENCES commune (id);
