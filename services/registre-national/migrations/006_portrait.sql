-- ═══════════════════════════════════════════════════════════════════
-- Portrait d'état civil
--
-- La capture biométrique et le portrait d'un document d'identité ne sont
-- pas la même chose, et les confondre serait une erreur dans les deux
-- sens.
--
-- La capture sert à calculer un gabarit et à dédupliquer. Elle est
-- pleine résolution, elle n'a d'utilité que le temps de l'extraction, et
-- elle est effacée dans la même opération — c'est la minimisation, et
-- elle ne change pas.
--
-- Le portrait, lui, est un attribut d'état civil. Il figure sur toute
-- carte d'identité du monde, et une attestation d'identité sans visage
-- n'aide personne à vérifier qu'elle appartient bien à qui la présente.
-- Il est dérivé de la capture : recadré sur le visage, réduit, compressé.
--
-- Cette réduction n'est pas cosmétique. Un portrait de 320 pixels de côté
-- suffit à un contrôle humain et se prête mal à une reconnaissance
-- automatique de précision. Conserver la capture d'origine donnerait les
-- deux usages ; n'en conserver qu'une version réduite en donne un seul.
-- ═══════════════════════════════════════════════════════════════════

ALTER TABLE etat_civil.individu
    ADD COLUMN IF NOT EXISTS portrait BYTEA,
    ADD COLUMN IF NOT EXISTS portrait_maj_le TIMESTAMPTZ;

COMMENT ON COLUMN etat_civil.individu.portrait IS
    'Portrait JPEG recadré et réduit, dérivé de la capture puis conservé comme '
    'attribut d''état civil. À ne pas confondre avec biometrie.capture.'
    'image_transitoire, qui est effacée dès l''extraction du gabarit.';

COMMENT ON COLUMN etat_civil.individu.portrait_maj_le IS
    'Date de la dernière pose du portrait. Un visage change ; savoir de quand '
    'date celui qui figure sur l''attestation fait partie de sa valeur.';
