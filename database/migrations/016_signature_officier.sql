-- ═══════════════════════════════════════════════════════════════════
-- LA SIGNATURE MANUSCRITE DE L'OFFICIER, SUR L'ACTE DÉLIVRÉ
--
-- L'image vient de la mairie avec l'événement DELIVRE, à côté de
-- l'attestation signée — jamais DANS elle : la glisser dans le JSON-LD
-- l'aurait fait entrer dans le QR Code (compressé par PixelPass), au risque
-- de produire un code trop dense pour être lu. Elle est donc stockée à
-- part, lue seulement pour l'affichage (page web, PDF téléchargé).
-- ═══════════════════════════════════════════════════════════════════
ALTER TABLE verifiable_credentials ADD COLUMN IF NOT EXISTS signature_image TEXT;
