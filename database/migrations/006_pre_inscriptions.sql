-- Pré-inscriptions des nouveaux citoyens
CREATE TABLE IF NOT EXISTS pre_inscriptions (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    nom             VARCHAR(100) NOT NULL,
    prenom          VARCHAR(100) NOT NULL,
    date_naissance  DATE        NOT NULL,
    lieu_naissance  VARCHAR(150) NOT NULL,
    sexe            VARCHAR(10)  NOT NULL,
    telephone       VARCHAR(20)  NOT NULL,
    email           VARCHAR(150),
    adresse         TEXT,
    statut          VARCHAR(20)  DEFAULT 'EN_ATTENTE'
                      CHECK (statut IN ('EN_ATTENTE','VALIDE','REJETE')),
    uin_assigne     VARCHAR(20)  UNIQUE,
    agent_id        UUID         REFERENCES utilisateurs(id) ON DELETE SET NULL,
    motif_rejet     TEXT,
    created_at      TIMESTAMP    DEFAULT NOW(),
    traite_le       TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_preinscriptions_statut ON pre_inscriptions(statut);
CREATE INDEX IF NOT EXISTS idx_preinscriptions_tel    ON pre_inscriptions(telephone);
