-- ═══════════════════════════════════════════════════════════════════
-- Comptes de démonstration de la mairie — à ne pas déployer tels quels.
-- Les mots de passe sont consignés dans services/mairie-service/README.md.
--
-- Deux officiers et non un : c'est ce qui rend la séparation des tâches
-- démontrable. Un officier peut instruire un dossier, mais il ne peut pas
-- signer celui qu'il a instruit — il faut alors le second.
-- ═══════════════════════════════════════════════════════════════════

INSERT INTO agent_mairie (nom, prenom, email, mot_de_passe, role) VALUES
  ('Administration', 'Mairie',  'admin.mairie@conakry.gov.gn',
     crypt('Mairie@2026!',    gen_salt('bf', 12)), 'ADMIN_MAIRIE'),
  ('Kouyaté',        'Mamadi',  'etatcivil@conakry.gov.gn',
     crypt('EtatCivil@2026!', gen_salt('bf', 12)), 'AGENT_ETAT_CIVIL'),
  ('Soumah',         'Aboubacar', 'maire@conakry.gov.gn',
     crypt('Officier@2026!',  gen_salt('bf', 12)), 'OFFICIER_ETAT_CIVIL'),
  ('Camara',         'Fatoumata', 'maire.adjointe@conakry.gov.gn',
     crypt('Officier@2026!',  gen_salt('bf', 12)), 'OFFICIER_ETAT_CIVIL');
