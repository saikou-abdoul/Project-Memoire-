-- ============================================================
-- GUICHET UNIQUE — Schéma initial
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── CITOYENS ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS citoyens (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    uin         VARCHAR(20) UNIQUE NOT NULL,
    nom         VARCHAR(100) NOT NULL,
    prenom      VARCHAR(100) NOT NULL,
    telephone   VARCHAR(20),
    email       VARCHAR(150),
    verified    BOOLEAN     DEFAULT FALSE,
    created_at  TIMESTAMP   DEFAULT NOW(),
    updated_at  TIMESTAMP   DEFAULT NOW()
);

-- ─── UTILISATEURS (agents / admins) ───────────────────────
CREATE TABLE IF NOT EXISTS utilisateurs (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    email       VARCHAR(150) UNIQUE NOT NULL,
    password    VARCHAR(255) NOT NULL,
    nom         VARCHAR(100),
    prenom      VARCHAR(100),
    role        VARCHAR(10)  NOT NULL CHECK (role IN ('AGENT', 'ADMIN')),
    actif       BOOLEAN      DEFAULT TRUE,
    created_at  TIMESTAMP    DEFAULT NOW()
);

-- ─── TYPES DE SERVICES ────────────────────────────────────
CREATE TABLE IF NOT EXISTS types_services (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    code                VARCHAR(50) UNIQUE NOT NULL,
    libelle             VARCHAR(200) NOT NULL,
    description         TEXT,
    ministere           VARCHAR(150),
    delai_traitement    INTEGER      DEFAULT 5,
    documents_requis    JSONB        DEFAULT '[]',
    actif               BOOLEAN      DEFAULT TRUE,
    created_at          TIMESTAMP    DEFAULT NOW()
);

-- ─── DEMANDES ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS demandes (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    numero_suivi        VARCHAR(30) UNIQUE NOT NULL,
    citoyen_id          UUID        NOT NULL REFERENCES citoyens(id) ON DELETE RESTRICT,
    type_service_id     UUID        NOT NULL REFERENCES types_services(id) ON DELETE RESTRICT,
    agent_id            UUID        REFERENCES utilisateurs(id) ON DELETE SET NULL,
    statut              VARCHAR(20) NOT NULL DEFAULT 'EN_ATTENTE'
                            CHECK (statut IN ('EN_ATTENTE','EN_COURS','VALIDE','REJETE','ARCHIVE')),
    motif_rejet         TEXT,
    metadata            JSONB       DEFAULT '{}',
    date_soumission     TIMESTAMP   DEFAULT NOW(),
    date_traitement     TIMESTAMP
);

-- ─── NOTIFICATIONS ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    demande_id  UUID        REFERENCES demandes(id) ON DELETE CASCADE,
    citoyen_id  UUID        REFERENCES citoyens(id) ON DELETE CASCADE,
    canal       VARCHAR(10) NOT NULL CHECK (canal IN ('SMS', 'EMAIL')),
    message     TEXT        NOT NULL,
    statut      VARCHAR(20) DEFAULT 'EN_ATTENTE' CHECK (statut IN ('EN_ATTENTE','ENVOYE','ECHEC')),
    tentatives  INTEGER     DEFAULT 0,
    envoye_le   TIMESTAMP,
    created_at  TIMESTAMP   DEFAULT NOW()
);

-- ─── INDEX ────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_demandes_citoyen    ON demandes(citoyen_id);
CREATE INDEX IF NOT EXISTS idx_demandes_statut     ON demandes(statut);
CREATE INDEX IF NOT EXISTS idx_demandes_numero     ON demandes(numero_suivi);
CREATE INDEX IF NOT EXISTS idx_demandes_agent      ON demandes(agent_id);
CREATE INDEX IF NOT EXISTS idx_notifs_demande      ON notifications(demande_id);
CREATE INDEX IF NOT EXISTS idx_notifs_statut       ON notifications(statut);

-- ─── DONNÉES INITIALES ────────────────────────────────────
INSERT INTO types_services (code, libelle, description, ministere, delai_traitement, documents_requis)
VALUES
    ('ACTE_NAISSANCE',   'Certificat de naissance',          'Demande de certificat ou copie d''acte de naissance',           'Ministère de la Justice',           3,  '["Pièce d''identité du demandeur"]'),
    ('CNI',              'Carte Nationale d''Identité',       'Demande ou renouvellement de CNI',                              'Ministère de l''Intérieur',         15, '["Photo d''identité", "Acte de naissance", "Justificatif de domicile"]'),
    ('PASSEPORT',        'Passeport biométrique',             'Demande ou renouvellement de passeport',                        'Ministère des Affaires Étrangères', 21, '["CNI en cours de validité", "Photo d''identité", "Justificatif de domicile"]'),
    ('ATTESTATION_RES',  'Attestation de résidence',          'Certificat officiel de résidence',                              'Mairie',                            2,  '["Pièce d''identité", "Justificatif de domicile"]'),
    ('PERMIS_CONDUIRE',  'Permis de conduire',                'Demande de permis de conduire ou de duplicata',                 'Ministère des Transports',          10, '["CNI", "Certificat médical", "Photo d''identité"]')
ON CONFLICT (code) DO NOTHING;

INSERT INTO utilisateurs (email, password, nom, prenom, role)
VALUES
    ('admin@guichet.gov.gn',  crypt('Admin@2026!', gen_salt('bf', 12)), 'Administrateur', 'Système',  'ADMIN'),
    ('agent1@guichet.gov.gn', crypt('Agent@2026!', gen_salt('bf', 12)), 'Camara',         'Ibrahima', 'AGENT'),
    ('agent2@guichet.gov.gn', crypt('Agent@2026!', gen_salt('bf', 12)), 'Balde',          'Mariama',  'AGENT')
ON CONFLICT (email) DO NOTHING;
