-- ═══════════════════════════════════════════════════════════════════
-- Postes d'enrôlement
--
-- Jusqu'ici, le nom de l'agent arrivait dans un paramètre d'URL. Le
-- journal enregistrait donc ce que l'appelant voulait bien déclarer :
-- une traçabilité qui repose sur la bonne foi de celui qu'elle trace ne
-- trace rien.
--
-- Désormais un poste s'authentifie avec sa clé, reçoit un jeton, et
-- c'est le jeton qui porte son identité. Le paramètre n'est plus lu.
-- ═══════════════════════════════════════════════════════════════════

CREATE SCHEMA IF NOT EXISTS registre;

CREATE TABLE IF NOT EXISTS registre.poste (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    identifiant     VARCHAR(60) UNIQUE NOT NULL,     -- ex. « poste-labe-1 »
    libelle         VARCHAR(150) NOT NULL,
    -- La clé n'est jamais stockée en clair : seule son empreinte l'est,
    -- avec son sel. Une base dérobée ne livre pas les clés.
    cle_empreinte   TEXT        NOT NULL,
    cle_sel         TEXT        NOT NULL,
    actif           BOOLEAN     NOT NULL DEFAULT TRUE,
    derniere_session TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_poste_identifiant ON registre.poste(identifiant) WHERE actif;

-- Les sessions ouvertes, pour pouvoir en révoquer une sans changer la clé.
CREATE TABLE IF NOT EXISTS registre.session (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    poste_id    UUID        NOT NULL REFERENCES registre.poste(id) ON DELETE CASCADE,
    jti         VARCHAR(64) UNIQUE NOT NULL,
    revoquee    BOOLEAN     NOT NULL DEFAULT FALSE,
    expire_le   TIMESTAMPTZ NOT NULL,
    ip_source   VARCHAR(45),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_session_jti ON registre.session(jti);
