-- ═══════════════════════════════════════════════════════════════════
-- Registre national — schéma initial
--
-- Deux schémas plutôt qu'un seul : l'état civil et la biométrie sont
-- séparés pour qu'un accès à l'un ne livre pas l'autre. La séparation
-- est ici logique (deux schémas, deux rôles) et non physique (deux
-- serveurs) — c'est une limite à énoncer, pas à masquer.
-- ═══════════════════════════════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE SCHEMA IF NOT EXISTS etat_civil;
CREATE SCHEMA IF NOT EXISTS biometrie;


-- ─── ÉTAT CIVIL ────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS etat_civil.individu (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    uin             VARCHAR(14) UNIQUE,          -- NULL tant que non attribué
    nom             VARCHAR(100) NOT NULL,
    prenom          VARCHAR(100) NOT NULL,
    date_naissance  DATE         NOT NULL,
    lieu_naissance  VARCHAR(150),
    sexe            VARCHAR(10)  CHECK (sexe IN ('M', 'F')),
    telephone       VARCHAR(20),
    email           VARCHAR(150),
    -- EN_COURS : capture faite, déduplication pas encore tranchée
    -- LITIGE   : rapprochement dans la zone intermédiaire, attend un agent
    statut          VARCHAR(20)  NOT NULL DEFAULT 'EN_COURS'
                    CHECK (statut IN ('EN_COURS', 'LITIGE', 'ENROLE', 'REJETE')),
    motif_rejet     TEXT,
    enrole_le       TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_individu_statut ON etat_civil.individu(statut);
CREATE INDEX IF NOT EXISTS idx_individu_nom    ON etat_civil.individu(nom, prenom);


-- ─── BIOMÉTRIE ─────────────────────────────────────────────────────

-- Une capture est l'acte d'acquisition. Elle est conservée même si elle
-- échoue : c'est ce qui permet d'expliquer un refus à un citoyen.
CREATE TABLE IF NOT EXISTS biometrie.capture (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    individu_id         UUID        NOT NULL REFERENCES etat_civil.individu(id) ON DELETE CASCADE,
    modalite            VARCHAR(20) NOT NULL DEFAULT 'VISAGE'
                        CHECK (modalite IN ('VISAGE', 'EMPREINTE', 'IRIS')),
    score_qualite       NUMERIC(5,2),            -- échelle MOSIP : 0 à 100
    -- Verdict du module anti-usurpation. NULL = contrôle pas encore exécuté.
    vivant              BOOLEAN,
    score_vivacite      NUMERIC(5,4),
    verdict             VARCHAR(20) NOT NULL DEFAULT 'RECUE'
                        CHECK (verdict IN ('RECUE', 'ACCEPTEE', 'REJETEE_QUALITE',
                                           'REJETEE_VIVACITE', 'REJETEE_DETECTION')),
    motif               TEXT,
    agent               VARCHAR(150),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_capture_individu ON biometrie.capture(individu_id);

-- Le modèle est stocké AVEC le gabarit : un vecteur produit par ArcFace
-- n'est pas comparable à un vecteur produit par FaceNet. Sans cette
-- colonne, un changement de modèle corromprait silencieusement toutes
-- les comparaisons.
CREATE TABLE IF NOT EXISTS biometrie.gabarit (
    id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    individu_id     UUID         NOT NULL REFERENCES etat_civil.individu(id) ON DELETE CASCADE,
    capture_id      UUID         REFERENCES biometrie.capture(id) ON DELETE SET NULL,
    modalite        VARCHAR(20)  NOT NULL DEFAULT 'VISAGE',
    modele          VARCHAR(50)  NOT NULL,       -- ex. « Facenet512 », « ArcFace »
    dimension       INTEGER      NOT NULL,       -- longueur du vecteur
    vecteur         BYTEA        NOT NULL,       -- gabarit, jamais l'image
    score_qualite   NUMERIC(5,2),
    actif           BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gabarit_individu ON biometrie.gabarit(individu_id);
-- La déduplication ne compare que des gabarits du même modèle.
CREATE INDEX IF NOT EXISTS idx_gabarit_modele   ON biometrie.gabarit(modele, modalite, actif);

-- Chaque rapprochement, accepté ou rejeté, laisse une trace décidée.
-- C'est ce que MOSIP appelle l'adjudication.
CREATE TABLE IF NOT EXISTS biometrie.deduplication (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    individu_id         UUID        NOT NULL REFERENCES etat_civil.individu(id) ON DELETE CASCADE,
    individu_rapproche  UUID        REFERENCES etat_civil.individu(id) ON DELETE SET NULL,
    score               NUMERIC(6,4) NOT NULL,
    seuil_bas           NUMERIC(6,4) NOT NULL,
    seuil_haut          NUMERIC(6,4) NOT NULL,
    decision            VARCHAR(20) NOT NULL
                        CHECK (decision IN ('NOUVEAU', 'DOUBLON', 'LITIGE')),
    -- Renseignés seulement lorsqu'un agent tranche un litige.
    decision_agent      VARCHAR(20) CHECK (decision_agent IN ('NOUVEAU', 'DOUBLON')),
    agent               VARCHAR(150),
    tranche_le          TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dedup_individu ON biometrie.deduplication(individu_id);
CREATE INDEX IF NOT EXISTS idx_dedup_decision ON biometrie.deduplication(decision);


-- ─── JOURNAL ───────────────────────────────────────────────────────

-- Toute lecture ou comparaison d'un gabarit y est inscrite. Un registre
-- biométrique dont les accès ne sont pas traçables n'est pas auditable.
CREATE TABLE IF NOT EXISTS biometrie.journal (
    id              BIGSERIAL   PRIMARY KEY,
    individu_id     UUID,                        -- pas de FK : le journal survit à l'effacement
    operation       VARCHAR(40) NOT NULL,        -- CAPTURE, EXTRACTION, COMPARAISON_1N, LECTURE…
    detail          JSONB       NOT NULL DEFAULT '{}',
    acteur          VARCHAR(150),
    ip_source       VARCHAR(45),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_journal_individu ON biometrie.journal(individu_id);
CREATE INDEX IF NOT EXISTS idx_journal_date     ON biometrie.journal(created_at);

-- Le journal est en insertion seule. La contrainte est portée par la
-- base, non par la discipline du programmeur : une règle qui ne dépend
-- que du code applicatif n'est pas une garantie.
CREATE OR REPLACE RULE journal_pas_de_maj AS
    ON UPDATE TO biometrie.journal DO INSTEAD NOTHING;
CREATE OR REPLACE RULE journal_pas_de_suppression AS
    ON DELETE TO biometrie.journal DO INSTEAD NOTHING;


-- ─── HORODATAGE AUTOMATIQUE ────────────────────────────────────────

CREATE OR REPLACE FUNCTION etat_civil.touch_updated_at() RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_individu_updated ON etat_civil.individu;
CREATE TRIGGER trg_individu_updated
    BEFORE UPDATE ON etat_civil.individu
    FOR EACH ROW EXECUTE FUNCTION etat_civil.touch_updated_at();
