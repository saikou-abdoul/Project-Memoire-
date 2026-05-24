-- ═══════════════════════════════════════════════════════════════
-- IDENTITÉ SOUVERAINE — Extensions SSI
-- ═══════════════════════════════════════════════════════════════

-- 1. Enrichissement du profil citoyen
ALTER TABLE citoyens
  ADD COLUMN IF NOT EXISTS nationalite        VARCHAR(50)  DEFAULT 'Guinéenne',
  ADD COLUMN IF NOT EXISTS adresse            TEXT,
  ADD COLUMN IF NOT EXISTS num_passeport      VARCHAR(30),
  ADD COLUMN IF NOT EXISTS num_electeur       VARCHAR(30),
  ADD COLUMN IF NOT EXISTS did               VARCHAR(100) UNIQUE, -- DID MOSIP
  ADD COLUMN IF NOT EXISTS photo_url          TEXT,
  ADD COLUMN IF NOT EXISTS wallet_actif       BOOLEAN      DEFAULT TRUE;

-- 2. Attributs vérifiés (Verifiable Credentials)
CREATE TABLE IF NOT EXISTS verifiable_credentials (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    citoyen_id      UUID        NOT NULL REFERENCES citoyens(id) ON DELETE CASCADE,
    type_vc         VARCHAR(50) NOT NULL, -- 'IDENTITE', 'NAISSANCE', 'RESIDENCE', etc.
    emetteur        VARCHAR(100) NOT NULL,
    attributs       JSONB       NOT NULL DEFAULT '{}',
    date_emission   TIMESTAMP   DEFAULT NOW(),
    date_expiration TIMESTAMP,
    statut          VARCHAR(20) DEFAULT 'ACTIF' CHECK (statut IN ('ACTIF','REVOQUE','EXPIRE')),
    signature       VARCHAR(200) -- hash de signature simulée
);

CREATE INDEX IF NOT EXISTS idx_vc_citoyen ON verifiable_credentials(citoyen_id);
CREATE INDEX IF NOT EXISTS idx_vc_type    ON verifiable_credentials(type_vc);

-- 3. Consentements (qui peut accéder à quelles données)
CREATE TABLE IF NOT EXISTS consentements (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    citoyen_id      UUID        NOT NULL REFERENCES citoyens(id) ON DELETE CASCADE,
    service_code    VARCHAR(50) NOT NULL,  -- code du service/demandeur
    service_nom     VARCHAR(150),
    donnees_autorisees JSONB    DEFAULT '[]', -- liste des champs autorisés
    actif           BOOLEAN     DEFAULT TRUE,
    created_at      TIMESTAMP   DEFAULT NOW(),
    updated_at      TIMESTAMP   DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_consentements_unique
  ON consentements(citoyen_id, service_code);

-- 4. Historique des accès aux données (audit SSI)
CREATE TABLE IF NOT EXISTS historique_acces (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    citoyen_id      UUID        NOT NULL REFERENCES citoyens(id) ON DELETE CASCADE,
    service_code    VARCHAR(50),
    service_nom     VARCHAR(150),
    donnees_accedees JSONB      DEFAULT '[]',
    contexte        VARCHAR(200), -- ex: "Traitement demande CNI GU-XXX"
    ip_source       VARCHAR(45),
    created_at      TIMESTAMP   DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_acces_citoyen ON historique_acces(citoyen_id);

-- 5. Générer les DID et Verifiable Credentials pour les citoyens existants
UPDATE citoyens
SET
  did = 'did:mosip:GN' || UPPER(SUBSTRING(MD5(uin::text), 1, 12)),
  nationalite = 'Guinéenne'
WHERE did IS NULL;

-- 6. Créer des VCs de base pour les citoyens existants
INSERT INTO verifiable_credentials (citoyen_id, type_vc, emetteur, attributs, date_expiration, signature)
SELECT
  id,
  'IDENTITE_NATIONALE',
  'République de Guinée — Ministère de l''Intérieur',
  jsonb_build_object(
    'uin', uin, 'nom', nom, 'prenom', prenom,
    'telephone', telephone, 'email', email,
    'verified', verified
  ),
  NOW() + INTERVAL '10 years',
  'sha256:' || MD5(uin || nom || prenom)
FROM citoyens
WHERE verified = TRUE
ON CONFLICT DO NOTHING;

-- Consentements par défaut (Guichet Unique peut accéder aux données de base)
INSERT INTO consentements (citoyen_id, service_code, service_nom, donnees_autorisees, actif)
SELECT
  id,
  'GUICHET_UNIQUE',
  'Guichet Unique Administratif — République de Guinée',
  '["nom", "prenom", "telephone", "email"]'::jsonb,
  TRUE
FROM citoyens
WHERE verified = TRUE
ON CONFLICT DO NOTHING;

-- Premier accès logué (connexion initiale via MOSIP)
INSERT INTO historique_acces (citoyen_id, service_code, service_nom, donnees_accedees, contexte)
SELECT
  id,
  'MOSIP',
  'MOSIP Identity Service — IIIT Bangalore',
  '["uin", "nom", "prenom", "telephone", "email"]'::jsonb,
  'Authentification initiale via OTP MOSIP'
FROM citoyens
WHERE verified = TRUE;
