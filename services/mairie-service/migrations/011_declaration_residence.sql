-- ═══════════════════════════════════════════════════════════════════
-- LA DÉCLARATION DE RÉSIDENCE
--
-- Contrairement aux actes d'état civil (naissance, décès, mariage), une
-- attestation de résidence ne touche à aucune identité du registre — elle
-- ATTESTE un fait déclaratif (où vit le citoyen), sur la foi de ce qu'il
-- déclare et des pièces qu'il joint (justificatif de domicile). Aucun
-- nouveau droit de poste n'est donc nécessaire : lire l'identité et la
-- filiation (déjà permis par CONSULTATION) suffit.
--
-- Toujours pour soi-même — comme une déclaration de naissance, jamais pour
-- un tiers : ni uin_concerne, ni qualite_demandeur (l'art. 209 ne
-- s'applique pas, personne ne demande l'attestation d'autrui).
-- ═══════════════════════════════════════════════════════════════════
ALTER TABLE dossier DROP CONSTRAINT IF EXISTS dossier_coherence_type;
ALTER TABLE dossier ADD CONSTRAINT dossier_coherence_type CHECK (
  (type_document = 'ActeNaissance'        AND uin_concerne IS NOT NULL AND qualite_demandeur IS NOT NULL AND declaration IS NULL)
  OR
  (type_document = 'DeclarationNaissance' AND uin_concerne IS NULL     AND qualite_demandeur IS NULL     AND declaration IS NOT NULL)
  OR
  (type_document = 'DeclarationDeces'     AND uin_concerne IS NOT NULL AND qualite_demandeur IS NOT NULL AND declaration IS NOT NULL)
  OR
  (type_document = 'DeclarationMariage'   AND uin_concerne IS NOT NULL AND qualite_demandeur IS NOT NULL AND declaration IS NOT NULL)
  OR
  (type_document = 'DeclarationResidence' AND uin_concerne IS NULL     AND qualite_demandeur IS NULL     AND declaration IS NOT NULL)
);

-- Une numérotation à part, comme pour chacun des autres actes.
CREATE SEQUENCE IF NOT EXISTS seq_numero_residence_mairie START 1;
