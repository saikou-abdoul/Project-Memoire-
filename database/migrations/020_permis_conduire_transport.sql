-- Le permis de conduire biométrique bascule du circuit « guichet classique »
-- (retrait physique, jamais transmis nulle part) vers le circuit partenaire
-- du ministère des Transports (centre SIGPC) — même principe que la mairie
-- pour les actes d'état civil. v1 : catégorie B uniquement, tarif unique.
UPDATE types_services SET mode_retrait = 'NUMERIQUE', cout = '970 000 GNF',
  documents_requis = '["Certificat médical"]'
WHERE code = 'PERMIS_CONDUIRE';
