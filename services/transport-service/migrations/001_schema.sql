-- ═══════════════════════════════════════════════════════════════════
-- BASE DU CENTRE SIGPC — Ministère des Transports
--
-- Même règle que la mairie : il n'y a pas de table des personnes. Le
-- demandeur est désigné par son UIN ; son identité est lue au registre
-- national au moment d'instruire et de signer, jamais recopiée ici.
--
-- Un seul type de document pour l'instant (DemandePermisConduire,
-- catégorie B) : pas d'alternance de schéma comme chez la mairie, qui a
-- grandi au fil de plusieurs lots. Pas de table territoriale non plus —
-- un seul centre SIGPC en v1, « centre » reste une simple colonne texte.
-- ═══════════════════════════════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ─── Les comptes du centre SIGPC ─────────────────────────────────────
CREATE TABLE agent_transport (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nom                 VARCHAR(100) NOT NULL,
    prenom              VARCHAR(100),
    email               VARCHAR(150) NOT NULL UNIQUE,
    mot_de_passe        VARCHAR(100) NOT NULL,          -- bcrypt
    role                VARCHAR(24)  NOT NULL
                        CHECK (role IN ('AGENT_SIGPC', 'DIRECTEUR_DNTT')),
    centre              VARCHAR(100) NOT NULL DEFAULT 'Centre SIGPC - Matam (CADAC)',
    actif               BOOLEAN      NOT NULL DEFAULT TRUE,
    cree_le             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    derniere_connexion  TIMESTAMPTZ,
    signature_image     TEXT
);

-- ─── Un dossier transmis par le guichet ──────────────────────────────
-- Toujours pour soi-même : pas de uin_concerne, pas de qualite_demandeur —
-- on ne demande jamais le permis d'autrui.
CREATE TABLE dossier (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reference_guichet   VARCHAR(40)  NOT NULL UNIQUE,
    type_document       VARCHAR(40)  NOT NULL DEFAULT 'DemandePermisConduire',
    uin_demandeur       VARCHAR(20)  NOT NULL,
    declaration         JSONB        NOT NULL,
    motif               TEXT,
    statut              VARCHAR(16)  NOT NULL DEFAULT 'RECU'
                        CHECK (statut IN ('RECU', 'EN_INSTRUCTION', 'A_SIGNER', 'SIGNE', 'DELIVRE', 'REJETE')),
    -- Le résultat du contrôle à l'instruction : identité au registre, âge,
    -- certificat médical et examen théorique/pratique — déclaratifs, saisis
    -- par l'agent qui instruit (aucun système tiers simulé pour la DNTT).
    controle_209        JSONB,
    instruit_par        UUID REFERENCES agent_transport (id),
    motif_rejet         TEXT,
    recu_le             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    maj_le              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT rejet_motive CHECK (statut <> 'REJETE' OR motif_rejet IS NOT NULL)
);
CREATE INDEX idx_dossier_statut ON dossier (statut, recu_le);

-- ─── Les pièces : une référence et une empreinte, pas un fichier ─────
CREATE TABLE piece_justificative (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dossier_id  UUID NOT NULL REFERENCES dossier (id) ON DELETE CASCADE,
    nom         VARCHAR(200) NOT NULL,
    type_mime   VARCHAR(100),
    url         TEXT NOT NULL,
    empreinte   VARCHAR(71)  NOT NULL CHECK (empreinte ~ '^sha256:[0-9a-f]{64}$')
);

-- ─── Le journal : en insertion seule ──────────────────────────────────
CREATE TABLE historique_dossier (
    id          BIGSERIAL PRIMARY KEY,
    dossier_id  UUID NOT NULL REFERENCES dossier (id),
    agent_id    UUID REFERENCES agent_transport (id),
    action      VARCHAR(40) NOT NULL,
    commentaire TEXT,
    cree_le     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE FUNCTION journal_inalterable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'historique_dossier est en insertion seule';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER historique_insertion_seule
  BEFORE UPDATE OR DELETE ON historique_dossier
  FOR EACH ROW EXECUTE FUNCTION journal_inalterable();

-- ─── Les positions de révocation ──────────────────────────────────────
-- Même plage haute que la mairie (65 536-131 071) : aucune des deux
-- autorités ne publie sous la même liste, mais la plage reste disjointe
-- de celle du guichet par habitude de ce projet.
CREATE SEQUENCE seq_index_statut_transport START 65536 MAXVALUE 131071;

-- ─── Les permis délivrés ──────────────────────────────────────────────
CREATE TABLE acte_delivre (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dossier_id          UUID NOT NULL UNIQUE REFERENCES dossier (id),
    type_vc             VARCHAR(40)  NOT NULL,
    credential_id       VARCHAR(200) NOT NULL,
    vc_jsonld           JSONB        NOT NULL,
    vc_jwt              TEXT,
    index_statut        INTEGER      NOT NULL UNIQUE,
    etabli_par          UUID         NOT NULL REFERENCES agent_transport (id),
    signe_par           UUID         NOT NULL REFERENCES agent_transport (id),
    delivre_le          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    statut              VARCHAR(8)   NOT NULL DEFAULT 'VALIDE' CHECK (statut IN ('VALIDE', 'REVOQUE')),
    revoque_le          TIMESTAMPTZ,
    motif_revocation    TEXT,
    revoque_par         UUID         REFERENCES agent_transport (id),

    CONSTRAINT separation_des_taches CHECK (etabli_par <> signe_par),
    CONSTRAINT revocation_motivee CHECK (
        statut = 'VALIDE' OR (revoque_le IS NOT NULL AND motif_revocation IS NOT NULL))
);

CREATE SEQUENCE seq_numero_permis_transport START 1;

-- ─── Les événements à remettre au guichet (patron « outbox ») ────────
CREATE TABLE evenement_sortant (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dossier_id       UUID NOT NULL REFERENCES dossier (id) ON DELETE CASCADE,
    type             VARCHAR(16) NOT NULL
                     CHECK (type IN ('RECU', 'EN_INSTRUCTION', 'A_SIGNER', 'DELIVRE', 'REJETE', 'REVOQUE', 'RETABLI')),
    charge           JSONB       NOT NULL,
    tentatives       INTEGER     NOT NULL DEFAULT 0,
    prochain_essai   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    envoye_le        TIMESTAMPTZ,
    derniere_erreur  TEXT,
    abandonne_le     TIMESTAMPTZ,
    cree_le          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_evenement_a_envoyer ON evenement_sortant (prochain_essai) WHERE envoye_le IS NULL;
