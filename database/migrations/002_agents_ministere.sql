-- Ajout du champ ministere aux utilisateurs
ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS ministere VARCHAR(150);

-- Mise à jour des agents existants avec leur ministère
UPDATE utilisateurs SET ministere = 'Ministère de la Justice'         WHERE email = 'agent1@guichet.gov.gn';
UPDATE utilisateurs SET ministere = 'Ministère de l''Intérieur'       WHERE email = 'agent2@guichet.gov.gn';

-- Ajout d'agents pour les autres ministères
INSERT INTO utilisateurs (email, password, nom, prenom, role, ministere) VALUES
  ('agent.justice@guichet.gov.gn',    crypt('Agent@2026!', gen_salt('bf',12)), 'Condé',   'Sékou',   'AGENT', 'Ministère de la Justice'),
  ('agent.interieur@guichet.gov.gn',  crypt('Agent@2026!', gen_salt('bf',12)), 'Bah',     'Fatoumata','AGENT', 'Ministère de l''Intérieur'),
  ('agent.etranger@guichet.gov.gn',   crypt('Agent@2026!', gen_salt('bf',12)), 'Diallo',  'Oumar',   'AGENT', 'Ministère des Affaires Étrangères'),
  ('agent.transport@guichet.gov.gn',  crypt('Agent@2026!', gen_salt('bf',12)), 'Camara',  'Aissatou','AGENT', 'Ministère des Transports'),
  ('agent.mairie@guichet.gov.gn',     crypt('Agent@2026!', gen_salt('bf',12)), 'Kouyaté', 'Mamadi',  'AGENT', 'Mairie')
ON CONFLICT (email) DO NOTHING;
