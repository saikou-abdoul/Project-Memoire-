-- ═══════════════════════════════════════════════════════════════════
-- LOT 8 — SIGNER UNE DÉCLARATION : NUMÉROTER L'ACTE, ÉCRIRE UNE SEULE FOIS
--
-- Signer une copie relit un acte déjà numéroté par quelqu'un d'autre.
-- Signer une déclaration, c'est l'officier qui numérote l'acte pour la
-- première fois — la mairie devient elle-même la source du numéro,
-- comme le veut le Code civil (art. 181 : le maire dresse l'acte).
-- ═══════════════════════════════════════════════════════════════════
CREATE SEQUENCE IF NOT EXISTS seq_numero_acte_mairie START 1;

-- L'individu ouvert au registre pour cette déclaration, mémorisé dès sa
-- création — avant même que l'acte soit signé. Une signature qui échoue
-- après coup (registre écrit, mairie pas encore à jour) se relance sans
-- ouvrir un second dossier au registre pour le même enfant.
ALTER TABLE dossier ADD COLUMN IF NOT EXISTS individu_declare_id VARCHAR(40);
