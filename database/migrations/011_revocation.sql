-- ═══════════════════════════════════════════════════════════════════
-- Révocation des attestations
--
-- Une attestation vaut dix ans et rien ne permettait de l'invalider. Ni
-- décès, ni usurpation, ni erreur d'état civil corrigée. Pour un document
-- d'identité, ce n'est pas un détail : une attestation qu'on ne peut pas
-- retirer est une attestation qu'on ne contrôle plus.
--
-- La difficulté propre au modèle décentralisé est qu'on ne peut pas
-- « reprendre » ce que le citoyen détient : la copie est chez lui, dans son
-- téléphone, et l'émetteur n'y a aucun accès. On ne retire donc pas
-- l'attestation — on publie son état, et c'est le vérificateur qui va le
-- consulter au moment où il en a besoin.
--
-- La norme retenue est la liste d'état par champ de bits du W3C : un
-- unique document publié porte un bit par attestation émise. Sa taille ne
-- dit rien du nombre de révocations, et le vérificateur qui la télécharge
-- n'apprend pas QUELLE attestation il vérifie — il lit un bit parmi cent
-- trente mille. C'est ce qui distingue cette méthode d'un appel à l'État,
-- qui reviendrait à annuler la propriété qu'on cherche à démontrer.
-- ═══════════════════════════════════════════════════════════════════

ALTER TABLE verifiable_credentials
    ADD COLUMN IF NOT EXISTS index_statut     INTEGER,
    ADD COLUMN IF NOT EXISTS revoque_le       TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS motif_revocation TEXT,
    ADD COLUMN IF NOT EXISTS revoque_par      VARCHAR(150);

COMMENT ON COLUMN verifiable_credentials.index_statut IS
    'Position de cette attestation dans la liste d''état publiée. Attribuée '
    'à l''émission et jamais réutilisée : réattribuer une position ferait '
    'hériter un nouveau porteur de la révocation d''un ancien.';

COMMENT ON COLUMN verifiable_credentials.revoque_le IS
    'Date de révocation. La colonne fait foi : la liste publiée en est '
    'dérivée, jamais l''inverse.';

-- Une position par attestation, sans doublon possible.
CREATE UNIQUE INDEX IF NOT EXISTS idx_vc_index_statut
    ON verifiable_credentials (index_statut)
    WHERE index_statut IS NOT NULL;

-- Attribution des positions aux attestations déjà émises, par ordre
-- d'émission — elles n'en avaient pas, et sans position elles seraient
-- invérifiables.
WITH numerotees AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY date_emission, id) - 1 AS position
    FROM verifiable_credentials
   WHERE index_statut IS NULL
)
UPDATE verifiable_credentials v
   SET index_statut = n.position
  FROM numerotees n
 WHERE v.id = n.id;

-- Le compteur des positions déjà distribuées. Une séquence plutôt qu'un
-- MAX() calculé à chaque émission : deux délivrances simultanées
-- obtiendraient sinon la même position.
CREATE SEQUENCE IF NOT EXISTS seq_index_statut START 1;

SELECT setval('seq_index_statut',
              GREATEST(COALESCE((SELECT MAX(index_statut) FROM verifiable_credentials), -1) + 1, 1),
              false);
