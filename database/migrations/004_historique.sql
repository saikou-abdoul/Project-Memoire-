-- Historique des actions sur les demandes
CREATE TABLE IF NOT EXISTS historique_demandes (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    demande_id  UUID        NOT NULL REFERENCES demandes(id) ON DELETE CASCADE,
    agent_id    UUID        REFERENCES utilisateurs(id) ON DELETE SET NULL,
    action      VARCHAR(30) NOT NULL,  -- SOUMISSION, PRISE_EN_CHARGE, VALIDE, REJETE, COMMENTAIRE
    commentaire TEXT,
    created_at  TIMESTAMP   DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_historique_demande ON historique_demandes(demande_id);

-- Insérer l'historique des demandes déjà existantes
INSERT INTO historique_demandes (demande_id, action, commentaire)
SELECT id, 'SOUMISSION', 'Demande soumise par le citoyen'
FROM demandes
ON CONFLICT DO NOTHING;
