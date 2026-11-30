-- ═══════════════════════════════════════════════════════════════════
-- LE MARIAGE — un lien entre deux identités, pas un événement sur une seule
--
-- Contrairement à la naissance (crée une identité) et au décès (clôt une
-- identité), le mariage ne touche NI l'une NI l'autre : il ENREGISTRE une
-- relation entre deux personnes déjà enrôlées. D'où une table à part,
-- symétrique — epoux_id et epouse_id, jamais une colonne sur `individu`.
--
-- Un troisième droit de poste, MARIAGE, distinct de DECES et DECLARATION :
-- la mairie ne peut ni enrôler, ni biométrie, mais elle peut désormais
-- déclarer une naissance, clore un décès, et enregistrer un mariage — trois
-- pouvoirs, jamais confondus avec celui d'un poste d'enrôlement.
-- ═══════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS etat_civil.mariage (
    id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    epoux_id                   UUID NOT NULL REFERENCES etat_civil.individu(id),
    epouse_id                  UUID NOT NULL REFERENCES etat_civil.individu(id),
    date_mariage               DATE NOT NULL,
    lieu_mariage                VARCHAR(150),
    region_mariage             VARCHAR(100),
    prefecture_mariage         VARCHAR(100),
    sous_prefecture_mariage    VARCHAR(100),
    -- Code civil guinéen : monogamie par défaut ; la polygamie suppose
    -- l'accord de la ou des épouse(s) actuelle(s) — recueilli en amont,
    -- déclarativement, par la mairie (voir dossiers.controller.js).
    regime                     VARCHAR(20) NOT NULL CHECK (regime IN ('MONOGAME', 'POLYGAME')),
    temoin_epoux                JSONB,
    temoin_epouse               JSONB,
    numero_acte                VARCHAR(40),
    officier_etat_civil        VARCHAR(150),
    -- Terminal comme pour le décès, mais réversible dans la vie réelle
    -- (divorce) : contrairement à DECEDE, ACTIF peut redevenir DISSOUS.
    -- Le divorce n'est pas construit dans ce lot ; la colonne l'anticipe.
    statut                     VARCHAR(20) NOT NULL DEFAULT 'ACTIF' CHECK (statut IN ('ACTIF', 'DISSOUS')),
    dissous_le                 DATE,
    created_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mariage_epoux  ON etat_civil.mariage(epoux_id)  WHERE statut = 'ACTIF';
CREATE INDEX IF NOT EXISTS idx_mariage_epouse ON etat_civil.mariage(epouse_id) WHERE statut = 'ACTIF';

-- Une même épouse ne peut avoir qu'un mariage ACTIF à la fois (monogamie du
-- côté de l'épouse, quel que soit le régime choisi par l'époux) — contrainte
-- posée ici, pas seulement contrôlée en code : la base la refuse même si un
-- appel direct contournait l'API.
CREATE UNIQUE INDEX IF NOT EXISTS idx_mariage_epouse_actif_unique
  ON etat_civil.mariage(epouse_id) WHERE statut = 'ACTIF';

DO $$ BEGIN
  ALTER TABLE registre.poste ADD CONSTRAINT poste_droits_valides_multi CHECK (
    droits_multiples <@ ARRAY['ENROLEMENT', 'CONSULTATION', 'DECLARATION', 'DECES', 'MARIAGE']
    AND array_length(droits_multiples, 1) > 0);
EXCEPTION WHEN duplicate_object THEN
  ALTER TABLE registre.poste DROP CONSTRAINT poste_droits_valides_multi;
  ALTER TABLE registre.poste ADD CONSTRAINT poste_droits_valides_multi CHECK (
    droits_multiples <@ ARRAY['ENROLEMENT', 'CONSULTATION', 'DECLARATION', 'DECES', 'MARIAGE']
    AND array_length(droits_multiples, 1) > 0);
END $$;

UPDATE registre.poste SET droits_multiples = ARRAY['CONSULTATION', 'DECLARATION', 'DECES', 'MARIAGE']
 WHERE identifiant = 'service-mairie-conakry';
