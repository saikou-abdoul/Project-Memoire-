-- ═══════════════════════════════════════════════════════════════════
-- Façade e-Signet
--
-- Ce que le registre doit tenir pour se substituer au simulateur de
-- MOSIP : des codes à usage unique, des jetons d'échange, et une clé de
-- signature stable.
-- ═══════════════════════════════════════════════════════════════════

CREATE SCHEMA IF NOT EXISTS esignet;

-- Le code à usage unique, envoyé puis vérifié.
CREATE TABLE IF NOT EXISTS esignet.code_usage_unique (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id  VARCHAR(80) NOT NULL,
    individual_id   VARCHAR(40) NOT NULL,
    code            VARCHAR(10) NOT NULL,
    canaux          JSONB       NOT NULL DEFAULT '[]',
    tentatives      INTEGER     NOT NULL DEFAULT 0,
    consomme        BOOLEAN     NOT NULL DEFAULT FALSE,
    expire_le       TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_transaction
    ON esignet.code_usage_unique(transaction_id, individual_id);

-- Le jeton remis après authentification, échangé ensuite contre les
-- attributs. À usage unique et de courte durée : c'est ce qui empêche de
-- rejouer un échange.
CREATE TABLE IF NOT EXISTS esignet.jeton_kyc (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    kyc_token       VARCHAR(120) UNIQUE NOT NULL,
    psut            VARCHAR(120) NOT NULL,
    transaction_id  VARCHAR(80)  NOT NULL,
    individual_id   VARCHAR(40)  NOT NULL,
    relying_party   VARCHAR(120) NOT NULL,
    client_id       VARCHAR(120),
    consomme        BOOLEAN     NOT NULL DEFAULT FALSE,
    expire_le       TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jeton_kyc ON esignet.jeton_kyc(kyc_token);

-- La clé de signature vit en base, non dans le conteneur : elle doit
-- survivre à une recréation, sans quoi le certificat publié sur
-- /keys.json changerait à chaque redémarrage et les vérifications
-- échoueraient sans raison apparente.
CREATE TABLE IF NOT EXISTS esignet.cle_signature (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    reference       VARCHAR(60) UNIQUE NOT NULL,
    cle_privee_pem  TEXT        NOT NULL,
    certificat_pem  TEXT        NOT NULL,
    algorithme      VARCHAR(20) NOT NULL DEFAULT 'RS256',
    actif           BOOLEAN     NOT NULL DEFAULT TRUE,
    expire_le       TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
