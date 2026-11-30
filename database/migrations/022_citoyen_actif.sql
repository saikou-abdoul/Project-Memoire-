-- ═══════════════════════════════════════════════════════════════════
-- Désactivation d'un compte citoyen, par l'administrateur du portail
--
-- jusqu'ici, rien ne distinguait un compte à bloquer : seul le wallet
-- SSI avait un drapeau actif/inactif (wallet_actif), sans rapport avec
-- l'accès au portail lui-même. Ce champ fait pour l'agent (utilisateurs.
-- actif, voir loginAgent) n'avait pas d'équivalent côté citoyen.
--
-- Ce n'est pas l'identité qui est désactivée — elle reste celle que
-- délivre le registre national, hors de portée du portail — seulement
-- l'accès à CETTE application : un citoyen désactivé reste un citoyen,
-- il ne peut simplement plus se connecter au guichet.
-- ═══════════════════════════════════════════════════════════════════

ALTER TABLE citoyens
    ADD COLUMN IF NOT EXISTS actif BOOLEAN NOT NULL DEFAULT TRUE;

COMMENT ON COLUMN citoyens.actif IS
    'Accès au portail (pas l''identité elle-même). Désactivé par un '
    'administrateur du guichet ; un compte désactivé ne peut plus ouvrir '
    'de session, par aucune des voies de connexion.';
