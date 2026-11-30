-- ═══════════════════════════════════════════════════════════════════
-- LOT 5 — LES ÉVÉNEMENTS ABANDONNÉS (« lettres mortes »)
--
-- Un événement que le guichet refuse DÉFINITIVEMENT — acte jugé invalide,
-- événement malformé — ne passera pas davantage au centième essai. Le
-- renvoyer sans fin encombre la file et masque le problème. Il est donc
-- abandonné, avec sa dernière erreur, et attend qu'un humain le regarde.
--
-- Il continue de bloquer les événements suivants du même dossier : un acte
-- refusé ne doit pas être suivi d'une révocation que le guichet ne saurait
-- à quoi rattacher.
-- ═══════════════════════════════════════════════════════════════════
ALTER TABLE evenement_sortant ADD COLUMN IF NOT EXISTS abandonne_le TIMESTAMPTZ;
DROP INDEX IF EXISTS idx_evenement_a_envoyer;
CREATE INDEX idx_evenement_a_envoyer ON evenement_sortant (prochain_essai)
  WHERE envoye_le IS NULL AND abandonne_le IS NULL;
