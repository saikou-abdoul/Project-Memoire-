-- ═══════════════════════════════════════════════════════════════════
-- Les événements reçus d'une autorité partenaire (la mairie)
--
-- La mairie renvoie un événement tant qu'elle n'a pas reçu d'accusé. Elle
-- peut donc l'envoyer deux fois — l'accusé perdu en route, par exemple. Ce
-- registre permet au guichet de reconnaître un événement déjà traité à son
-- identifiant, d'en accuser réception de nouveau, et de ne PAS en rejouer
-- l'effet : un acte remis deux fois ne doit pas devenir deux actes.
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS evenement_partenaire_recu (
    id_evenement  UUID PRIMARY KEY,
    partenaire    VARCHAR(20) NOT NULL,
    reference     VARCHAR(40) NOT NULL,
    type          VARCHAR(20) NOT NULL,
    emis_le       TIMESTAMPTZ,
    recu_le       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_evt_partenaire_reference
    ON evenement_partenaire_recu (reference, recu_le);
