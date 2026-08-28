-- ═══════════════════════════════════════════════════════════════════
-- Purge des images non extraites
--
-- Une capture acceptée conserve son image jusqu'à l'extraction du
-- gabarit. Rien n'imposait qu'elle soit extraite : un dossier abandonné
-- en cours de route gardait sa photographie indéfiniment.
--
-- On note désormais POURQUOI une image a disparu. Savoir qu'une donnée a
-- été effacée ne suffit pas ; il faut pouvoir dire si c'est parce qu'elle
-- avait servi, ou parce qu'elle avait trop attendu.
-- ═══════════════════════════════════════════════════════════════════

ALTER TABLE biometrie.capture
    ADD COLUMN IF NOT EXISTS image_effacee_motif VARCHAR(20)
        CHECK (image_effacee_motif IN ('EXTRACTION', 'PURGE', 'REFUS'));

COMMENT ON COLUMN biometrie.capture.image_effacee_motif IS
    'EXTRACTION : le gabarit en a été tiré. PURGE : dossier resté sans suite. '
    'REFUS : la capture n''a jamais été acceptée.';

-- Les captures déjà effacées à l'extraction sont marquées comme telles,
-- pour que la colonne ne commence pas sa vie à moitié vide.
UPDATE biometrie.capture
   SET image_effacee_motif = 'EXTRACTION'
 WHERE image_effacee_le IS NOT NULL AND image_effacee_motif IS NULL;

-- Sert à la purge : trouver vite les images en attente et leur âge.
CREATE INDEX IF NOT EXISTS idx_capture_image_en_attente
    ON biometrie.capture (created_at)
    WHERE image_transitoire IS NOT NULL;
