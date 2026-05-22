-- Document final délivré par l'agent après validation
ALTER TABLE demandes
  ADD COLUMN IF NOT EXISTS document_final    JSONB    DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS mode_retrait      VARCHAR(20) DEFAULT 'GUICHET'
    CHECK (mode_retrait IN ('NUMERIQUE', 'GUICHET'));

-- Les services dont les documents peuvent être délivrés numériquement
UPDATE types_services SET mode_retrait = 'NUMERIQUE'
WHERE code IN ('ACTE_NAISSANCE', 'ATTESTATION_RES');

UPDATE types_services SET mode_retrait = 'GUICHET'
WHERE code IN ('CNI', 'PASSEPORT', 'PERMIS_CONDUIRE');

ALTER TABLE types_services
  ADD COLUMN IF NOT EXISTS mode_retrait VARCHAR(20) DEFAULT 'GUICHET'
    CHECK (mode_retrait IN ('NUMERIQUE', 'GUICHET'));

UPDATE types_services SET mode_retrait = 'NUMERIQUE'
WHERE code IN ('ACTE_NAISSANCE', 'ATTESTATION_RES');
