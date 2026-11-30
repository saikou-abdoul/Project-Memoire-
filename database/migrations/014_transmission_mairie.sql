-- ═══════════════════════════════════════════════════════════════════
-- LOT 5 — LE GUICHET TRANSMET, LA MAIRIE DÉLIVRE
-- ═══════════════════════════════════════════════════════════════════

-- ─── Un statut de plus : « transmise à la mairie » ──────────────────
-- Entre le dépôt et la délivrance, une demande d'acte de naissance n'est
-- plus entre les mains du guichet. Le dire au citoyen, c'est lui dire à
-- qui s'adresser : ce n'est plus un agent du guichet qui instruit.
ALTER TABLE demandes DROP CONSTRAINT IF EXISTS demandes_statut_check;
ALTER TABLE demandes ADD CONSTRAINT demandes_statut_check
  CHECK (statut IN ('EN_ATTENTE', 'TRANSMISE', 'EN_COURS', 'VALIDE', 'REJETE', 'ARCHIVE'));

-- ─── Les positions de révocation du guichet s'arrêtent à 65 535 ─────
-- Au-delà commencent celles de la mairie (65 536 à 131 071). Les actes
-- qu'elle délivre sont enregistrés ici avec SA position, et l'index unique
-- sur index_statut doit pouvoir les accueillir : la séquence du guichet ne
-- doit jamais les rejoindre.
ALTER SEQUENCE seq_index_statut MAXVALUE 65535;
