-- Comptes de démonstration du centre SIGPC. Mots de passe documentés dans
-- README.md.
INSERT INTO agent_transport (nom, prenom, email, mot_de_passe, role) VALUES
  ('Diallo', 'Mamadou',   'agent@transport-conakry.gov.gn',
     crypt('Sigpc@2026!',      gen_salt('bf', 12)), 'AGENT_SIGPC'),
  ('Keita',  'Mamoudou',  'directeur@transport-conakry.gov.gn',
     crypt('Directeur@2026!', gen_salt('bf', 12)), 'DIRECTEUR_DNTT');
