-- ═══════════════════════════════════════════════════════════════════
-- Masquage temporaire de la CNI et du passeport biométrique du catalogue
--
-- Ces deux démarches restent en base (types_services) mais ne doivent
-- plus apparaître dans le catalogue citoyen/agent : getCatalogue() ne
-- renvoie que les lignes actif = true, donc les désactiver suffit à
-- les masquer sans perdre l'historique des demandes déjà soumises.
-- ═══════════════════════════════════════════════════════════════════

UPDATE types_services
SET actif = false
WHERE code IN ('CNI', 'PASSEPORT');
