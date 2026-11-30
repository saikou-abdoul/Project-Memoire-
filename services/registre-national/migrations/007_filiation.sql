-- ═══════════════════════════════════════════════════════════════════
-- Filiation et lieu de naissance détaillé
--
-- Le registre savait dire QUI est une personne. Il ne savait pas dire DE
-- QUI elle est née — et c'est pourtant ce qu'un acte de naissance atteste.
-- Sans filiation, ce qu'on délivrait était un extrait d'identité portant le
-- titre d'acte de naissance : le document dit plus que la donnée ne permet.
--
-- Trois ajouts, tirés de l'acte guinéen lui-même :
--
--   Le lieu, en trois niveaux. « Kankan » ne suffit pas : l'acte porte la
--   région, la préfecture et la sous-préfecture, parce que ce sont trois
--   autorités distinctes et que c'est la sous-préfecture qui tient le
--   registre. L'ancien champ libre est conservé — il porte les dossiers
--   déjà saisis, et le supprimer les rendrait muets.
--
--   L'heure de naissance. Elle figure sur l'acte, et elle n'est pas
--   décorative : elle départage deux jumeaux, donc l'aînesse, donc parfois
--   une succession.
--
--   La filiation, dans une table à part. Un individu a un père, une mère,
--   et un déclarant qui peut être l'un des deux ou un tiers. Les mettre en
--   colonnes sur l'individu obligerait à en figer le nombre et à répéter
--   dix colonnes par parent.
-- ═══════════════════════════════════════════════════════════════════

ALTER TABLE etat_civil.individu
    ADD COLUMN IF NOT EXISTS heure_naissance          TIME,
    ADD COLUMN IF NOT EXISTS region_naissance         VARCHAR(100),
    ADD COLUMN IF NOT EXISTS prefecture_naissance     VARCHAR(100),
    ADD COLUMN IF NOT EXISTS sous_prefecture_naissance VARCHAR(100),
    ADD COLUMN IF NOT EXISTS numero_acte              VARCHAR(40),
    ADD COLUMN IF NOT EXISTS acte_dresse_le           DATE,
    ADD COLUMN IF NOT EXISTS officier_etat_civil      VARCHAR(150);

COMMENT ON COLUMN etat_civil.individu.numero_acte IS
    'Numéro de l''acte de naissance, distinct de l''UIN. L''acte est un '
    'document, l''UIN désigne une personne : un acte se réédite, une '
    'personne non.';

COMMENT ON COLUMN etat_civil.individu.officier_etat_civil IS
    'L''officier qui a dressé l''acte. Un acte d''état civil est signé par '
    'quelqu''un — c''est ce qui le distingue d''une simple fiche.';

-- ─── Filiation ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS etat_civil.filiation (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    individu_id     UUID NOT NULL REFERENCES etat_civil.individu(id) ON DELETE CASCADE,

    -- PERE, MERE ou DECLARANT. Le déclarant est souvent le père, mais pas
    -- toujours : l'acte le distingue, et le registre doit pouvoir aussi.
    role            VARCHAR(12) NOT NULL
                    CHECK (role IN ('PERE', 'MERE', 'DECLARANT')),

    nom             VARCHAR(100) NOT NULL,
    prenom          VARCHAR(100),
    date_naissance  DATE,
    nationalite     VARCHAR(60),
    profession      VARCHAR(100),

    -- Le parent peut n'avoir aucun identifiant national : c'est le cas
    -- ordinaire d'une population qui s'enrôle. La colonne est donc
    -- facultative, et son absence n'invalide pas la filiation.
    numero_identification VARCHAR(40),

    -- Adresse déclarée, aux mêmes trois niveaux que le lieu de naissance.
    region          VARCHAR(100),
    prefecture      VARCHAR(100),
    sous_prefecture VARCHAR(100),
    quartier        VARCHAR(100),
    secteur         VARCHAR(60),

    -- Renseigné pour le déclarant seul : père, mère, oncle, sage-femme…
    lien_parente    VARCHAR(60),

    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Un seul père, une seule mère, un seul déclarant par individu. La
-- contrainte évite qu'une correction ajoute une ligne au lieu de remplacer
-- l'ancienne — un acte à deux mères serait ingérable à l'impression.
CREATE UNIQUE INDEX IF NOT EXISTS idx_filiation_individu_role
    ON etat_civil.filiation (individu_id, role);

CREATE INDEX IF NOT EXISTS idx_filiation_individu
    ON etat_civil.filiation (individu_id);

COMMENT ON TABLE etat_civil.filiation IS
    'Père, mère et déclarant d''un individu. Une ligne par rôle : c''est ce '
    'que porte l''acte de naissance, et ce qu''un extrait d''identité ne '
    'savait pas dire.';
