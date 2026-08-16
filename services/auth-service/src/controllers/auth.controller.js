const jwt          = require('jsonwebtoken');
const bcrypt       = require('bcrypt');
const crypto       = require('crypto');
const db           = require('../config/database');
const redis        = require('../config/redis');
const mosipService = require('../services/mosip.service');
const ssiService   = require('../services/ssi.service');
const esignetService = require('../services/esignet.service');
const oid4vciService = require('../services/oid4vci.service');

// ── Consentements par défaut — un par ministère/service ─────────
const SERVICES_CONSENTEMENTS = [
  {
    service_code: 'GUICHET_UNIQUE',
    service_nom:  'Guichet Unique Administratif — République de Guinée',
    donnees:      ['nom','prenom','telephone','email'],
  },
  {
    service_code: 'MINISTERE_INTERIEUR',
    service_nom:  "Ministère de l'Intérieur",
    donnees:      ['nom','prenom','uin','telephone','email','nationalite'],
  },
  {
    service_code: 'MINISTERE_JUSTICE',
    service_nom:  'Ministère de la Justice',
    donnees:      ['nom','prenom','uin','adresse'],
  },
  {
    service_code: 'MINISTERE_AFF_ETRANGERES',
    service_nom:  'Ministère des Affaires Étrangères',
    donnees:      ['nom','prenom','uin','num_passeport','nationalite'],
  },
  {
    service_code: 'MINISTERE_TRANSPORTS',
    service_nom:  'Ministère des Transports',
    donnees:      ['nom','prenom','uin','adresse','telephone'],
  },
  {
    service_code: 'MAIRIE',
    service_nom:  'Mairie',
    donnees:      ['nom','prenom','uin','adresse','telephone','email'],
  },
];

// ── Helper : initialiser le wallet SSI complet (idempotent) ─────
// SSI_PROVIDER=veramo → DID et Verifiable Credential RÉELS (cryptographie).
// SSI_PROVIDER=legacy (ou Veramo indisponible) → repli sur l'ancien mode simulé.
async function _initWallet(citoyen_id, { uin, nom, prenom, telephone, email, nationalite }) {
  // Nationalité = attribut souverain certifié par l'État (via eKYC MOSIP), jamais auto-déclaré
  const nat       = nationalite || 'Guinéenne';
  const useVeramo = (process.env.SSI_PROVIDER || 'legacy') === 'veramo';

  // ── 1. DID du citoyen ───────────────────────────────────────
  let did = null, emetteurDid = null;
  if (useVeramo) {
    try {
      did         = await ssiService.creerDidCitoyen(uin);
      emetteurDid = await ssiService.didEmetteur();
    } catch (err) {
      console.error('[SSI] Veramo indisponible, repli sur DID simulé :', err.message);
    }
  }
  // Repli : DID déterministe simulé (mode legacy)
  if (!did) {
    did = `did:mosip:GN${crypto.createHash('md5').update(uin).digest('hex').slice(0, 12).toUpperCase()}`;
  }

  // En mode Veramo, on met aussi à niveau les anciens DID simulés.
  const condDid = useVeramo && did.startsWith('did:key:')
    ? `(did IS NULL OR did NOT LIKE 'did:key:%')`
    : `did IS NULL`;
  await db.query(
    `UPDATE citoyens SET did = $1, nationalite = COALESCE(nationalite, $3), wallet_actif = true
     WHERE id = $2 AND ${condDid}`,
    [did, citoyen_id, nat]
  );

  // ── 2. VC IDENTITE_NATIONALE — attestation d'enrôlement MOSIP ──
  // Note : ce credential EST différent d'une CIN (Carte d'Identité Nationale)
  // Il prouve que l'identité a été vérifiée par MOSIP, pas qu'une CIN a été délivrée.
  const attributsJson = JSON.stringify({ uin, nom, prenom, telephone, email, nationalite: nat, verified: true });

  let vcJwt = null, signature = null, vcJsonLd = null;
  if (useVeramo && did.startsWith('did:key:')) {
    try {
      const vc = await ssiService.emettreCredential({
        sujetDid:  did,
        type:      'IdentiteNationale',
        attributs: { nom, prenom, uin, nationalite: nat },
      });
      vcJwt     = vc.proof.jwt;
      signature = `EdDSA:${vcJwt.slice(-40)}`;   // empreinte courte pour l'affichage
    } catch (err) {
      console.error('[SSI] Émission du credential Veramo échouée :', err.message);
    }

    // Seconde forme, interopérable : JSON-LD signé sous did:web. Même clé,
    // même contenu — c'est celle que le citoyen exporte vers un vérificateur
    // tiers. Son échec ne doit jamais empêcher la création du compte.
    if (ssiService.DID_WEB_DOMAINE) {
      try {
        vcJsonLd = await ssiService.emettreCredentialJsonLd({
          sujetDid:  did,
          attributs: { nom, prenom, uin, nationalite: nat },
        });
      } catch (err) {
        console.error('[SSI] Émission du credential JSON-LD échouée :', err.message);
      }
    }
  }
  // Repli : « signature » simulée (mode legacy)
  if (!signature) {
    signature = `sha256:${crypto.createHash('md5').update(uin + nom + prenom).digest('hex')}`;
  }

  await db.query(
    `INSERT INTO verifiable_credentials
       (citoyen_id, type_vc, emetteur, attributs, date_expiration, statut, signature, vc_jwt, emetteur_did)
     SELECT $1, 'IDENTITE_NATIONALE',
            'Registre Biométrique National — MOSIP / République de Guinée',
            $2::jsonb, NOW() + INTERVAL '10 years', 'ACTIF', $3, $4, $5
     WHERE NOT EXISTS (
       SELECT 1 FROM verifiable_credentials
       WHERE citoyen_id = $1 AND type_vc = 'IDENTITE_NATIONALE'
     )`,
    [citoyen_id, attributsJson, signature, vcJwt, emetteurDid]
  );

  // Mise à niveau d'un credential existant émis avant l'activation de Veramo
  if (vcJwt) {
    await db.query(
      `UPDATE verifiable_credentials
       SET vc_jwt = $2, emetteur_did = $3, signature = $4, attributs = $5::jsonb
       WHERE citoyen_id = $1 AND type_vc = 'IDENTITE_NATIONALE' AND vc_jwt IS NULL`,
      [citoyen_id, vcJwt, emetteurDid, signature, attributsJson]
    );
  }

  // Idem pour la forme JSON-LD, apparue après coup : les citoyens enrôlés
  // avant son activation la reçoivent à leur connexion suivante.
  if (vcJsonLd) {
    await db.query(
      `UPDATE verifiable_credentials
       SET vc_jsonld = $2::jsonb
       WHERE citoyen_id = $1 AND type_vc = 'IDENTITE_NATIONALE' AND vc_jsonld IS NULL`,
      [citoyen_id, JSON.stringify(vcJsonLd)]
    );
  }

  // Consentements — un par service/ministère (idempotent)
  for (const svc of SERVICES_CONSENTEMENTS) {
    await db.query(
      `INSERT INTO consentements (citoyen_id, service_code, service_nom, donnees_autorisees, actif)
       VALUES ($1, $2, $3, $4::jsonb, true)
       ON CONFLICT (citoyen_id, service_code) DO NOTHING`,
      [citoyen_id, svc.service_code, svc.service_nom, JSON.stringify(svc.donnees)]
    );
  }
}

// ── ÉTAPE 1 : Demande d'OTP ──────────────────────────────────
exports.requestOtp = async (req, res) => {
  const { uin } = req.body;

  try {
    const result = await mosipService.requestOtp(uin);

    await redis.setEx(`otp_tx:${uin}`, 300, result.transactionId);

    return res.json({
      success:      true,
      message:      'OTP envoyé',
      maskedMobile: result.maskedMobile,
      maskedEmail:  result.maskedEmail,
    });
  } catch (err) {
    console.error('[requestOtp]', err.message);
    return res.status(502).json({ success: false, message: 'Service MOSIP indisponible' });
  }
};

// ── Helper : crée/met à jour le citoyen + wallet + JWT ───────
// Partagé par l'authentification OTP et l'authentification biométrique.
async function _creerSessionCitoyen(uin, identity, contexte) {
  // DID MOSIP : did:mosip:GN + 12 hex du MD5(uin)
  const did = `did:mosip:GN${crypto.createHash('md5').update(uin).digest('hex').slice(0, 12).toUpperCase()}`;

  // Nationalité fournie par l'eKYC MOSIP (attribut certifié par l'État)
  const nationalite = identity.nationality || 'Guinéenne';

  const { rows } = await db.query(
    `INSERT INTO citoyens (uin, nom, prenom, telephone, email, verified, nationalite, did, wallet_actif)
     VALUES ($1, $2, $3, $4, $5, true, $7, $6, true)
     ON CONFLICT (uin) DO UPDATE
       SET nom        = COALESCE(citoyens.nom,         $2),
           prenom     = COALESCE(citoyens.prenom,      $3),
           telephone  = COALESCE(citoyens.telephone,   $4),
           email      = COALESCE(citoyens.email,       $5),
           nationalite = COALESCE(citoyens.nationalite, $7),
           verified   = true,
           updated_at = NOW(),
           did        = COALESCE(citoyens.did, $6)
     RETURNING id, uin, nom, prenom, telephone, email, nationalite, did`,
    [uin, identity.name, identity.firstName, identity.phone, identity.email, did, nationalite]
  );

  const citoyen = rows[0];

  // Initialiser le wallet SSI (idempotent)
  await _initWallet(citoyen.id, citoyen);

  // Journaliser l'accès (traçabilité SSI)
  await db.query(
    `INSERT INTO historique_acces
       (citoyen_id, service_code, service_nom, donnees_accedees, contexte)
     VALUES ($1, 'MOSIP', 'MOSIP Identity Service — IIIT Bangalore',
             '["uin","nom","prenom","telephone","email"]'::jsonb, $2)`,
    [citoyen.id, contexte]
  );

  const token = jwt.sign(
    { id: citoyen.id, uin: citoyen.uin, role: 'CITOYEN' },
    process.env.JWT_SECRET,
    { expiresIn: '2h' }
  );

  return { token, citoyen };
}

// ── ÉTAPE 2 : Validation OTP ─────────────────────────────────
exports.validateOtp = async (req, res) => {
  const { uin, otp } = req.body;

  try {
    const transactionId = await redis.get(`otp_tx:${uin}`);
    if (!transactionId) {
      return res.status(400).json({ success: false, message: 'Session OTP expirée, recommencez' });
    }

    const identity = await mosipService.validateOtpAndGetKyc(uin, otp, transactionId);
    await redis.del(`otp_tx:${uin}`);

    const { token, citoyen } = await _creerSessionCitoyen(uin, identity, 'Authentification via OTP MOSIP');
    return res.json({ success: true, token, citoyen });
  } catch (err) {
    console.error('[validateOtp]', err.message);
    if (err.message.includes('OTP incorrect') || err.message.includes('vérification échouée')) {
      return res.status(401).json({ success: false, message: err.message });
    }
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── ÉTAPE 2 bis : Validation BIOMÉTRIQUE (empreinte) ─────────
// Modalité d'authentification MOSIP « bio ». Le frontend capture l'empreinte
// (simulée en mock) et l'envoie ; MOSIP la compare au registre national.
exports.validateBiometric = async (req, res) => {
  const { uin, biometricData } = req.body;

  if (!uin) {
    return res.status(400).json({ success: false, message: 'UIN requis' });
  }

  try {
    const identity = await mosipService.validateBiometricAndGetKyc(uin, biometricData, null);

    const { token, citoyen } = await _creerSessionCitoyen(uin, identity, 'Authentification biométrique (empreinte) MOSIP');
    return res.json({ success: true, token, citoyen, methode: 'biometrie' });
  } catch (err) {
    console.error('[validateBiometric]', err.message);
    if (err.message.includes('empreinte') || err.message.includes('échouée')) {
      return res.status(401).json({ success: false, message: err.message });
    }
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── LOGIN AGENT / ADMIN ───────────────────────────────────────
exports.loginAgent = async (req, res) => {
  const { email, password } = req.body;

  try {
    const { rows } = await db.query(
      'SELECT id, email, password, nom, prenom, role, ministere FROM utilisateurs WHERE email = $1 AND actif = true',
      [email]
    );

    if (!rows.length) {
      return res.status(401).json({ success: false, message: 'Identifiants incorrects' });
    }

    const user  = rows[0];
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Identifiants incorrects' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, ministere: user.ministere },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    return res.json({
      success: true,
      token,
      user: { id: user.id, email: user.email, nom: user.nom, prenom: user.prenom, role: user.role, ministere: user.ministere },
    });
  } catch (err) {
    console.error('[loginAgent]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── PROFIL CITOYEN ────────────────────────────────────────────
exports.getProfile = async (req, res) => {
  try {
    const { rows } = await db.query(
      'SELECT id, uin, nom, prenom, telephone, email, verified, created_at FROM citoyens WHERE id = $1',
      [req.user.id]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Profil introuvable' });
    return res.json({ success: true, citoyen: rows[0] });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── PRÉ-INSCRIPTION CITOYEN (publique) ───────────────────────
exports.preInscrire = async (req, res) => {
  const { nom, prenom, date_naissance, lieu_naissance, sexe, telephone, email, adresse } = req.body;

  if (!nom || !prenom || !date_naissance || !lieu_naissance || !sexe || !telephone) {
    return res.status(400).json({ success: false, message: 'Tous les champs obligatoires doivent être remplis' });
  }

  try {
    // Vérifier qu'il n'existe pas déjà une pré-inscription avec ce téléphone
    const { rows: existing } = await db.query(
      `SELECT id FROM pre_inscriptions
       WHERE telephone = $1 AND statut = 'EN_ATTENTE'`,
      [telephone]
    );
    if (existing.length) {
      return res.status(409).json({
        success: false,
        message: 'Une pré-inscription est déjà en cours pour ce numéro de téléphone'
      });
    }

    const { rows } = await db.query(
      `INSERT INTO pre_inscriptions
         (nom, prenom, date_naissance, lieu_naissance, sexe, telephone, email, adresse)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, nom, prenom, telephone, statut, created_at`,
      [nom.trim().toUpperCase(), prenom.trim(), date_naissance,
       lieu_naissance.trim(), sexe, telephone.trim(),
       email?.trim() || null, adresse?.trim() || null]
    );

    return res.status(201).json({
      success: true,
      message: 'Pré-inscription enregistrée. Vous serez contacté(e) par SMS une fois votre dossier validé.',
      dossier: rows[0],
    });
  } catch (err) {
    console.error('[preInscrire]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── LISTER PRÉ-INSCRIPTIONS (admin) ──────────────────────────
exports.listerPreInscriptions = async (req, res) => {
  const { statut } = req.query;
  const params = [];
  let where = '';
  if (statut) { params.push(statut); where = `WHERE statut = $1`; }

  try {
    const { rows } = await db.query(
      `SELECT p.*, u.nom AS agent_nom, u.prenom AS agent_prenom
       FROM pre_inscriptions p
       LEFT JOIN utilisateurs u ON p.agent_id = u.id
       ${where}
       ORDER BY p.created_at DESC`,
      params
    );
    return res.json({ success: true, preInscriptions: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── VALIDER / REJETER PRÉ-INSCRIPTION (admin) ─────────────────
exports.traiterPreInscription = async (req, res) => {
  const { id }                  = req.params;
  const { action, motif_rejet } = req.body;
  const agent_id                = req.user.id;

  if (!['VALIDER', 'REJETER'].includes(action)) {
    return res.status(400).json({ success: false, message: 'Action invalide' });
  }

  try {
    const { rows: existing } = await db.query(
      'SELECT * FROM pre_inscriptions WHERE id = $1', [id]
    );
    if (!existing.length) {
      return res.status(404).json({ success: false, message: 'Dossier introuvable' });
    }

    if (action === 'VALIDER') {
      // Générer un UIN unique (14 chiffres)
      let uin;
      let unique = false;
      while (!unique) {
        uin = Array.from({ length: 14 }, () => Math.floor(Math.random() * 10)).join('');
        const { rows: check } = await db.query(
          'SELECT id FROM citoyens WHERE uin = $1 UNION SELECT id FROM pre_inscriptions WHERE uin_assigne = $1',
          [uin]
        );
        unique = check.length === 0;
      }

      await db.query(
        `UPDATE pre_inscriptions
         SET statut = 'VALIDE', uin_assigne = $1, agent_id = $2, traite_le = NOW()
         WHERE id = $3`,
        [uin, agent_id, id]
      );

      // Créer automatiquement le citoyen dans la table citoyens
      const p   = existing[0];
      const did = `did:mosip:GN${crypto.createHash('md5').update(uin).digest('hex').slice(0, 12).toUpperCase()}`;

      await db.query(
        `INSERT INTO citoyens (uin, nom, prenom, telephone, email, verified, nationalite, did, wallet_actif)
         VALUES ($1, $2, $3, $4, $5, true, 'Guinéenne', $6, true)
         ON CONFLICT (uin) DO UPDATE
           SET did          = COALESCE(citoyens.did, $6),
               nationalite  = 'Guinéenne',
               wallet_actif = true`,
        [uin, p.nom, p.prenom, p.telephone, p.email, did]
      );

      // Initialiser le wallet SSI complet (VC + tous les consentements)
      const { rows: citoyenRows } = await db.query(
        'SELECT id FROM citoyens WHERE uin = $1', [uin]
      );
      if (citoyenRows.length) {
        await _initWallet(citoyenRows[0].id, { uin, nom: p.nom, prenom: p.prenom, telephone: p.telephone, email: p.email });
      }

      return res.json({
        success: true,
        message: `Dossier validé. UIN assigné : ${uin}`,
        uin,
        citoyen: { nom: p.nom, prenom: p.prenom, telephone: p.telephone },
      });

    } else {
      await db.query(
        `UPDATE pre_inscriptions
         SET statut = 'REJETE', agent_id = $1, motif_rejet = $2, traite_le = NOW()
         WHERE id = $3`,
        [agent_id, motif_rejet || 'Dossier incomplet', id]
      );
      return res.json({ success: true, message: 'Dossier rejeté' });
    }
  } catch (err) {
    console.error('[traiterPreInscription]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── CRÉER UN COMPTE AGENT (admin) ────────────────────────────
exports.creerAgent = async (req, res) => {
  const { email, nom, prenom, ministere, password } = req.body;

  if (!email || !nom || !prenom || !ministere || !password) {
    return res.status(400).json({ success: false, message: 'Tous les champs sont requis' });
  }
  if (password.length < 8) {
    return res.status(400).json({ success: false, message: 'Mot de passe minimum 8 caractères' });
  }

  try {
    const { rows: existing } = await db.query(
      'SELECT id FROM utilisateurs WHERE email = $1', [email]
    );
    if (existing.length) {
      return res.status(409).json({ success: false, message: 'Cet email est déjà utilisé' });
    }

    const hash = await bcrypt.hash(password, 12);
    const { rows } = await db.query(
      `INSERT INTO utilisateurs (email, password, nom, prenom, role, ministere, actif)
       VALUES ($1, $2, $3, $4, 'AGENT', $5, true)
       RETURNING id, email, nom, prenom, role, ministere, actif, created_at`,
      [email.toLowerCase().trim(), hash, nom.trim(), prenom.trim(), ministere]
    );

    return res.status(201).json({ success: true, agent: rows[0] });
  } catch (err) {
    console.error('[creerAgent]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── LISTE DES AGENTS (admin) ──────────────────────────────────
exports.listerAgents = async (req, res) => {
  const { ministere, actif } = req.query;
  const conditions = [`role = 'AGENT'`];
  const params     = [];

  if (ministere) {
    params.push(ministere);
    conditions.push(`ministere = $${params.length}`);
  }
  if (actif !== undefined) {
    params.push(actif === 'true');
    conditions.push(`actif = $${params.length}`);
  }

  const where = conditions.join(' AND ');

  try {
    const { rows } = await db.query(
      `SELECT id, email, nom, prenom, ministere, actif, created_at
       FROM utilisateurs
       WHERE ${where}
       ORDER BY ministere, nom`,
      params
    );
    return res.json({ success: true, agents: rows });
  } catch (err) {
    console.error('[listerAgents]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── ACTIVER / DÉSACTIVER UN AGENT (admin) ────────────────────
exports.toggleStatut = async (req, res) => {
  const { id } = req.params;

  try {
    const { rows } = await db.query(
      `UPDATE utilisateurs
       SET actif = NOT actif
       WHERE id = $1 AND role = 'AGENT'
       RETURNING id, email, nom, prenom, ministere, actif`,
      [id]
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Agent introuvable' });
    }
    const agent = rows[0];
    return res.json({
      success: true,
      agent,
      message: agent.actif ? 'Compte activé' : 'Compte désactivé',
    });
  } catch (err) {
    console.error('[toggleStatut]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── RÉINITIALISER MOT DE PASSE (admin) ───────────────────────
exports.resetPassword = async (req, res) => {
  const { id } = req.params;

  // Génère un mot de passe temporaire sécurisé
  const tempPassword = Math.random().toString(36).slice(2, 6).toUpperCase()
    + Math.random().toString(36).slice(2, 6)
    + Math.floor(Math.random() * 90 + 10);

  try {
    const hash = await bcrypt.hash(tempPassword, 12);
    const { rows } = await db.query(
      `UPDATE utilisateurs
       SET password = $1
       WHERE id = $2 AND role = 'AGENT'
       RETURNING id, email, nom, prenom`,
      [hash, id]
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Agent introuvable' });
    }
    return res.json({
      success:       true,
      agent:         rows[0],
      tempPassword,  // à communiquer à l'agent (en prod : envoyer par email)
      message:       'Mot de passe réinitialisé',
    });
  } catch (err) {
    console.error('[resetPassword]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── WALLET NUMÉRIQUE — Données complètes ─────────────────────
// ── OpenID4VCI — MÉTADONNÉES DE L'ÉMETTEUR (publique) ─────────
// Lues par le portefeuille pour savoir ce que la plateforme délivre.
exports.oid4vciMetadata = (req, res) => {
  if (!oid4vciService.estActif()) {
    return res.status(503).json({ error: 'issuer_not_configured' });
  }
  return res.json(oid4vciService.metadonnees());
};

// ── OpenID4VCI — MÉTADONNÉES DU SERVEUR D'AUTORISATION ────────
// Relais du document publié par e-Signet, à l'emplacement RFC 8414 que le
// portefeuille interroge — voir la note dans oid4vci.service.js.
exports.oid4vciAuthServer = async (req, res) => {
  try {
    return res.json(await oid4vciService.metadonneesServeurAutorisation());
  } catch (err) {
    console.error('[oid4vciAuthServer]', err.message);
    return res.status(502).json({ error: 'authorization_server_unreachable' });
  }
};

// ── OpenID4VCI — DÉLIVRANCE D'UN CREDENTIAL ───────────────────
// Le portefeuille se présente avec un jeton d'accès obtenu auprès d'e-Signet
// et une preuve de possession de sa propre clé. La plateforme vérifie les deux,
// identifie le citoyen, puis émet le credential lié à la clé du portefeuille.
exports.oid4vciCredential = async (req, res) => {
  if (!oid4vciService.estActif()) {
    return res.status(503).json({ error: 'issuer_not_configured' });
  }

  const entete = req.headers.authorization || '';
  const jeton  = entete.startsWith('Bearer ') ? entete.slice(7) : null;
  if (!jeton) {
    return res.status(401).json({ error: 'invalid_token',
      error_description: 'Jeton d\'accès absent' });
  }

  try {
    // 1. Le jeton est-il valide ? On vérifie sa signature contre les clés
    //    publiées par e-Signet. On ne peut PAS interroger « userinfo » : ce
    //    jeton porte un périmètre de credential, non « openid », et se ferait
    //    refuser par un 401.
    const sub = await oid4vciService.sujetDuJeton(jeton);

    // 2. Quel citoyen ? Le pseudonyme reçu est celui que la plateforme
    //    enregistre lors d'une connexion e-Signet, le portefeuille déclarant
    //    le même partenaire.
    const { rows } = await db.query(
      `SELECT id, uin, nom, prenom, nationalite, did FROM citoyens
        WHERE uin = $1 LIMIT 1`,
      [oid4vciService.uinDepuisPseudonyme(sub)]
    );

    if (!rows.length) {
      return res.status(400).json({ error: 'credential_request_denied',
        error_description: 'Aucun citoyen ne correspond à ce jeton' });
    }
    const citoyen = rows[0];

    // 3. La preuve de possession lie le credential à la clé du portefeuille.
    const sujetDid = oid4vciService.didDepuisPreuve(req.body?.proof);

    // 4. Émission par Veramo — même clé, même contexte que l'export citoyen.
    const credential = await ssiService.emettreCredentialJsonLd({
      sujetDid,
      attributs: {
        nom:         citoyen.nom,
        prenom:      citoyen.prenom,
        uin:         citoyen.uin,
        nationalite: citoyen.nationalite || 'Guinéenne',
      },
    });

    await db.query(
      `INSERT INTO historique_acces (citoyen_id, service_code, service_nom, donnees_accedees, contexte)
       VALUES ($1, 'GUICHET_UNIQUE', 'Portefeuille numérique du citoyen', $2::jsonb, $3)`,
      [citoyen.id, JSON.stringify(['nom', 'prenom', 'uin', 'nationalite']),
       'Délivrance d\'une attestation à un portefeuille (OpenID4VCI)']
    );

    return res.json({ format: 'ldp_vc', credential });
  } catch (err) {
    const detail = err.response?.data
      ? JSON.stringify(err.response.data).slice(0, 200) : err.message;
    console.error('[oid4vciCredential]', detail);
    return res.status(400).json({ error: 'invalid_credential_request',
      error_description: detail });
  }
};

// ── EXPORT DU CREDENTIAL PAR LE CITOYEN ───────────────────────
// C'est le geste qui rend l'identité réellement souveraine : le citoyen
// emporte sa preuve hors de la plateforme. Le fichier JSON-LD comme le QR
// Code sont vérifiables par un tiers — dont Inji Verify, l'outil de MOSIP —
// sans que celui-ci ait accès à la base du guichet.
exports.exporterCredential = async (req, res) => {
  const citoyen_id = req.user.id;

  try {
    const { rows } = await db.query(
      `SELECT vc_jsonld FROM verifiable_credentials
       WHERE citoyen_id = $1 AND type_vc = 'IDENTITE_NATIONALE' AND vc_jsonld IS NOT NULL
       ORDER BY date_emission DESC LIMIT 1`,
      [citoyen_id]
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: "Aucune attestation exportable. Reconnectez-vous pour qu'elle soit délivrée.",
      });
    }

    const credential = rows[0].vc_jsonld;

    // QR Code au format PixelPass (compression zlib → CBOR → base45), celui
    // que sait décoder l'écosystème MOSIP. Un credential brut dépasserait la
    // capacité d'un QR lisible.
    let qr = null;
    try {
      const pixelpass = require('@mosip/pixelpass');
      qr = await pixelpass.generateQRCode(JSON.stringify(credential));
    } catch (err) {
      console.error('[exporterCredential] QR indisponible :', err.message);
    }

    // Traçabilité : un export est un accès à ses propres données
    await db.query(
      `INSERT INTO historique_acces (citoyen_id, service_code, service_nom, donnees_accedees, contexte)
       VALUES ($1, 'GUICHET_UNIQUE', 'Guichet Unique — Export citoyen', $2::jsonb, $3)`,
      [citoyen_id, JSON.stringify(['nom', 'prenom', 'uin', 'nationalite']),
       'Export de son attestation numérique par le citoyen']
    );

    return res.json({ success: true, credential, qr });
  } catch (err) {
    console.error('[exporterCredential]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

exports.getWallet = async (req, res) => {
  const citoyen_id = req.user.id;
  try {
    // Profil enrichi
    const { rows: profil } = await db.query(
      `SELECT id, uin, nom, prenom, telephone, email, nationalite,
              adresse, num_passeport, num_electeur, did,
              wallet_actif, verified, created_at
       FROM citoyens WHERE id = $1`,
      [citoyen_id]
    );
    if (!profil.length) return res.status(404).json({ success: false, message: 'Profil introuvable' });

    // Verifiable Credentials — DISTINCT ON type_vc pour éliminer les doublons éventuels
    const { rows: credentials } = await db.query(
      `SELECT DISTINCT ON (type_vc)
              id, type_vc, emetteur, attributs,
              date_emission, date_expiration, statut, signature,
              vc_jwt, emetteur_did
       FROM verifiable_credentials
       WHERE citoyen_id = $1 AND statut = 'ACTIF'
       ORDER BY type_vc, date_emission ASC`,
      [citoyen_id]
    );

    // Consentements
    const { rows: consentements } = await db.query(
      `SELECT id, service_code, service_nom, donnees_autorisees, actif, updated_at
       FROM consentements WHERE citoyen_id = $1
       ORDER BY actif DESC, updated_at DESC`,
      [citoyen_id]
    );

    // Historique des accès (10 derniers)
    const { rows: historique } = await db.query(
      `SELECT service_nom, donnees_accedees, contexte, created_at
       FROM historique_acces WHERE citoyen_id = $1
       ORDER BY created_at DESC LIMIT 10`,
      [citoyen_id]
    );

    return res.json({ success: true, wallet: { profil: profil[0], credentials, consentements, historique } });
  } catch (err) {
    console.error('[getWallet]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── MISE À JOUR PROFIL CITOYEN ────────────────────────────────
exports.updateProfil = async (req, res) => {
  const citoyen_id = req.user.id;
  const { adresse, num_passeport, num_electeur, email } = req.body;

  try {
    const { rows } = await db.query(
      `UPDATE citoyens
       SET adresse = COALESCE($1, adresse),
           num_passeport = COALESCE($2, num_passeport),
           num_electeur  = COALESCE($3, num_electeur),
           email         = COALESCE($4, email)
       WHERE id = $5
       RETURNING id, uin, nom, prenom, telephone, email,
                 nationalite, adresse, num_passeport, num_electeur, did`,
      [adresse || null, num_passeport || null, num_electeur || null, email || null, citoyen_id]
    );

    // Logger l'accès
    await db.query(
      `INSERT INTO historique_acces (citoyen_id, service_code, service_nom, donnees_accedees, contexte)
       VALUES ($1, 'GUICHET_UNIQUE', 'Guichet Unique', '["profil"]'::jsonb, 'Mise à jour du profil citoyen')`,
      [citoyen_id]
    );

    return res.json({ success: true, citoyen: rows[0] });
  } catch (err) {
    console.error('[updateProfil]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── GESTION CONSENTEMENTS ─────────────────────────────────────
exports.toggleConsentement = async (req, res) => {
  const citoyen_id   = req.user.id;
  const { service_code } = req.params;

  try {
    const { rows } = await db.query(
      `UPDATE consentements
       SET actif = NOT actif, updated_at = NOW()
       WHERE citoyen_id = $1 AND service_code = $2
       RETURNING service_nom, actif`,
      [citoyen_id, service_code]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Consentement introuvable' });

    return res.json({
      success: true,
      message: rows[0].actif ? `Accès autorisé pour ${rows[0].service_nom}` : `Accès révoqué pour ${rows[0].service_nom}`,
      consentement: rows[0],
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── MODIFIER LES CHAMPS AUTORISÉS D'UN CONSENTEMENT ──────────
// PATCH /consentements/:service_code/champs
// Body : { champs: ['nom','prenom','telephone', ...] }
const CHAMPS_AUTORISES_MAX = {
  GUICHET_UNIQUE:           ['nom','prenom','telephone','email'],
  MINISTERE_INTERIEUR:      ['nom','prenom','uin','telephone','email','nationalite','adresse'],
  MINISTERE_JUSTICE:        ['nom','prenom','uin','adresse','telephone','email'],
  MINISTERE_AFF_ETRANGERES: ['nom','prenom','uin','num_passeport','nationalite','telephone','email'],
  MINISTERE_TRANSPORTS:     ['nom','prenom','uin','adresse','telephone','email'],
  MAIRIE:                   ['nom','prenom','uin','adresse','telephone','email'],
};

exports.updateChampsConsentement = async (req, res) => {
  const citoyen_id   = req.user.id;
  const { service_code } = req.params;
  const { champs }       = req.body;

  if (!Array.isArray(champs)) {
    return res.status(400).json({ success: false, message: 'champs doit être un tableau' });
  }

  // Filtrer pour n'autoriser que les champs dans la liste max de ce service
  const champsMax    = CHAMPS_AUTORISES_MAX[service_code] || [];
  const champsFiltres = champs.filter(c => champsMax.includes(c));

  // Toujours garder au minimum nom + prénom (identité minimale)
  if (!champsFiltres.includes('nom'))    champsFiltres.unshift('nom');
  if (!champsFiltres.includes('prenom')) champsFiltres.unshift('prenom');

  try {
    const { rows } = await db.query(
      `UPDATE consentements
       SET donnees_autorisees = $1::jsonb, updated_at = NOW()
       WHERE citoyen_id = $2 AND service_code = $3
       RETURNING service_nom, donnees_autorisees, actif`,
      [JSON.stringify(champsFiltres), citoyen_id, service_code]
    );

    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Consentement introuvable' });
    }

    return res.json({
      success:            true,
      message:            `Champs mis à jour pour ${rows[0].service_nom}`,
      donnees_autorisees: rows[0].donnees_autorisees,
    });
  } catch (err) {
    console.error('[updateChampsConsentement]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── VÉRIFIER UN CONSENTEMENT (citoyen authentifié) ────────────
// GET /consentements/:service_code/statut
exports.verifierConsentement = async (req, res) => {
  const citoyen_id   = req.user.id;
  const { service_code } = req.params;

  try {
    const { rows } = await db.query(
      `SELECT actif, donnees_autorisees, service_nom
       FROM consentements
       WHERE citoyen_id = $1 AND service_code = $2`,
      [citoyen_id, service_code]
    );

    if (!rows.length) {
      return res.json({ success: true, autorise: false, existe: false });
    }

    return res.json({
      success:           true,
      autorise:          rows[0].actif,
      existe:            true,
      donnees_autorisees: rows[0].donnees_autorisees,
      service_nom:       rows[0].service_nom,
    });
  } catch (err) {
    console.error('[verifierConsentement]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── AUTHENTIFICATION VIA MOSIP e-SIGNET (OIDC réel) ──────────
// Étape 1 : le frontend demande l'URL de connexion e-Signet.
exports.esignetUrl = (req, res) => {
  if (!esignetService.estActif()) {
    return res.status(503).json({ success: false, message: 'e-Signet non activé sur ce serveur' });
  }
  const state = crypto.randomBytes(12).toString('hex');
  const nonce = crypto.randomBytes(12).toString('hex');
  return res.json({
    success: true,
    url:     esignetService.urlAutorisation({ state, nonce }),
    state, nonce,
  });
};

// Étape 2 : e-Signet renvoie un « code » ; on l'échange contre un jeton,
// puis on récupère l'identité vérifiée et on ouvre la session.
exports.esignetCallback = async (req, res) => {
  if (!esignetService.estActif()) {
    return res.status(503).json({ success: false, message: 'e-Signet non activé sur ce serveur' });
  }
  const { code } = req.body || {};
  if (!code) return res.status(400).json({ success: false, message: 'Code d’autorisation manquant' });

  try {
    // Échange du code contre un jeton (authentification par private_key_jwt)
    const jetons   = await esignetService.echangerCode(code);
    const userinfo = await esignetService.recupererIdentite(jetons.access_token);
    const identity = esignetService.versIdentiteInterne(userinfo);

    // Garde-fou : le citoyen peut refuser de partager ses données sur l'écran
    // de consentement d'e-Signet. Sans nom, on ne peut pas instruire un dossier
    // administratif — mieux vaut refuser proprement que créer un compte vide.
    if (!identity.name && !identity.firstName) {
      return res.status(403).json({
        success: false,
        message: 'Vous avez refusé de partager votre nom. Le guichet en a besoin '
               + 'pour instruire vos démarches — veuillez autoriser au minimum '
               + "le champ « Nom complet » sur l'écran de consentement e-Signet.",
      });
    }

    // e-Signet renvoie un identifiant pseudonymisé (« sub »), pas l'UIN.
    // On rattache donc la session à un citoyen existant via email ou téléphone,
    // sinon on crée un compte identifié par ce « sub ».
    let uin = null;
    if (identity.email || identity.phone) {
      const { rows } = await db.query(
        `SELECT uin FROM citoyens WHERE ($1::text IS NOT NULL AND email = $1)
                                     OR ($2::text IS NOT NULL AND telephone = $2) LIMIT 1`,
        [identity.email, identity.phone]
      );
      uin = rows[0]?.uin || null;
    }
    if (!uin) uin = `ESIGNET-${identity.sub}`.slice(0, 20);

    const { token, citoyen } = await _creerSessionCitoyen(
      uin, identity, 'Authentification via MOSIP e-Signet (OIDC)'
    );

    return res.json({ success: true, token, citoyen, methode: 'esignet' });
  } catch (err) {
    const detail = err.response?.data ? JSON.stringify(err.response.data).slice(0, 300) : err.message;
    console.error('[esignetCallback]', detail);
    return res.status(401).json({
      success: false,
      message: 'Authentification e-Signet échouée',
      detail,
    });
  }
};

// ── VÉRIFICATION D'UN VERIFIABLE CREDENTIAL (publique) ────────
// Démontre le principe SSI : un tiers peut vérifier CRYPTOGRAPHIQUEMENT
// un credential sans consulter la base de données ni contacter l'émetteur.
// Body : { jwt } (le credential signé) OU { uin } (récupère celui du citoyen).
exports.verifierVC = async (req, res) => {
  const { jwt: vcJwt, uin } = req.body || {};

  try {
    let credential = vcJwt;

    // Confort de démonstration : permettre de vérifier par UIN
    if (!credential && uin) {
      const { rows } = await db.query(
        `SELECT vc.vc_jwt
         FROM verifiable_credentials vc
         JOIN citoyens c ON c.id = vc.citoyen_id
         WHERE c.uin = $1 AND vc.type_vc = 'IDENTITE_NATIONALE'`,
        [uin]
      );
      credential = rows[0]?.vc_jwt || null;
      if (!credential) {
        return res.status(404).json({
          success: false,
          message: "Aucun credential signé pour cet UIN (identité en mode simulé).",
        });
      }
    }

    if (!credential) {
      return res.status(400).json({ success: false, message: 'Fournir « jwt » ou « uin »' });
    }

    const { verifie, erreur } = await ssiService.verifierCredential(credential);

    // Décodage du contenu (sans confiance : l'authenticité vient de la vérification)
    let contenu = null;
    try {
      const payload = JSON.parse(Buffer.from(credential.split('.')[1], 'base64').toString());
      contenu = {
        emetteur:   payload.iss,
        sujet:      payload.sub,
        type:       payload.vc?.type,
        attributs:  payload.vc?.credentialSubject,
        emis_le:    payload.nbf ? new Date(payload.nbf * 1000).toISOString() : null,
        expire_le:  payload.exp ? new Date(payload.exp * 1000).toISOString() : null,
      };
    } catch { /* JWT illisible */ }

    return res.json({
      success:     true,
      authentique: verifie,
      message:     verifie
        ? 'Credential authentique — signature cryptographique valide.'
        : 'Credential NON authentique — signature invalide ou altérée.',
      erreur,
      contenu,
    });
  } catch (err) {
    console.error('[verifierVC]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur de vérification' });
  }
};

// ── HEALTH CHECK ──────────────────────────────────────────────
exports.health = (req, res) => res.json({ success: true, service: 'auth-service', status: 'ok' });
