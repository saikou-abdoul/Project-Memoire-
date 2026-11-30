-- ═══════════════════════════════════════════════════════════════════
-- L'ADMINISTRATEUR DU CENTRE SIGPC
--
-- Comme ADMIN_MAIRIE : il ouvre et ferme les comptes du centre, il
-- n'instruit ni ne signe. Séparer ce rôle de celui du directeur évite
-- qu'un même compte crée un agent puis signe ce que cet agent a instruit.
-- ═══════════════════════════════════════════════════════════════════

ALTER TABLE agent_transport DROP CONSTRAINT agent_transport_role_check;
ALTER TABLE agent_transport ADD CONSTRAINT agent_transport_role_check
  CHECK (role IN ('AGENT_SIGPC', 'DIRECTEUR_DNTT', 'ADMIN_TRANSPORT'));

-- Compte de démonstration — à ne pas déployer tel quel.
INSERT INTO agent_transport (nom, prenom, email, mot_de_passe, role) VALUES
  ('Administration', 'Centre SIGPC', 'admin@transport-conakry.gov.gn',
     crypt('Transport@2026!', gen_salt('bf', 12)), 'ADMIN_TRANSPORT')
ON CONFLICT (email) DO NOTHING;
