-- ═══════════════════════════════════════════════════════════════════
-- LE REGISTRE DES AUTORITÉS PARTENAIRES
--
-- Jusqu'ici, la mairie et le centre SIGPC étaient écrits dans le code :
-- leur adresse, leurs clés, les démarches qu'ils instruisent. Le registre
-- en fait des données, que l'administrateur du guichet tient à jour.
--
-- Ce que le registre ne fait pas : la mise en forme du dossier propre à
-- chaque démarche (une déclaration de naissance ne s'envoie pas comme un
-- permis) reste dans le code. Un partenaire ajouté ici reçoit le dossier
-- au format générique, et doit parler le protocole commun : requêtes
-- signées HMAC dans les deux sens, événements RECU … DELIVRE, documents
-- signés sous son propre DID.
--
-- Deux sortes de partenaires :
--   intégré   mairie et transport : leur format de dossier est dans le
--             code, et leurs clés dans la configuration du serveur ;
--   raccordé  ajouté par l'administrateur : clés générées par le guichet,
--             gardées chiffrées ici, format de dossier générique.
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE partenaires (
    id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Le nom court : en-tête X-Partenaire (en minuscules), adresse de ses
    -- événements, préfixe de l'historique. Ne change plus une fois créé.
    code                   VARCHAR(20)  NOT NULL UNIQUE CHECK (code ~ '^[A-Z][A-Z0-9_]{1,19}$'),
    libelle                VARCHAR(150) NOT NULL,
    role                   TEXT,
    api_url                TEXT         NOT NULL,
    -- Le DID sous lequel il signe ses documents. Pour un partenaire intégré,
    -- `did_chemin` suffit : did:web:<DID_WEB_DOMAINE>:<did_chemin>.
    did                    VARCHAR(255),
    did_chemin             VARCHAR(100),
    -- Le consentement du citoyen qui autorise la transmission
    consentement_code      VARCHAR(50)  NOT NULL,
    -- Les types de document qu'il est admis à délivrer
    types_documents        TEXT[]       NOT NULL DEFAULT '{}',
    -- Quel UIN le document délivré doit porter : celui de la personne
    -- concernée par la demande (copie d'acte pour un tiers), ou celui du
    -- demandeur lui-même.
    uin_attendu            VARCHAR(10)  NOT NULL DEFAULT 'DEMANDEUR'
                           CHECK (uin_attendu IN ('CONCERNE', 'DEMANDEUR')),
    integre                BOOLEAN      NOT NULL DEFAULT FALSE,
    -- Clés d'un partenaire intégré : le NOM de la variable d'environnement
    cle_env_sortante       VARCHAR(60),
    cle_env_entrante       VARCHAR(60),
    -- Clés d'un partenaire raccordé : chiffrées (AES-256-GCM), jamais en clair
    cle_sortante_chiffree  TEXT,
    cle_entrante_chiffree  TEXT,
    -- Suspendu : plus aucune transmission ; ses événements sur les dossiers
    -- déjà transmis sont toujours reçus, pour qu'ils puissent aboutir.
    actif                  BOOLEAN      NOT NULL DEFAULT TRUE,
    -- La première fois qu'un dossier lui a été remis : au-delà, il a des
    -- dossiers, un historique, peut-être des documents signés — on ne le
    -- supprime plus, on le suspend.
    premiere_transmission  TIMESTAMPTZ,
    cree_le                TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    modifie_le             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT cles_presentes CHECK (
      (integre AND cle_env_sortante IS NOT NULL AND cle_env_entrante IS NOT NULL)
      OR (NOT integre AND cle_sortante_chiffree IS NOT NULL AND cle_entrante_chiffree IS NOT NULL)
    ),
    CONSTRAINT did_present CHECK (did IS NOT NULL OR did_chemin IS NOT NULL)
);

-- La démarche, et l'autorité qui l'instruit (NULL : le guichet lui-même)
ALTER TABLE types_services
    ADD COLUMN partenaire_id UUID REFERENCES partenaires (id);

-- Qui a changé quoi : modifier l'adresse d'un partenaire détourne les
-- dossiers des citoyens vers une autre machine. Insertion seule.
CREATE TABLE journal_partenaires (
    id             BIGSERIAL PRIMARY KEY,
    partenaire_id  UUID,
    code           VARCHAR(20) NOT NULL,
    action         VARCHAR(30) NOT NULL,
    details        JSONB,
    admin_id       UUID,
    cree_le        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE FUNCTION journal_partenaires_inalterable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'journal_partenaires est en insertion seule';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER journal_partenaires_inalterable
    BEFORE UPDATE OR DELETE ON journal_partenaires
    FOR EACH ROW EXECUTE FUNCTION journal_partenaires_inalterable();

-- Les deux partenaires d'aujourd'hui, tels que le code les connaissait
INSERT INTO partenaires
    (code, libelle, role, api_url, did_chemin, consentement_code, types_documents,
     uin_attendu, integre, cle_env_sortante, cle_env_entrante)
VALUES
    ('MAIRIE', 'Mairie de Conakry - service de l''état civil',
     'Instruit et signe les actes et déclarations d''état civil',
     'http://mairie-service:3006/api/mairie', 'mairie-conakry', 'MAIRIE',
     ARRAY['ActeNaissance', 'ActeDeces', 'ActeMariage', 'AttestationResidence'],
     'CONCERNE', TRUE, 'CLE_GUICHET_VERS_MAIRIE', 'CLE_MAIRIE_VERS_GUICHET'),
    ('TRANSPORT', 'Ministère des Transports - centres SIGPC',
     'Instruit et signe les permis de conduire',
     'http://transport-service:3007/api/transport', 'transport-guinee', 'MINISTERE_TRANSPORTS',
     ARRAY['PermisConduire'],
     'DEMANDEUR', TRUE, 'CLE_GUICHET_VERS_TRANSPORT', 'CLE_TRANSPORT_VERS_GUICHET');

UPDATE types_services SET partenaire_id = (SELECT id FROM partenaires WHERE code = 'MAIRIE')
 WHERE code IN ('ACTE_NAISSANCE', 'DECLARATION_NAISSANCE', 'DECLARATION_DECES',
                'DECLARATION_MARIAGE', 'ATTESTATION_RES');
UPDATE types_services SET partenaire_id = (SELECT id FROM partenaires WHERE code = 'TRANSPORT')
 WHERE code = 'PERMIS_CONDUIRE';
