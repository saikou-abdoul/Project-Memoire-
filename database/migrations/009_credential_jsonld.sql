-- ══════════════════════════════════════════════════════════════
-- 009 — Credential JSON-LD interopérable
--
-- Le format JWT (migration 008) reste la forme historique, vérifiable par
-- la plateforme elle-même. Les vérificateurs de l'écosystème MOSIP — Inji
-- Verify notamment — n'acceptent en revanche que le format JSON-LD, avec
-- un émetteur désigné par un did:web.
--
-- Les deux formes sont donc conservées côte à côte : elles portent la même
-- signature de la même clé, seule leur représentation diffère. Le citoyen
-- exporte la forme JSON-LD depuis son portefeuille pour la présenter à un
-- tiers ; la plateforme continue d'utiliser la forme JWT en interne.
-- ══════════════════════════════════════════════════════════════

ALTER TABLE verifiable_credentials
  ADD COLUMN IF NOT EXISTS vc_jsonld JSONB;

COMMENT ON COLUMN verifiable_credentials.vc_jsonld
  IS 'Verifiable Credential W3C au format JSON-LD (preuve Ed25519Signature2018, '
     'émetteur did:web) — vérifiable par un tiers, dont Inji Verify (MOSIP)';
