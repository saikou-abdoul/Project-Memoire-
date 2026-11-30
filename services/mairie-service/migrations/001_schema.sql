-- ═══════════════════════════════════════════════════════════════════
-- BASE DE LA MAIRIE DE CONAKRY — service de l'état civil
--
-- Transcription du diagramme de classes de l'étude (page 3). Une règle
-- gouverne tout le schéma, et elle se lit à ce qui MANQUE :
--
--     il n'y a pas de table des personnes.
--
-- La mairie détient des dossiers et des actes. Le demandeur et la personne
-- concernée sont désignés par leur UIN ; leur nom, leur naissance et leur
-- filiation sont lus au registre national à l'instruction, et ne sont
-- ensuite conservés QUE dans l'acte signé. Recopier l'identité ici créerait
-- une troisième copie de la même personne — la fragmentation que la
-- plateforme a précisément pour objet de supprimer.
-- ═══════════════════════════════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ─── Les comptes de la mairie ───────────────────────────────────────
-- Ce ne sont pas des comptes du guichet : chaque autorité authentifie ses
-- propres agents. Trois rôles, et aucun n'hérite d'un autre — l'officier
-- n'est pas un agent augmenté (séparation des tâches, BNM3).
CREATE TABLE agent_mairie (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nom                 VARCHAR(100) NOT NULL,
    prenom              VARCHAR(100),
    email               VARCHAR(150) NOT NULL UNIQUE,
    mot_de_passe        VARCHAR(100) NOT NULL,          -- bcrypt
    role                VARCHAR(24)  NOT NULL
                        CHECK (role IN ('AGENT_ETAT_CIVIL', 'OFFICIER_ETAT_CIVIL', 'ADMIN_MAIRIE')),
    commune             VARCHAR(100) NOT NULL DEFAULT 'Conakry',
    actif               BOOLEAN      NOT NULL DEFAULT TRUE,
    cree_le             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    derniere_connexion  TIMESTAMPTZ
);

-- ─── Un dossier transmis par le guichet ─────────────────────────────
CREATE TABLE dossier (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- L'idempotence du dépôt repose sur cette unicité : un guichet qui
    -- relance après une coupure retrouve son dossier au lieu d'en créer un
    -- second, et ne peut donc pas obtenir deux actes pour une demande.
    reference_guichet   VARCHAR(40)  NOT NULL UNIQUE,
    type_document       VARCHAR(40)  NOT NULL DEFAULT 'ActeNaissance',
    uin_demandeur       VARCHAR(20)  NOT NULL,
    uin_concerne        VARCHAR(20)  NOT NULL,
    -- Code civil de 2019, art. 209 : la liste fermée de ceux qui peuvent
    -- obtenir copie de l'acte de naissance d'autrui.
    qualite_demandeur   VARCHAR(12)  NOT NULL
                        CHECK (qualite_demandeur IN ('INTERESSE', 'ASCENDANT', 'DESCENDANT', 'CONJOINT', 'TUTEUR')),
    motif               TEXT,
    nb_copies           SMALLINT     NOT NULL DEFAULT 1 CHECK (nb_copies BETWEEN 1 AND 10),
    statut              VARCHAR(16)  NOT NULL DEFAULT 'RECU'
                        CHECK (statut IN ('RECU', 'EN_INSTRUCTION', 'A_SIGNER', 'SIGNE', 'DELIVRE', 'REJETE')),
    -- Le résultat du contrôle de l'art. 209 : confirmé, à vérifier ou non
    -- fondé, avec ce qui a été comparé. Il QUALIFIE ; l'agent décide.
    controle_209        JSONB,
    -- Qui a instruit : c'est ce qui permet de refuser qu'il signe ensuite.
    instruit_par        UUID REFERENCES agent_mairie (id),
    motif_rejet         TEXT,
    recu_le             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    maj_le              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    -- Un rejet sans motif ne peut pas être communiqué au citoyen.
    CONSTRAINT rejet_motive CHECK (statut <> 'REJETE' OR motif_rejet IS NOT NULL)
);
CREATE INDEX idx_dossier_statut ON dossier (statut, recu_le);

-- ─── Les pièces : une référence et une empreinte, pas un fichier ─────
-- Les pièces restent au guichet, où le citoyen les a déposées. Si l'une
-- changeait après l'envoi, son empreinte ne correspondrait plus.
CREATE TABLE piece_justificative (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dossier_id  UUID NOT NULL REFERENCES dossier (id) ON DELETE CASCADE,
    nom         VARCHAR(200) NOT NULL,
    type_mime   VARCHAR(100),
    url         TEXT NOT NULL,
    empreinte   VARCHAR(71)  NOT NULL CHECK (empreinte ~ '^sha256:[0-9a-f]{64}$')
);

-- ─── Le journal : en insertion seule ────────────────────────────────
CREATE TABLE historique_dossier (
    id          BIGSERIAL PRIMARY KEY,
    -- Sans cascade, et c'est voulu : un dossier qui a un journal ne se
    -- supprime pas. Avec une cascade, la suppression aurait été refusée
    -- quand même — par le déclencheur ci-dessous, tentant d'effacer le
    -- journal — mais pour une raison que personne n'aurait comprise.
    dossier_id  UUID NOT NULL REFERENCES dossier (id),
    agent_id    UUID REFERENCES agent_mairie (id),     -- NULL : action du système
    action      VARCHAR(40) NOT NULL,
    commentaire TEXT,
    cree_le     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Un journal qu'on peut réécrire n'est pas un journal. La base elle-même
-- refuse la modification et la suppression — y compris à un administrateur
-- qui passerait par SQL plutôt que par l'application.
CREATE FUNCTION journal_inalterable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'historique_dossier est en insertion seule';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER historique_insertion_seule
  BEFORE UPDATE OR DELETE ON historique_dossier
  FOR EACH ROW EXECUTE FUNCTION journal_inalterable();

-- ─── Les positions de révocation ────────────────────────────────────
-- La mairie publie SA liste. Ses positions commencent à 65 536 — la moitié
-- haute des 131 072 bits — pour qu'aucune ne se confonde, à la lecture d'un
-- journal, avec une position de la liste de l'État.
CREATE SEQUENCE seq_index_statut_mairie START 65536 MAXVALUE 131071;

-- ─── Les actes délivrés ─────────────────────────────────────────────
CREATE TABLE acte_delivre (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dossier_id          UUID NOT NULL UNIQUE REFERENCES dossier (id),
    type_vc             VARCHAR(40)  NOT NULL,
    credential_id       VARCHAR(200) NOT NULL,
    vc_jsonld           JSONB        NOT NULL,
    vc_jwt              TEXT,
    index_statut        INTEGER      NOT NULL UNIQUE,
    etabli_par          UUID         NOT NULL REFERENCES agent_mairie (id),
    signe_par           UUID         NOT NULL REFERENCES agent_mairie (id),
    delivre_le          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    statut              VARCHAR(8)   NOT NULL DEFAULT 'VALIDE' CHECK (statut IN ('VALIDE', 'REVOQUE')),
    revoque_le          TIMESTAMPTZ,
    motif_revocation    TEXT,

    -- La séparation des tâches, tenue par la base et non seulement par
    -- l'application : celui qui a instruit ne signe pas.
    CONSTRAINT separation_des_taches CHECK (etabli_par <> signe_par),
    CONSTRAINT revocation_motivee CHECK (
        statut = 'VALIDE' OR (revoque_le IS NOT NULL AND motif_revocation IS NOT NULL))
);

-- ─── Les événements à remettre au guichet (patron « outbox ») ───────
-- Signer un acte et prévenir le guichet touchent deux systèmes. L'événement
-- est écrit ICI, dans la même transaction que l'acte, puis envoyé et
-- renvoyé jusqu'à accusé de réception : ni perdu, ni signé deux fois.
CREATE TABLE evenement_sortant (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dossier_id       UUID NOT NULL REFERENCES dossier (id) ON DELETE CASCADE,
    type             VARCHAR(16) NOT NULL
                     CHECK (type IN ('RECU', 'EN_INSTRUCTION', 'A_SIGNER', 'DELIVRE', 'REJETE', 'REVOQUE')),
    charge           JSONB       NOT NULL,
    tentatives       INTEGER     NOT NULL DEFAULT 0,
    prochain_essai   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    envoye_le        TIMESTAMPTZ,
    derniere_erreur  TEXT,
    cree_le          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_evenement_a_envoyer ON evenement_sortant (prochain_essai) WHERE envoye_le IS NULL;
