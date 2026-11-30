-- ═══════════════════════════════════════════════════════════════════
-- Rattachement d'une session e-Signet au bon citoyen
--
-- e-Signet ne renvoie pas l'identifiant national : il renvoie un
-- pseudonyme (« sub », le PSUT), propre au couple citoyen / partenaire.
-- C'est voulu — la plateforme n'a pas à apprendre l'UIN par ce chemin.
--
-- Faute de mieux, le rattachement se faisait par courriel :
--
--     SELECT uin FROM citoyens WHERE email = $1 OR telephone = $2 LIMIT 1
--
-- Un LIMIT sans ORDER BY ne choisit pas : il prend ce qui vient. Là où
-- plusieurs lignes partageaient un courriel — cinq, sur ce déploiement —
-- la session s'attachait à l'une d'elles au hasard, et le citoyen voyait
-- un UIN qui n'était pas le sien. Un courriel n'est pas un identifiant :
-- une famille en partage un, et une même personne peut en avoir plusieurs
-- lignes après des essais successifs.
--
-- Le pseudonyme, lui, est stable et propre à une personne. On le retient
-- à la première connexion et on s'y rattache ensuite exactement.
-- ═══════════════════════════════════════════════════════════════════

ALTER TABLE citoyens
    ADD COLUMN IF NOT EXISTS esignet_sub VARCHAR(255);

COMMENT ON COLUMN citoyens.esignet_sub IS
    'Pseudonyme e-Signet (PSUT) du citoyen pour ce partenaire. Stable, mais '
    'ne révèle pas l''UIN : c''est la propriété de vie privée du fédéré.';

-- Un pseudonyme ne désigne qu'une personne. L'index partiel laisse
-- coexister les lignes qui n'en ont pas encore.
CREATE UNIQUE INDEX IF NOT EXISTS idx_citoyens_esignet_sub
    ON citoyens (esignet_sub)
    WHERE esignet_sub IS NOT NULL;
