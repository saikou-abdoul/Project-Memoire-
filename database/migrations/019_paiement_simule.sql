-- ═══════════════════════════════════════════════════════════════════
-- LE PAIEMENT — simulé, pas intégré à un véritable opérateur
--
-- Aucune passerelle Mobile Money n'est jointe ici : il s'agit d'une étude,
-- pas d'un service en production, et brancher un vrai opérateur dépasse le
-- périmètre du Guichet Unique. Le paiement se fait donc en un seul appel,
-- toujours accepté une fois le numéro valide — ce qui compte est le
-- PARCOURS (payer avant de déposer, référence associée à la demande),
-- pas la mécanique bancaire elle-même.
--
-- Le paiement est enregistré AVANT la demande : le citoyen paie, obtient
-- une référence, puis dépose — jamais l'inverse, qui laisserait une
-- demande sans paiement valable la réclamer après coup.
-- ═══════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS paiements (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reference         VARCHAR(20) NOT NULL UNIQUE,
    citoyen_id        UUID NOT NULL REFERENCES citoyens(id) ON DELETE CASCADE,
    type_service_id   UUID NOT NULL REFERENCES types_services(id),
    montant           INTEGER NOT NULL CHECK (montant > 0),
    devise            VARCHAR(10) NOT NULL DEFAULT 'GNF',
    operateur         VARCHAR(20) NOT NULL CHECK (operateur IN ('ORANGE_MONEY', 'MTN_MONEY')),
    numero_telephone  VARCHAR(20) NOT NULL,
    statut            VARCHAR(20) NOT NULL DEFAULT 'REUSSI' CHECK (statut IN ('REUSSI', 'ECHEC')),
    cree_le           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_paiements_citoyen ON paiements(citoyen_id);

-- Une demande porte au plus un paiement, et un paiement ne sert qu'une
-- demande : l'unicité empêche un même paiement de couvrir deux dépôts.
ALTER TABLE demandes ADD COLUMN IF NOT EXISTS paiement_id UUID UNIQUE REFERENCES paiements(id);
