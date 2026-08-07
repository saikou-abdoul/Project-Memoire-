-- ══════════════════════════════════════════════════════════════
-- 008 — Identité souveraine réelle (Veramo)
-- Stockage du Verifiable Credential W3C signé (format JWT) et du DID
-- de l'émetteur, afin de permettre une vérification cryptographique
-- par un tiers.
-- ══════════════════════════════════════════════════════════════

-- Le JWT signé est long (plusieurs centaines de caractères) : colonne TEXT.
ALTER TABLE verifiable_credentials
  ADD COLUMN IF NOT EXISTS vc_jwt      TEXT,
  ADD COLUMN IF NOT EXISTS emetteur_did VARCHAR(200);

-- Le DID du citoyen peut être plus long avec les vrais DID (did:key…).
ALTER TABLE citoyens
  ALTER COLUMN did TYPE VARCHAR(200);

COMMENT ON COLUMN verifiable_credentials.vc_jwt
  IS 'Verifiable Credential W3C signé (JWT, EdDSA) — vérifiable par un tiers';
COMMENT ON COLUMN verifiable_credentials.emetteur_did
  IS 'DID de l''autorité émettrice (État / registre national)';
