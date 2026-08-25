-- ═══════════════════════════════════════════════════════════════════
-- Image transitoire
--
-- L'image est conservée entre la capture (étape 2) et l'extraction du
-- gabarit (étape 3), puis effacée. Elle n'a pas vocation à rester : un
-- gabarit ne permet pas de reconstituer un visage exploitable, une
-- photographie si.
--
-- La colonne porte « transitoire » dans son nom pour que personne ne
-- s'y installe.
-- ═══════════════════════════════════════════════════════════════════

ALTER TABLE biometrie.capture
    ADD COLUMN IF NOT EXISTS image_transitoire BYTEA,
    ADD COLUMN IF NOT EXISTS image_effacee_le  TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS largeur           INTEGER,
    ADD COLUMN IF NOT EXISTS hauteur           INTEGER,
    ADD COLUMN IF NOT EXISTS visages_detectes  INTEGER,
    ADD COLUMN IF NOT EXISTS detecteur         VARCHAR(30),
    -- Le détail des mesures de qualité, pour pouvoir expliquer un refus
    -- au citoyen plutôt que de lui opposer un score global.
    ADD COLUMN IF NOT EXISTS mesures           JSONB NOT NULL DEFAULT '{}';

COMMENT ON COLUMN biometrie.capture.image_transitoire IS
    'Effacée après extraction du gabarit. Ne jamais conserver durablement.';
