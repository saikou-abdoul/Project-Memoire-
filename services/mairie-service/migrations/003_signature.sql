-- ═══════════════════════════════════════════════════════════════════
-- LOT 4 — LA SIGNATURE ET LA RÉVOCATION PAR LA MAIRIE
-- ═══════════════════════════════════════════════════════════════════

-- ─── La fonction de l'officier, telle qu'elle s'imprime ─────────────
-- Code civil, art. 181 : les maires et leurs adjoints sont officiers de
-- l'état civil. L'acte dit lequel a signé : « Maire, officier de l'état
-- civil » ne se lit pas comme « Maire adjointe, officier de l'état civil ».
ALTER TABLE agent_mairie ADD COLUMN IF NOT EXISTS fonction VARCHAR(100);
UPDATE agent_mairie SET fonction = 'Maire'          WHERE email = 'maire@conakry.gov.gn'          AND fonction IS NULL;
UPDATE agent_mairie SET fonction = 'Maire adjointe' WHERE email = 'maire.adjointe@conakry.gov.gn' AND fonction IS NULL;

-- ─── Qui a révoqué ──────────────────────────────────────────────────
ALTER TABLE acte_delivre ADD COLUMN IF NOT EXISTS revoque_par UUID REFERENCES agent_mairie (id);

-- ─── Un acte révoqué peut être rétabli : le guichet doit l'apprendre ─
ALTER TABLE evenement_sortant DROP CONSTRAINT IF EXISTS evenement_sortant_type_check;
ALTER TABLE evenement_sortant ADD CONSTRAINT evenement_sortant_type_check
  CHECK (type IN ('RECU', 'EN_INSTRUCTION', 'A_SIGNER', 'DELIVRE', 'REJETE', 'REVOQUE', 'RETABLI'));

-- ─── Les actes signés AVANT le déplacement de la clé ─────────────────
-- Jusqu'au lot 4, le guichet signait les actes sous le DID de la mairie.
-- Ces actes circulent ; ils désignent la liste de révocation de la mairie ;
-- et c'est désormais la mairie seule qui la signe. Si elle les ignorait,
-- un acte déjà révoqué redeviendrait valide le jour du déplacement.
--
-- On en reprend donc ce qu'il faut pour les révoquer — une position, un
-- identifiant, un état — et RIEN de leur contenu : ni nom, ni UIN. La
-- position suffit à la liste ; le contenu est dans le portefeuille du
-- citoyen, et au guichet.
CREATE TABLE IF NOT EXISTS acte_repris (
    index_statut      INTEGER PRIMARY KEY CHECK (index_statut >= 0 AND index_statut < 65536),
    credential_id     VARCHAR(200) NOT NULL UNIQUE,     -- identifiant au guichet
    type_vc           VARCHAR(40)  NOT NULL,
    delivre_le        TIMESTAMPTZ  NOT NULL,
    statut            VARCHAR(8)   NOT NULL DEFAULT 'VALIDE' CHECK (statut IN ('VALIDE', 'REVOQUE')),
    revoque_le        TIMESTAMPTZ,
    motif_revocation  TEXT,
    -- NULL si la révocation a été prononcée au guichet, avant la reprise.
    revoque_par       UUID REFERENCES agent_mairie (id),
    repris_le         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT reprise_revocation_motivee CHECK (
        statut = 'VALIDE' OR (revoque_le IS NOT NULL AND motif_revocation IS NOT NULL))
);
