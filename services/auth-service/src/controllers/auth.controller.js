const jwt          = require('jsonwebtoken');
const bcrypt       = require('bcrypt');
const crypto       = require('crypto');
const db           = require('../config/database');
const redis        = require('../config/redis');
const mosipService = require('../services/mosip.service');
const ssiService   = require('../services/ssi.service');
const esignetService = require('../services/esignet.service');
const oid4vciService = require('../services/oid4vci.service');
const registreService = require('../services/registre.service');
const presentationService = require('../services/presentation.service');
const statutService = require('../services/statut.service');
const documentsService = require('../services/documents.service');

// ── Consentements par défaut — un par ministère/service ─────────
const SERVICES_CONSENTEMENTS = [
  {
    service_code: 'GUICHET_UNIQUE',
    service_nom:  'Guichet Unique Administratif - République de Guinée',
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
async function _initWallet(citoyen_id, { uin, nom, prenom, telephone, email, nationalite, photo_url }) {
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
  // Le portrait fait partie de l'attestation, comme sur toute pièce
  // d'identité : sans visage, rien ne relie le document à qui le présente.
  const attributsJson = JSON.stringify({
    uin, nom, prenom, telephone, email, nationalite: nat, verified: true,
    ...(photo_url ? { face: photo_url } : {}),
  });

  // ── Position dans la liste d'état ─────────────────────────────
  // Il faut la connaître AVANT de signer, parce qu'elle fait partie du
  // contenu signé : c'est elle qui dit au vérificateur où aller lire si
  // l'attestation a été retirée. Elle manquait ici, et l'attestation
  // d'identité était donc la seule du système à être irrévocable en
  // pratique — sa révocation s'inscrivait en base sans qu'aucun
  // vérificateur tiers ait moyen de s'en apercevoir.
  //
  // Une attestation active garde la sienne : la réémission en place doit
  // désigner sa propre position, pas une autre.
  const { rows: dejaLa } = await db.query(
    `SELECT index_statut FROM verifiable_credentials
      WHERE citoyen_id = $1 AND type_vc = 'IDENTITE_NATIONALE'
        AND revoque_le IS NULL
      ORDER BY date_emission DESC LIMIT 1`, [citoyen_id]);

  let position = dejaLa[0]?.index_statut ?? null;
  if (position === null) {
    const { rows } = await db.query("SELECT nextval('seq_index_statut') AS n");
    position = Number(rows[0].n);
  }

  // L'adresse de la liste est celle qu'un vérificateur sur Internet peut
  // joindre, jamais celle de l'appelant : elle se fige dans une attestation
  // valable dix ans, là où l'hôte d'une requête change à chaque contexte.
  const baseStatut = `${String(process.env.OID4VCI_PUBLIC_BASE || '').replace(/\/+$/, '')}/api/auth`;
  const blocStatut = process.env.OID4VCI_PUBLIC_BASE
    ? statutService.blocStatut(baseStatut, position) : null;

  let vcJwt = null, signature = null, vcJsonLd = null;
  if (useVeramo && did.startsWith('did:key:')) {
    try {
      const vc = await ssiService.emettreCredential({
        sujetDid:  did,
        type:      'IdentiteNationale',
        attributs: { nom, prenom, uin, nationalite: nat },
        statut:    blocStatut,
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

  // Une position dans la liste d'état, attribuée à l'émission et jamais
  // réutilisée : sans elle, l'attestation serait irrévocable.
  await db.query(
    `INSERT INTO verifiable_credentials
       (citoyen_id, type_vc, emetteur, attributs, date_expiration, statut, signature, vc_jwt, emetteur_did, index_statut)
     SELECT $1, 'IDENTITE_NATIONALE',
            'Registre Biométrique National - République de Guinée',
            $2::jsonb, NOW() + INTERVAL '10 years', 'ACTIF', $3, $4, $5, $6
     WHERE NOT EXISTS (
       SELECT 1 FROM verifiable_credentials
       WHERE citoyen_id = $1 AND type_vc = 'IDENTITE_NATIONALE'
         -- « révoquée » ne veut pas dire « déjà servie ». Sans cette
         -- condition, une attestation révoquée bloquait son propre
         -- remplacement : l'insertion voyait une ligne du bon type et
         -- s'abstenait, la mise à jour ci-dessous ne levait jamais
         -- revoque_le, et le citoyen restait sans attestation valide pour
         -- toujours. Constaté sur l'UIN 93255563559896, dont l'attestation
         -- d'identité avait été emportée par la correction d'une date de
         -- naissance qui ne concernait que son acte.
         AND revoque_le IS NULL
     )`,
    [citoyen_id, attributsJson, signature, vcJwt, emetteurDid, position]
  );

  // ── Réémission quand l'état civil a changé dessous ────────────
  // Une attestation est un instantané signé : elle dit ce qui était vrai
  // au moment où on l'a signée. Tant que le sujet ne bouge pas, la figer
  // est correct — c'est même ce qui en fait une preuve.
  //
  // Mais ici le sujet bougeait : une ligne créée sous un nom de
  // remplissage, puis corrigée depuis le registre, gardait l'attestation
  // de son ancien nom. Le citoyen voyait sa vraie identité en haut de
  // l'écran et celle d'un autre dans son attestation. Une attestation
  // périmée ne devient pas caduque, elle devient fausse : il faut la
  // réémettre, pas la conserver.
  await db.query(
    `UPDATE verifiable_credentials
        SET attributs     = $2::jsonb,
            signature     = $3,
            vc_jwt        = $4,
            vc_jsonld     = NULL,
            emetteur_did  = COALESCE($5, emetteur_did),
            date_emission = NOW()
      WHERE citoyen_id = $1 AND type_vc = 'IDENTITE_NATIONALE'
        -- Jamais sur une attestation révoquée. Réécrire son contenu ne la
        -- ressusciterait pas — son bit reste à 1 dans la liste d'état — mais
        -- lui donnerait une signature fraîche à une position morte, donc une
        -- attestation d'apparence neuve et refusée partout. Le remplacement
        -- se fait par l'insertion ci-dessus, à une position neuve.
        AND revoque_le IS NULL
        AND (attributs->>'nom'    IS DISTINCT FROM $6::text
          OR attributs->>'prenom' IS DISTINCT FROM $7::text
          OR attributs->>'uin'    IS DISTINCT FROM $8::text
          -- Le portrait aussi : une attestation émise avant qu'il existe
          -- doit le recevoir, sans quoi il n'apparaîtrait jamais.
          OR attributs->>'face'   IS DISTINCT FROM $9::text)`,
    [citoyen_id, attributsJson, signature, vcJwt, emetteurDid, nom, prenom, uin,
     photo_url || null]
  );

  // Mise à niveau d'un credential existant émis avant l'activation de Veramo
  if (vcJwt) {
    await db.query(
      `UPDATE verifiable_credentials
       SET vc_jwt = $2, emetteur_did = $3, signature = $4, attributs = $5::jsonb
       WHERE citoyen_id = $1 AND type_vc = 'IDENTITE_NATIONALE'
         AND vc_jwt IS NULL AND revoque_le IS NULL`,
      [citoyen_id, vcJwt, emetteurDid, signature, attributsJson]
    );
  }

  // Idem pour la forme JSON-LD, apparue après coup : les citoyens enrôlés
  // avant son activation la reçoivent à leur connexion suivante.
  if (vcJsonLd) {
    await db.query(
      `UPDATE verifiable_credentials
       SET vc_jsonld = $2::jsonb
       WHERE citoyen_id = $1 AND type_vc = 'IDENTITE_NATIONALE'
         AND vc_jsonld IS NULL AND revoque_le IS NULL`,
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

// Exposée pour pouvoir reconstruire le portefeuille d'un citoyen sans
// exiger un aller-retour e-Signet complet. Le besoin est réel : une
// attestation d'identité révoquée à tort laissait son titulaire sans rien,
// et attendre sa prochaine connexion pour le constater n'est pas une
// méthode d'exploitation.
exports._initWallet = _initWallet;

// ── ÉTAPE 1 : Demande d'OTP ──────────────────────────────────
// Un identifiant national fait 14 chiffres. La carte du citoyen l'affiche
// groupé — « 9325 · 5563 · 5598 · 96 » — et un groupement se recopie mal :
// un chiffre doublé passait inaperçu, l'envoi du code réussissait quand
// même, et l'erreur ne surgissait qu'à la validation, sous la forme d'un
// « Erreur interne » qui n'apprenait rien.
const UIN_ATTENDU = /^[0-9]{14}$/;

exports.requestOtp = async (req, res) => {
  const uin = String(req.body?.uin || '').replace(/[\s.·-]/g, '');

  if (!UIN_ATTENDU.test(uin)) {
    const chiffres = uin.replace(/[^0-9]/g, '').length;
    return res.status(400).json({
      success: false,
      message: `Identifiant invalide : ${chiffres} chiffre${chiffres > 1 ? 's' : ''} `
             + `au lieu de 14. Vérifiez votre saisie.`,
    });
  }

  try {
    // On interroge le registre AVANT d'annoncer un envoi. Dire « code
    // envoyé » puis échouer ensuite fait chercher l'erreur au mauvais
    // endroit — le citoyen attend un courriel qui ne viendra jamais.
    //
    // Cela révèle qu'un identifiant existe ou non. Sur 14 chiffres, les
    // énumérer est hors de portée, et e-Signet lui-même répond de la même
    // manière : le confort d'un citoyen qui se trompe vaut davantage.
    const identite = await registreService.identiteParUin(uin).catch(() => undefined);
    if (identite === null) {
      return res.status(404).json({
        success: false,
        message: 'Aucun citoyen enrôlé sous cet identifiant. '
               + 'Vérifiez le numéro, ou présentez-vous à un centre d\'enrôlement.',
      });
    }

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
    return res.status(502).json({ success: false, message: 'Registre national indisponible' });
  }
};

// ── Helper : crée/met à jour le citoyen + wallet + JWT ───────
// Partagé par l'authentification OTP et l'authentification biométrique.
async function _creerSessionCitoyen(uin, identity, contexte, esignetSub = null) {
  // Un compte désactivé par l'administrateur du guichet ne peut rouvrir
  // de session par aucune voie — avant même de relire ou mettre à jour
  // la ligne, on vérifie qu'elle n'est pas bloquée.
  const { rows: existant } = await db.query(
    'SELECT actif FROM citoyens WHERE uin = $1', [uin]
  );
  if (existant.length && existant[0].actif === false) {
    throw new Error('COMPTE_DESACTIVE');
  }

  // DID MOSIP : did:mosip:GN + 12 hex du MD5(uin)
  const did = `did:mosip:GN${crypto.createHash('md5').update(uin).digest('hex').slice(0, 12).toUpperCase()}`;

  // Nationalité fournie par l'eKYC MOSIP (attribut certifié par l'État)
  const nationalite = identity.nationality || 'Guinéenne';

  const { rows } = await db.query(
    `INSERT INTO citoyens (uin, nom, prenom, telephone, email, verified, nationalite, did, wallet_actif, esignet_sub, photo_url)
     VALUES ($1, $2, $3, $4, $5, true, $7, $6, true, $8, $9)
     ON CONFLICT (uin) DO UPDATE
       -- Le registre fait autorité sur l'état civil : ce qu'il renvoie
       -- remplace ce que la plateforme avait retenu. L'inverse — garder
       -- l'ancienne valeur — figeait les comptes créés avant qu'il
       -- existe, avec leurs noms de remplissage.
       SET nom        = COALESCE($2, citoyens.nom),
           prenom     = COALESCE($3, citoyens.prenom),
           telephone  = COALESCE($4, citoyens.telephone),
           email      = COALESCE($5, citoyens.email),
           nationalite = COALESCE($7, citoyens.nationalite),
           verified   = true,
           updated_at = NOW(),
           did        = COALESCE(citoyens.did, $6),
           -- Le pseudonyme est retenu à la première connexion e-Signet et
           -- ne bouge plus : c'est lui qui rendra le rattachement exact
           -- les fois suivantes, sans passer par le courriel.
           esignet_sub = COALESCE($8, citoyens.esignet_sub),
           -- Le portrait suit l'état civil : il vient du registre, qui fait
           -- autorité. On garde l'ancien s'il n'en renvoie pas — un citoyen
           -- connecté par un chemin qui n'expose pas le portrait ne doit pas
           -- perdre celui qu'il avait.
           photo_url  = COALESCE($9, citoyens.photo_url)
     RETURNING id, uin, nom, prenom, telephone, email, nationalite, did, photo_url`,
    [uin, identity.name, identity.firstName, identity.phone, identity.email, did,
     nationalite, esignetSub, identity.photo || null]
  );

  const citoyen = rows[0];

  // Initialiser le wallet SSI (idempotent)
  await _initWallet(citoyen.id, citoyen);

  // Journaliser l'accès (traçabilité SSI)
  await db.query(
    `INSERT INTO historique_acces
       (citoyen_id, service_code, service_nom, donnees_accedees, contexte)
     VALUES ($1, 'MOSIP', 'Registre Biométrique National',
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

    const { token, citoyen } = await _creerSessionCitoyen(uin, identity, 'Authentification via OTP');
    return res.json({ success: true, token, citoyen });
  } catch (err) {
    console.error('[validateOtp]', err.message);
    if (err.message === 'COMPTE_DESACTIVE') {
      return res.status(403).json({
        success: false,
        message: 'Votre compte a été désactivé. Contactez l\'administration du guichet.',
      });
    }
    if (err.message.includes('OTP incorrect') || err.message.includes('vérification échouée')) {
      return res.status(401).json({ success: false, message: err.message });
    }
    // Un identifiant que le registre ne connaît pas n'est pas une panne du
    // serveur : c'est une saisie à corriger, et le message doit le dire.
    if (err.message.includes('invalid_individual_id')) {
      return res.status(404).json({
        success: false,
        message: 'Aucun citoyen enrôlé sous cet identifiant. Vérifiez votre saisie.',
      });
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

    const { token, citoyen } = await _creerSessionCitoyen(uin, identity, 'Authentification biométrique (empreinte)');
    return res.json({ success: true, token, citoyen, methode: 'biometrie' });
  } catch (err) {
    console.error('[validateBiometric]', err.message);
    if (err.message === 'COMPTE_DESACTIVE') {
      return res.status(403).json({
        success: false,
        message: 'Votre compte a été désactivé. Contactez l\'administration du guichet.',
      });
    }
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
      // La plateforme ne délivre plus d'identifiant national.
      //
      // Elle en fabriquait un ici, tiré au hasard, et créait le citoyen dans
      // la foulée. Depuis que le registre national existe, deux autorités
      // délivraient donc des identifiants sans se concerter : un citoyen
      // validé de ce côté obtenait un numéro que le registre ignorait, et
      // se voyait refuser l'authentification avec « invalid_individual_id ».
      //
      // Valider une pré-inscription, c'est désormais **convoquer** : le
      // dossier est reconnu recevable, et l'identité sera établie au centre
      // d'enrôlement, après capture biométrique et déduplication. Le compte
      // sur la plateforme se créera de lui-même à la première connexion.
      const p = existing[0];

      await db.query(
        `UPDATE pre_inscriptions
         SET statut = 'VALIDE', agent_id = $1, traite_le = NOW()
         WHERE id = $2`,
        [agent_id, id]
      );

      return res.json({
        success: true,
        message: 'Dossier recevable. Le citoyen est convoqué au centre '
               + "d'enrôlement pour la capture biométrique - l'identifiant "
               + 'national y sera délivré après déduplication.',
        uin: null,
        etape_suivante: 'ENROLEMENT_BIOMETRIQUE',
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

// ── LISTE DES CITOYENS (admin) ────────────────────────────────
// Lecture seule, par UIN : le guichet ne gère pas l'identité (elle vient
// du registre national), seulement l'accès à cette application.
exports.listerCitoyens = async (req, res) => {
  const { uin, actif } = req.query;
  const conditions = [];
  const params     = [];

  if (uin) {
    params.push(`%${uin}%`);
    conditions.push(`uin ILIKE $${params.length}`);
  }
  if (actif !== undefined) {
    params.push(actif === 'true');
    conditions.push(`actif = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const { rows } = await db.query(
      `SELECT id, uin, nom, prenom, telephone, email, actif, verified, created_at
       FROM citoyens
       ${where}
       ORDER BY created_at DESC
       LIMIT 200`,
      params
    );
    return res.json({ success: true, citoyens: rows });
  } catch (err) {
    console.error('[listerCitoyens]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── ACTIVER / DÉSACTIVER UN COMPTE CITOYEN (admin) ────────────
// Ne touche qu'à l'accès au portail : l'identité du citoyen, elle, reste
// celle que délivre le registre national, hors de portée du guichet.
exports.toggleStatutCitoyen = async (req, res) => {
  const { uin } = req.params;

  try {
    const { rows } = await db.query(
      `UPDATE citoyens
       SET actif = NOT actif
       WHERE uin = $1
       RETURNING id, uin, nom, prenom, actif`,
      [uin]
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Citoyen introuvable' });
    }
    const citoyen = rows[0];
    return res.json({
      success: true,
      citoyen,
      message: citoyen.actif ? 'Compte réactivé' : 'Compte désactivé',
    });
  } catch (err) {
    console.error('[toggleStatutCitoyen]', err.message);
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
  // On répond avec l'adresse par laquelle le demandeur nous a joints : un
  // téléphone sur le réseau local et un conteneur Docker n'atteignent pas
  // la plateforme par le même nom, et leur annoncer le même en condamnerait
  // forcément un.
  // L'adresse annoncée est celle par laquelle l'appelant nous a joints —
  // schéma compris, car les portefeuilles exigent HTTPS. Un appelant
  // interne, lui, retrouve l'adresse d'origine.
  // Même adresse que celle annoncée dans l'offre : l'émetteur déclaré doit
  // être exactement celui que le portefeuille interrogera, sans quoi il
  // considère les métadonnées comme étrangères à l'offre reçue.
  return res.json(oid4vciService.metadonnees(oid4vciService.baseMobile(req)));
};

// ── OpenID4VCI mobile — MÉTADONNÉES DU SERVEUR D'AUTORISATION ─
// Distinct du relais e-Signet : celui-ci ne délivre pas de jeton contre un
// code pré-autorisé. Les séparer évite de toucher le parcours d'Inji Web.
exports.oid4vciAuthServerMobile = (req, res) => {
  return res.json(oid4vciService.metadonneesServeurMobile(req));
};

// ── OpenID4VCI mobile — OFFRE À SCANNER ──────────────────────
// Le citoyen est connecté : il demande une offre depuis son espace, et le
// QR la porte. Le code pré-autorisé est à usage unique et de courte durée,
// car un QR se photographie par-dessus l'épaule.
exports.offreCredentialMobile = async (req, res) => {
  if (!oid4vciService.estActif()) {
    return res.status(503).json({ success: false, message: 'Émetteur non configuré' });
  }
  try {
    // L'offre peut porter N'IMPORTE LEQUEL des documents du citoyen, pas
    // seulement son attestation d'identité. Un acte de naissance se range
    // dans un portefeuille comme le reste — et c'est même son intérêt : le
    // citoyen le présente sans avoir à retrouver un PDF.
    let document = null;
    if (req.query.document) {
      const { rows } = await db.query(
        `SELECT id, type_vc FROM verifiable_credentials
          WHERE id = $1 AND citoyen_id = $2 AND revoque_le IS NULL`,
        [req.query.document, req.user.id]);
      if (!rows.length) {
        return res.status(404).json({ success: false,
          message: 'Document introuvable, ou révoqué' });
      }
      document = rows[0];
    }

    const code = crypto.randomBytes(24).toString('base64url');
    await redis.setEx(`oid4vci_pre:${code}`, 300, JSON.stringify({
      citoyen: String(req.user.id),
      document: document?.id || null,
    }));

    const { offre, uri } = oid4vciService.construireOffre(code, req, document?.type_vc);

    let qr = null;
    try {
      const { toDataURL } = require('qrcode');
      // Correction de niveau M : l'offre est longue, et un QR trop dense
      // devient illisible à l'écran. Le niveau L rendrait le code plus
      // clair mais moins tolérant aux reflets d'un écran photographié.
      qr = await toDataURL(uri, { errorCorrectionLevel: 'M', margin: 1, width: 360 });
    } catch (err) {
      console.error('[offreCredentialMobile] QR indisponible :', err.message);
    }

    return res.json({ success: true, uri, offre, qr, expire_dans: 300 });
  } catch (err) {
    console.error('[offreCredentialMobile]', err.message);
    return res.status(500).json({ success: false, message: 'Offre indisponible' });
  }
};

// ── OpenID4VCI mobile — ÉCHANGE DU CODE CONTRE UN JETON ──────
exports.jetonPreAutorise = async (req, res) => {
  const grant = req.body?.grant_type;
  const code  = req.body?.['pre-authorized_code'];

  if (grant !== oid4vciService.GRANT_PRE_AUTORISE) {
    return res.status(400).json({ error: 'unsupported_grant_type' });
  }
  if (!code) {
    return res.status(400).json({ error: 'invalid_request' });
  }

  try {
    const brut = await redis.get(`oid4vci_pre:${code}`);
    if (!brut) {
      return res.status(400).json({ error: 'invalid_grant',
        error_description: 'Code inconnu ou expiré' });
    }
    // Les codes émis avant que l'offre puisse porter un document ne
    // contiennent qu'un identifiant de citoyen : on les accepte encore.
    let choix;
    try { choix = JSON.parse(brut); } catch { choix = { citoyen: brut, document: null }; }
    // À usage unique : un code qui resservirait laisserait un QR
    // photographié valoir indéfiniment.
    await redis.del(`oid4vci_pre:${code}`);

    // Le grain voyage DANS le jeton d'accès plutôt que dans un stockage à
    // part : le jeton est déjà signé par nous, donc le grain qu'il porte
    // n'est pas falsifiable, et il n'y a rien à expirer séparément.
    const c_nonce = crypto.randomBytes(16).toString('base64url');
    const access_token = jwt.sign(
      { id: choix.citoyen, document: choix.document, portee: 'oid4vci', c_nonce },
      process.env.JWT_SECRET,
      { expiresIn: '5m' }
    );
    // Le « c_nonce » est le grain que le portefeuille doit inclure dans sa
    // preuve de possession : il lie cette preuve à CET échange, et empêche
    // qu'une preuve interceptée serve une seconde fois. Son absence faisait
    // renoncer certains portefeuilles avant même de demander l'attestation.
    return res.json({
      access_token,
      token_type: 'bearer',
      expires_in: 300,
      c_nonce,
      c_nonce_expires_in: 300,
    });
  } catch (err) {
    console.error('[jetonPreAutorise]', err.message);
    return res.status(500).json({ error: 'server_error' });
  }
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
    // 1. Deux sortes de jeton arrivent ici, selon le portefeuille.
    //
    //    Un portefeuille de bureau (Inji Web) présente un jeton d'e-Signet :
    //    on vérifie sa signature contre les clés publiées par e-Signet. On ne
    //    peut PAS interroger « userinfo » — ce jeton porte un périmètre de
    //    credential, non « openid », et se ferait refuser par un 401.
    //
    //    Un portefeuille mobile présente le jeton que nous avons nous-mêmes
    //    délivré contre un code pré-autorisé. Il désigne directement le
    //    citoyen, sans passer par un pseudonyme : c'est nous qui l'avons
    //    émis, à un citoyen déjà authentifié.
    let citoyenParJetonLocal = null;
    let documentDemande = null;
    let nonceAttendu = null;
    try {
      const charge = jwt.verify(jeton, process.env.JWT_SECRET);
      if (charge.portee === 'oid4vci' && charge.id) {
        citoyenParJetonLocal = charge.id;
        documentDemande = charge.document || null;
        // Le grain que nous avons remis avec ce jeton. La preuve devra le
        // porter : c'est ce qui la rattache à CET échange.
        nonceAttendu = charge.c_nonce || null;
      }
    } catch { /* pas un jeton local : ce sera un jeton e-Signet */ }

    const sub = citoyenParJetonLocal ? null : await oid4vciService.sujetDuJeton(jeton);

    // 2. Quel citoyen ? Le pseudonyme reçu est celui que la plateforme
    //    enregistre lors d'une connexion e-Signet, le portefeuille déclarant
    //    le même partenaire.
    //
    //    On le cherche dans la colonne prévue pour lui. La forme historique
    //    « ESIGNET-<sub> » comme identifiant reste acceptée en second : elle
    //    désigne les comptes ouverts avant que le pseudonyme ait sa colonne,
    //    et qui n'ont pas d'autre identifiant national.
    //
    //    Sans ce premier critère, un citoyen réellement enrôlé — dont
    //    l'identifiant vient du registre et non du pseudonyme — n'était
    //    trouvé par aucun des deux, et son portefeuille se voyait refuser
    //    l'attestation de sa propre identité.
    const champs = `c.id, c.uin, c.nom, c.prenom, c.nationalite, c.did, c.photo_url,
                    v.index_statut, v.revoque_le`;
    const jointure = `citoyens c
       LEFT JOIN verifiable_credentials v
              ON v.citoyen_id = c.id AND v.type_vc = 'IDENTITE_NATIONALE'`;

    const { rows } = citoyenParJetonLocal
      ? await db.query(`SELECT ${champs} FROM ${jointure} WHERE c.id = $1`,
                       [citoyenParJetonLocal])
      : await db.query(
          `SELECT ${champs} FROM ${jointure}
            WHERE c.esignet_sub = $1 OR c.uin = $2
            ORDER BY (c.esignet_sub = $1) DESC LIMIT 1`,
          [sub, oid4vciService.uinDepuisPseudonyme(sub)]
        );

    if (!rows.length) {
      return res.status(400).json({ error: 'credential_request_denied',
        error_description: 'Aucun citoyen ne correspond à ce jeton' });
    }
    const citoyen = rows[0];

    // Délivrer une copie neuve d'une attestation révoquée n'aurait aucun
    // sens : elle naîtrait invalide, et le porteur ne le saurait qu'au
    // premier contrôle.
    //
    // Ce contrôle ne vaut que pour l'attestation d'IDENTITÉ. Quand un
    // document précis est demandé, c'est son propre état qui compte : une
    // carte d'identité retirée n'empêche pas de porter son acte de
    // naissance dans un portefeuille.
    if (!documentDemande && citoyen.revoque_le) {
      return res.status(400).json({ error: 'credential_request_denied',
        error_description: 'Cette attestation a été révoquée' });
    }

    // 3. La preuve de possession lie le credential à la clé du portefeuille.
    //    Sa signature est vérifiée : sans cela, présenter la clé publique
    //    d'autrui suffisait à se faire délivrer une attestation liée à une
    //    clé qu'on ne détient pas.
    let sujetDid;
    try {
      sujetDid = await oid4vciService.verifierPreuve(req.body?.proof, {
        nonceAttendu,
        // Exactement l'adresse annoncée comme émetteur à CE demandeur : le
        // portefeuille adresse sa preuve à ce qu'il a lu dans les
        // métadonnées, et rien d'autre.
        audience: oid4vciService.baseMobile(req),
      });
    } catch (err) {
      return res.status(400).json({ error: 'invalid_proof',
        error_description: err.message });
    }

    // 4. Émission par Veramo — même clé, même contexte que l'export citoyen.
    //
    // Deux enveloppes de signature, selon ce que le portefeuille demande.
    // Le JSON-LD est celui de l'écosystème MOSIP ; le JWT est plus
    // largement supporté, notamment par les portefeuilles européens. Le
    // contenu et l'émetteur sont les mêmes : seule l'enveloppe change.
    const formatDemande = req.body?.format
      || req.body?.credential_definition?.format || 'ldp_vc';

    // Un document précis a été demandé : on en délivre une copie liée à la
    // clé du portefeuille. Elle partage la POSITION de l'original dans la
    // liste d'état — révoquer l'acte doit invalider toutes ses copies, y
    // compris celle qui dort dans un téléphone.
    if (documentDemande) {
      const { rows: docs } = await db.query(
        `SELECT type_vc, attributs, index_statut, date_expiration, revoque_le,
                emetteur_did, vc_jwt
           FROM verifiable_credentials WHERE id = $1 AND citoyen_id = $2`,
        [documentDemande, citoyen.id]);
      if (!docs.length) {
        return res.status(400).json({ error: 'credential_request_denied',
          error_description: 'Document introuvable' });
      }
      if (docs[0].revoque_le) {
        return res.status(400).json({ error: 'credential_request_denied',
          error_description: 'Ce document a été révoqué' });
      }

      const d = docs[0];

      // Un document d'une autorité EXTERNE — l'acte de la mairie — se remet
      // tel qu'elle l'a signé. Le re-signer ici, comme les documents de
      // l'État, en ferait un document de l'État, à une position de la liste
      // de l'État : la mairie le révoquerait, et la copie du portefeuille
      // resterait valide. On perd le lien à la clé du téléphone ; on garde
      // ce qui compte davantage — l'autorité qui a signé est celle qui révoque.
      if (d.vc_jwt && d.emetteur_did && (await didsExternes()).includes(d.emetteur_did)) {
        await db.query(
          `INSERT INTO historique_acces (citoyen_id, service_code, service_nom, donnees_accedees, contexte)
           VALUES ($1, 'GUICHET_UNIQUE', 'Portefeuille numérique du citoyen', $2::jsonb, $3)`,
          [citoyen.id, JSON.stringify(Object.keys(d.attributs || {})),
           `Copie de ${d.type_vc} remise telle que signée par ${d.emetteur_did} (OpenID4VCI)`]);
        return res.json({ format: 'jwt_vc_json', credential: d.vc_jwt });
      }

      const annees = d.date_expiration
        ? Math.max(1, new Date(d.date_expiration).getFullYear() - new Date().getFullYear())
        : 100;

      const vcDoc = await ssiService.emettreCredential({
        sujetDid,
        type: d.type_vc,
        statut: d.index_statut != null
          ? statutService.blocStatut(oid4vciService.baseMobile(req), d.index_statut) : null,
        attributs: d.attributs,
        anneesValidite: annees,
        emetteurWeb: true,
      });

      await db.query(
        `INSERT INTO historique_acces (citoyen_id, service_code, service_nom, donnees_accedees, contexte)
         VALUES ($1, 'GUICHET_UNIQUE', 'Portefeuille numérique du citoyen', $2::jsonb, $3)`,
        [citoyen.id, JSON.stringify(Object.keys(d.attributs || {})),
         `Copie de ${d.type_vc} délivrée à un portefeuille (OpenID4VCI)`]);

      return res.json({ format: 'jwt_vc_json', credential: vcDoc.proof.jwt });
    }

    if (formatDemande === 'jwt_vc_json' || formatDemande === 'jwt_vc') {
      const vc = await ssiService.emettreCredential({
        sujetDid,
        type: oid4vciService.TYPE_VC,
        // Sa propre position dans la liste d'état : c'est ce qui rend
        // l'attestation révocable une fois partie chez le citoyen.
        statut: citoyen.index_statut != null
          ? statutService.blocStatut(oid4vciService.baseMobile(req), citoyen.index_statut)
          : null,
        attributs: {
          nom:         citoyen.nom,
          prenom:      citoyen.prenom,
          uin:         citoyen.uin,
          nationalite: citoyen.nationalite || 'Guinéenne',
          ...(citoyen.photo_url ? { face: citoyen.photo_url } : {}),
        },
      });
      await db.query(
        `INSERT INTO historique_acces (citoyen_id, service_code, service_nom, donnees_accedees, contexte)
         VALUES ($1, 'GUICHET_UNIQUE', 'Portefeuille numérique du citoyen', $2::jsonb, $3)`,
        [citoyen.id, JSON.stringify(['nom', 'prenom', 'uin', 'nationalite']),
         "Délivrance d'une attestation à un portefeuille (OpenID4VCI, format JWT)"]
      );
      return res.json({ format: 'jwt_vc_json', credential: vc.proof.jwt });
    }

    const credential = await ssiService.emettreCredentialJsonLd({
      sujetDid,
      attributs: {
        nom:         citoyen.nom,
        prenom:      citoyen.prenom,
        uin:         citoyen.uin,
        nationalite: citoyen.nationalite || 'Guinéenne',
        // « face » est le nom retenu par MOSIP pour le portrait dans un
        // credential d'identité : c'est celui que les portefeuilles de
        // l'écosystème — Inji au premier chef — savent afficher.
        ...(citoyen.photo_url ? { face: citoyen.photo_url } : {}),
      },
    });

    await db.query(
      `INSERT INTO historique_acces (citoyen_id, service_code, service_nom, donnees_accedees, contexte)
       VALUES ($1, 'GUICHET_UNIQUE', 'Portefeuille numérique du citoyen', $2::jsonb, $3)`,
      [citoyen.id, JSON.stringify(
         ['nom', 'prenom', 'uin', 'nationalite',
          ...(citoyen.photo_url ? ['portrait'] : [])]),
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
       VALUES ($1, 'GUICHET_UNIQUE', 'Guichet Unique - Export citoyen', $2::jsonb, $3)`,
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
              wallet_actif, verified, created_at, photo_url
       FROM citoyens WHERE id = $1`,
      [citoyen_id]
    );
    if (!profil.length) return res.status(404).json({ success: false, message: 'Profil introuvable' });

    // La date et le lieu de naissance ne sont pas dans `citoyens` — ils
    // n'y ont jamais été recopiés, voir la règle de ce projet : le
    // registre national est la seule source de l'état civil. Un citoyen
    // déjà enrôlé les a forcément ; un registre momentanément injoignable
    // ne doit pas faire échouer tout le portefeuille, le citoyen les
    // saisira alors lui-même comme avant.
    const identite = await registreService.identiteParUin(profil[0].uin).catch(() => null);
    if (identite) {
      profil[0].date_naissance = identite.date_naissance;
      profil[0].lieu_naissance = identite.lieu_naissance;
    }

    // Verifiable Credentials — DISTINCT ON type_vc pour éliminer les doublons éventuels
    const { rows: credentials } = await db.query(
      // Seule l'attestation d'IDENTITÉ figure ici. Les actes délivrés par
      // les ministères — naissance, passeport, permis — appartiennent à
      // « Mes Demandes », là où le citoyen est allé les chercher. Les
      // empiler dans l'onglet d'identité mélangeait deux choses : ce qu'on
      // EST, et ce qu'on a DEMANDÉ.
      `SELECT DISTINCT ON (type_vc)
              id, type_vc, emetteur, attributs,
              date_emission, date_expiration, statut, signature,
              vc_jwt, emetteur_did
       FROM verifiable_credentials
       WHERE citoyen_id = $1 AND statut = 'ACTIF'
         AND type_vc = 'IDENTITE_NATIONALE'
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
               + 'pour instruire vos démarches - veuillez autoriser au minimum '
               + "le champ « Nom complet » sur l'écran de consentement e-Signet.",
      });
    }

    // e-Signet renvoie un identifiant pseudonymisé (« sub »), pas l'UIN —
    // et c'est le but : la plateforme n'apprend pas l'identifiant national
    // par ce chemin. Reste à retrouver le bon citoyen sans lui.
    //
    // Le pseudonyme est stable pour un citoyen donné face à ce partenaire.
    // Une fois retenu, il suffit : c'est un rattachement exact.
    let uin = null;
    const { rows: parSub } = await db.query(
      'SELECT uin FROM citoyens WHERE esignet_sub = $1', [identity.sub]
    );
    uin = parSub[0]?.uin || null;

    // Première connexion : le pseudonyme n'est encore rattaché à personne.
    // On tente le courriel ou le téléphone, mais SEULEMENT s'ils ne
    // désignent qu'une seule ligne. Un courriel n'est pas un identifiant :
    // une famille en partage un, et des essais successifs en laissent
    // plusieurs. Choisir au hasard parmi eux, c'est attacher la session
    // au mauvais citoyen — donc lui montrer l'UIN d'un autre.
    if (!uin && (identity.email || identity.phone)) {
      const { rows } = await db.query(
        `SELECT uin FROM citoyens WHERE ($1::text IS NOT NULL AND email = $1)
                                     OR ($2::text IS NOT NULL AND telephone = $2)`,
        [identity.email, identity.phone]
      );
      if (rows.length === 1) {
        uin = rows[0].uin;
      } else if (rows.length > 1) {
        console.warn('[esignetCallback] rattachement ambigu :',
                     rows.length, 'citoyens partagent ce contact —',
                     'création d’un compte propre au pseudonyme');
      }
    }

    // Ni pseudonyme connu, ni contact non ambigu : on ouvre un compte
    // identifié par le pseudonyme lui-même, plutôt que de deviner.
    if (!uin) uin = `ESIGNET-${identity.sub}`.slice(0, 20);

    const { token, citoyen } = await _creerSessionCitoyen(
      uin, identity, 'Authentification via e-Signet (OIDC)', identity.sub
    );

    return res.json({ success: true, token, citoyen, methode: 'esignet' });
  } catch (err) {
    if (err.message === 'COMPTE_DESACTIVE') {
      return res.status(403).json({
        success: false,
        message: 'Votre compte a été désactivé. Contactez l\'administration du guichet.',
      });
    }
    const detail = err.response?.data ? JSON.stringify(err.response.data).slice(0, 300) : err.message;
    console.error('[esignetCallback]', detail);
    return res.status(401).json({
      success: false,
      message: 'Authentification e-Signet échouée',
      detail,
    });
  }
};




// ── ÉMISSION D'UN DOCUMENT ADMINISTRATIF SIGNÉ ───────────────
// Appelé par le service des demandes au moment où un agent valide un
// dossier. La signature vit ici — c'est le seul service qui détient la clé
// de l'État — et l'appel est donc de service à service, jamais d'un
// citoyen.
//
// Le PDF continue d'exister à côté. Il se présente à un guichet, se range,
// se lit sans outil. Ce que l'attestation ajoute, c'est de pouvoir être
// vérifiée sans appeler l'administration qui l'a délivrée.
exports.emettreDocument = async (req, res) => {
  const secret = process.env.SERVICE_SECRET;
  if (!secret || req.headers['x-service-secret'] !== secret) {
    return res.status(401).json({ success: false, message: 'Appel de service non authentifié' });
  }

  const { uin, code_service, numero_suivi, dossier = {}, delivre_par = null } = req.body || {};
  const modele = documentsService.modele(code_service);
  if (!modele) {
    return res.status(400).json({ success: false,
      message: `Aucun modèle d'attestation pour le service ${code_service}` });
  }

  // Un document d'une autorité externe ne se signe pas ici : depuis le lot 4,
  // l'acte de naissance est signé par la mairie, qui détient seule sa clé.
  // Le guichet le lui transmet (lot 5) au lieu de le produire.
  const codeAutoriteDemande = modele.autorite || 'ETAT';
  if (ssiService.AUTORITES[codeAutoriteDemande]?.externe) {
    return res.status(409).json({ success: false,
      message: `${modele.titre || modele.libelle} : délivré par ${ssiService.AUTORITES[codeAutoriteDemande].libelle}, `
             + 'et non par le guichet' });
  }

  try {
    const { rows } = await db.query(
      `SELECT id, uin, nom, prenom, nationalite, adresse, photo_url, did
         FROM citoyens WHERE uin = $1`, [uin]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Citoyen introuvable' });
    }
    const citoyen = rows[0];

    // Le sujet est le DID du citoyen tel que la plateforme le connaît. Quand
    // il emportera ce document dans son portefeuille, une copie liée à la
    // clé de son téléphone lui sera délivrée — celle-ci sert d'original.
    const sujetDid = citoyen.did || await ssiService.creerDidCitoyen(citoyen.uin);

    // Les mentions d'état civil — filiation, lieu détaillé, numéro d'acte —
    // sont demandées au registre, qui en est l'autorité. Son indisponibilité
    // n'empêche pas d'émettre les documents qui n'en ont pas besoin ; elle
    // empêche en revanche d'émettre un acte de naissance, car ce serait un
    // extrait d'identité portant un titre qu'il ne mérite pas.
    let registre = null;
    if (modele.filiation) {
      try {
        registre = await registreService.identiteParUin(uin);
      } catch (err) {
        console.error('[document] registre injoignable :', err.message);
      }
      const filiation = registre?.filiation || [];
      if (!filiation.some((p) => p.role === 'PERE' || p.role === 'MERE')) {
        return res.status(409).json({ success: false,
          message: "Filiation absente au registre : un acte de naissance ne "
                 + "peut être délivré sans père ni mère." });
      }
    }

    const attributs = documentsService.composerAttributs(code_service, {
      citoyen,
      registre,
      // L'agent qui délivre. Ce point n'est joignable qu'avec le secret de
      // service : seul le service des demandes, qui tient l'agent de sa
      // session, peut le renseigner — un citoyen ne peut pas se faire
      // délivrer un document « signé » par l'agent de son choix.
      delivrePar: delivre_par,
      dossier: { ...dossier,
                 numero_document: dossier.numero_document
                   || documentsService.numeroDocument(code_service, numero_suivi) },
    });

    // Chaque document reçoit SA position dans la liste d'état : un permis
    // retiré ne doit pas emporter le certificat de naissance.
    const { rows: pos } = await db.query("SELECT nextval('seq_index_statut') AS n");
    const position = Number(pos[0].n);
    const base = oid4vciService.baseMobile(req);

    // Qui signe ? L'état civil relève de la commune, les titres nationaux de
    // l'État. Le document part donc vers la liste d'état de SON autorité :
    // une mairie ne révoque pas un passeport.
    const codeAutorite = modele.autorite || 'ETAT';
    const autorite     = ssiService.AUTORITES[codeAutorite];
    const bloc = statutService.blocStatut(base, position, autorite.cheminStatut);

    const vc = await ssiService.emettreCredential({
      sujetDid,
      type: modele.type,
      statut: bloc,
      attributs,
      autorite: codeAutorite,
      // Zéro année signifie « sans expiration » : un acte de naissance ne
      // périme pas, une attestation de résidence si.
      anneesValidite: modele.annees || 100,
      // Signé sous le DID publié de l'État : un document que la banque ou
      // l'employeur doit vérifier ne peut pas venir d'une clé anonyme.
      emetteurWeb: true,
    });

    const signature = `EdDSA:${vc.proof.jwt.slice(-40)}`;
    const expiration = modele.annees
      ? `NOW() + INTERVAL '${modele.annees} years'` : 'NULL';

    // Le jumeau JSON-LD, à la même position : un seul document, deux formats.
    // C'est lui qui ira dans le code QR imprimé, parce que c'est le seul que
    // lise Inji Verify. Son échec ne bloque pas la délivrance — le JWT est
    // complet à lui seul — mais il est signalé : un champ absent du
    // vocabulaire est un champ qu'aucune signature JSON-LD ne couvrirait.
    let vcJsonLd = null;
    try {
      vcJsonLd = await ssiService.emettreDocumentJsonLd({
        sujetDid, type: modele.type, attributs,
        statut: bloc,
        anneesValidite: modele.annees || 100,
        autorite: codeAutorite,
      });
    } catch (err) {
      console.error(`[document] jumeau JSON-LD non émis (${modele.type}) :`, err.message);
    }

    const { rows: cree } = await db.query(
      `INSERT INTO verifiable_credentials
         (citoyen_id, type_vc, emetteur, attributs, date_expiration,
          statut, signature, vc_jwt, emetteur_did, index_statut, vc_jsonld)
       VALUES ($1, $2, $3, $4::jsonb, ${expiration}, 'ACTIF', $5, $6, $7, $8, $9::jsonb)
       RETURNING id, date_emission`,
      // L'émetteur inscrit est l'AUTORITÉ qui signe, non le ministère qui a
      // instruit le dossier : c'est elle qu'un vérificateur retrouvera dans
      // le document, et elle seule qui pourra le révoquer.
      [citoyen.id, modele.type, autorite.libelle,
       JSON.stringify(attributs), signature, vc.proof.jwt,
       await ssiService.didEmetteurWeb(codeAutorite), position,
       vcJsonLd ? JSON.stringify(vcJsonLd) : null]);

    console.log(`[document] ${modele.type} délivré à ${uin} — position ${position}`
              + ` — signé par ${autorite.libelle}`);

    return res.json({
      success: true,
      credential_id: cree[0].id,
      type: modele.type,
      // Le titre du document tel qu'il s'imprime, qui n'est pas l'intitulé
      // administratif du service.
      titre: modele.titre || modele.libelle,
      position,
      numero_document: attributs.numero_document || null,
    });
  } catch (err) {
    console.error('[emettreDocument]', err.message);
    return res.status(500).json({ success: false, message: "Émission impossible" });
  }
};

// ── VÉRIFIER UN DOCUMENT REMIS PAR UNE AUTORITÉ PARTENAIRE ──────
// Le message qui porte le document est authentifié (HMAC) : il vient bien
// du partenaire. Cela ne dit RIEN du document lui-même. Une clé de
// partenariat volée permettrait sinon de remettre n'importe quel document,
// et le guichet le servirait au citoyen comme un document officiel. La clé
// de service prouve qui parle ; seule la signature du document prouve ce
// qui a été délivré.
//
// Contrôles, tous nécessaires :
//   • la signature JSON-LD et celle du JWT sont valides ;
//   • leur émetteur est CE partenaire — et non une clé quelconque, même valide ;
//   • les deux formats disent la même chose, à la même position ;
//   • le document est d'un type que ce partenaire délivre, et porte sur la
//     personne attendue (UIN) ;
//   • il n'est pas déjà révoqué.
// Le DID et les types attendus viennent du registre des partenaires
// (demandes-service), appelant authentifié par SERVICE_SECRET.
async function verifierDocumentPartenaire({ ld, jwt, uin_attendu, index_statut, didAttendu, typesAttendus }) {
  const raisons = [];
  const emetteur = (vc) => (typeof vc?.issuer === 'object' ? vc.issuer?.id : vc?.issuer);

  if (!ld || typeof ld !== 'object' || typeof jwt !== 'string') {
    return { valide: false, raisons: ['document absent ou incomplet (JSON-LD et JWT attendus)'] };
  }
  const [rLd, rJwt] = await Promise.all([
    ssiService.verifierCredential(ld).catch((e) => ({ verifie: false, erreur: e.message })),
    ssiService.verifierCredential(jwt).catch((e) => ({ verifie: false, erreur: e.message })),
  ]);
  if (!rLd.verifie) raisons.push('signature JSON-LD invalide');
  if (!rJwt.verifie) raisons.push('signature JWT invalide');

  const charge = (() => { try { return JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString()).vc || {}; } catch { return {}; } })();
  if (emetteur(ld) !== didAttendu) raisons.push(`émetteur JSON-LD inattendu : ${emetteur(ld)}`);
  const issJwt = (() => { try { return JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString()).iss; } catch { return null; } })();
  if (issJwt !== didAttendu) raisons.push(`émetteur JWT inattendu : ${issJwt}`);

  const sujetLd = ld.credentialSubject || {};
  // Un type que ce partenaire ne délivre pas reste refusé, même bien signé.
  if (!(typesAttendus || []).some((t) => (ld.type || []).includes(t))) {
    raisons.push('type de document inattendu pour ce partenaire');
  }
  // Un acte de mariage ne porte pas un seul UIN à sa racine (comme la
  // naissance ou le décès) mais deux, un par conjoint : la demande attend
  // l'UIN de l'AUTRE conjoint (uin_concerne), qui peut être soit l'époux
  // soit l'épouse selon qui a déposé — il suffit qu'il figure dans l'un
  // des deux. Pour tout autre document, l'UIN est à la racine : celui d'un
  // parent, mentionné plus bas, ne suffit pas.
  const estMariage = (ld.type || []).includes('ActeMariage');
  if (uin_attendu) {
    const correspond = estMariage
      ? sujetLd.epoux?.uin === uin_attendu || sujetLd.epouse?.uin === uin_attendu
      : sujetLd.uin === uin_attendu;
    if (!correspond) raisons.push('le document ne porte pas sur la personne concernée par la demande');
  }
  // Comparaison indépendante de l'ordre des champs : les deux formats
  // sérialisent le même contenu dans un ordre qui leur est propre.
  const canon = (v) => (Array.isArray(v) ? `[${v.map(canon).join(',')}]`
    : v && typeof v === 'object'
      ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`
      : JSON.stringify(v));
  if (canon(sujetLd) !== canon(charge.credentialSubject || {})) {
    raisons.push('le JSON-LD et le JWT ne disent pas la même chose');
  }
  const pos = ld.credentialStatus?.statusListIndex;
  if (pos == null || String(pos) !== String(charge.credentialStatus?.statusListIndex)
      || (index_statut != null && String(pos) !== String(index_statut))) {
    raisons.push('position de révocation incohérente');
  }
  if (rLd.revocation === 'revoquee') raisons.push('document déjà révoqué');

  return { valide: raisons.length === 0, raisons, emetteur: didAttendu,
           revocation: rLd.revocation, attributs: sujetLd };
}

const appelDeServiceAuthentifie = (req) => {
  const secret = process.env.SERVICE_SECRET;
  return Boolean(secret) && req.headers['x-service-secret'] === secret;
};

exports.verifierActePartenaire = async (req, res) => {
  if (!appelDeServiceAuthentifie(req)) {
    return res.status(401).json({ success: false, message: 'Appel de service non authentifié' });
  }
  const { vc_jsonld: ld, vc_jwt: jwt, uin_attendu, index_statut, did_attendu, types_attendus } = req.body || {};
  if (typeof did_attendu !== 'string' || !did_attendu.startsWith('did:')
      || !Array.isArray(types_attendus) || !types_attendus.length) {
    return res.status(400).json({ success: false, message: 'DID et types attendus requis' });
  }
  try {
    const r = await verifierDocumentPartenaire({ ld, jwt, uin_attendu, index_statut,
                                                 didAttendu: did_attendu, typesAttendus: types_attendus });
    return res.json({ success: true, ...r });
  } catch (err) {
    console.error('[verifierActePartenaire]', err.message);
    return res.status(500).json({ success: false, message: 'Vérification impossible' });
  }
};

// Les deux adresses d'avant le registre : la mairie et le centre SIGPC,
// avec leurs DID et leurs types d'aujourd'hui.
const verifierAutorite = (code, types) => async (req, res) => {
  if (!appelDeServiceAuthentifie(req)) {
    return res.status(401).json({ success: false, message: 'Appel de service non authentifié' });
  }
  const { vc_jsonld: ld, vc_jwt: jwt, uin_attendu, index_statut } = req.body || {};
  try {
    const didAttendu = await ssiService.didEmetteurWeb(code);
    const r = await verifierDocumentPartenaire({ ld, jwt, uin_attendu, index_statut, didAttendu, typesAttendus: types });
    return res.json({ success: true, ...r });
  } catch (err) {
    console.error(`[verifierActe ${code}]`, err.message);
    return res.status(500).json({ success: false, message: 'Vérification impossible' });
  }
};
exports.verifierActeMairie = verifierAutorite('MAIRIE', ['ActeNaissance', 'ActeDeces', 'ActeMariage', 'AttestationResidence']);
exports.verifierActeTransport = verifierAutorite('TRANSPORT', ['PermisConduire']);

// ── RÉVOCATION — la liste d'état publiée ─────────────────────
// On ne reprend pas une attestation détenue par un citoyen : on publie son
// état, et le vérificateur vient le lire. Ce document est donc PUBLIC, et
// doit le rester — un vérificateur n'a pas de compte chez nous.
//
// Une liste par AUTORITÉ, et non une seule pour tous. Deux raisons :
//
//   Une liste unique signée par l'État ferait dépendre la révocation des
//   actes communaux de la clé de l'État : la mairie ne pourrait pas retirer
//   un acte qu'elle a pourtant délivré.
//
//   Et un vérificateur qui lit la liste de la mairie doit y reconnaître la
//   signature de la mairie, pas celle d'un tiers — sans quoi rien ne
//   distingue l'autorité qui révoque de celle qui a émis.
//
// Les positions, elles, restent tirées d'une séquence commune : deux listes
// ne se recouvrent donc jamais, et un document ne change pas de position
// s'il change un jour d'autorité.
async function servirListe(req, res, code) {
  try {
    const didAutorite = await ssiService.didEmetteurWeb(code);

    // L'État reprend à son compte tout ce qui n'appartient pas à une autre
    // autorité : les attestations antérieures à la séparation, qui n'ont
    // pas de DID inscrit, et celles signées sous son nom « did:key » — le
    // même État sous un autre nom. Ne garder que le did:web effaçait des
    // révocations déjà prononcées : la liste repassait à zéro sur des
    // documents retirés, et le vérificateur les acceptait de nouveau.
    let rows;
    if (code === 'ETAT') {
      const autres = await didsRegistre();
      for (const c of Object.keys(ssiService.AUTORITES)) {
        if (c !== 'ETAT') autres.push(await ssiService.didEmetteurWeb(c));
      }
      ({ rows } = await db.query(
        `SELECT index_statut FROM verifiable_credentials
          WHERE revoque_le IS NOT NULL AND index_statut IS NOT NULL
            AND (emetteur_did IS NULL OR NOT (emetteur_did = ANY($1::text[])))`,
        [autres]
      ));
    } else {
      ({ rows } = await db.query(
        `SELECT index_statut FROM verifiable_credentials
          WHERE revoque_le IS NOT NULL AND index_statut IS NOT NULL
            AND emetteur_did = $1`,
        [didAutorite]
      ));
    }

    const encodee = statutService.encoderListe(rows.map((r) => r.index_statut));
    const base    = oid4vciService.baseMobile(req);
    const chemin  = ssiService.AUTORITES[code].cheminStatut;

    // La liste est elle-même une attestation signée : sans signature, un
    // intermédiaire pourrait remettre à zéro les bits qui le gênent, et la
    // révocation ne vaudrait rien.
    const credential = await ssiService.emettreListeStatut({
      base, sujet: statutService.sujetDeLaListe(base, encodee, chemin),
      autorite: code,
    });

    // Courte durée de cache : une révocation doit se propager en minutes,
    // pas en heures. Sans en-tête, certains vérificateurs garderaient une
    // liste périmée et accepteraient une attestation retirée.
    res.set('Cache-Control', 'public, max-age=300');
    return res.json(credential);
  } catch (err) {
    console.error(`[listeStatut ${code}]`, err.message);
    return res.status(500).json({ error: 'status_list_unavailable' });
  }
}

exports.listeStatut       = (req, res) => servirListe(req, res, 'ETAT');

// ── RÉVOCATION — le geste administratif ──────────────────────
//
// Ce que l'administrateur voit avant d'agir. Révoquer sans lister, c'est
// révoquer à l'aveugle : le geste porte sur des documents qu'un citoyen
// détient, et dont certains n'ont rien à voir avec le motif invoqué.
exports.listerAttestations = async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT v.id, v.type_vc, v.emetteur, v.emetteur_did, v.index_statut,
              v.date_emission, v.date_expiration,
              v.revoque_le, v.motif_revocation, v.revoque_par,
              c.prenom, c.nom, c.uin
         FROM verifiable_credentials v
         JOIN citoyens c ON c.id = v.citoyen_id
        WHERE c.uin = $1
        ORDER BY v.date_emission DESC`, [req.params.uin]);

    if (!rows.length) {
      return res.status(404).json({ success: false,
        message: 'Aucun citoyen ne porte cet identifiant, ou il ne détient aucune attestation' });
    }

    // Les actes d'une autorité externe — la mairie — se révoquent chez elle :
    // l'écran le dit au lieu de proposer un bouton que le serveur refuserait.
    const externes = await didsExternes();
    return res.json({
      success: true,
      titulaire: `${rows[0].prenom} ${rows[0].nom}`,
      uin: rows[0].uin,
      attestations: rows.map((r) => ({
        id: r.id, type: r.type_vc, emetteur: r.emetteur,
        autorite_externe: externes.includes(r.emetteur_did),
        position: r.index_statut,
        delivre_le: r.date_emission, expire_le: r.date_expiration,
        revoque: !!r.revoque_le, revoque_le: r.revoque_le,
        motif: r.motif_revocation, revoque_par: r.revoque_par,
      })),
    });
  } catch (err) {
    console.error('[listerAttestations]', err.message);
    return res.status(500).json({ success: false, message: 'Consultation impossible' });
  }
};

// Les DID des autorités externes — la mairie. Leurs actes se révoquent chez
// elles : le guichet ne signe pas leur liste, il ne peut donc pas y inscrire
// une révocation. Le tenter ici marquerait l'acte révoqué dans NOTRE base
// sans que rien ne change pour un vérificateur — une révocation fictive.
// Les DID des autorités inscrites au registre des partenaires (table
// `partenaires`, tenue par l'administrateur dans demandes-service — même
// base). Un partenaire raccordé n'est pas dans AUTORITES : sans ceci, le
// guichet prendrait ses documents pour les siens (révocation, liste d'état).
async function didsRegistre() {
  const { rows } = await db.query(
    `SELECT COALESCE(did, 'did:web:' || $1 || ':' || did_chemin) AS did FROM partenaires`,
    [ssiService.DID_WEB_DOMAINE]).catch(() => ({ rows: [] }));
  return rows.map((r) => r.did);
}

async function didsExternes() {
  const liste = [];
  for (const [code, a] of Object.entries(ssiService.AUTORITES)) {
    if (a.externe) liste.push(await ssiService.didEmetteurWeb(code));
  }
  return [...new Set([...liste, ...await didsRegistre()])];
}

async function refuserSiExterne(res, cible, externes) {
  if (!cible) return false;
  const { rows } = await db.query(
    'SELECT emetteur FROM verifiable_credentials WHERE id = $1::uuid AND emetteur_did = ANY($2::text[])',
    [cible, externes]);
  if (!rows.length) return false;
  res.status(409).json({ success: false,
    message: `Cet acte relève de ${rows[0].emetteur} : il se révoque et se rétablit chez elle, pas au guichet` });
  return true;
}

// Révoque une attestation précise, ou toutes celles du citoyen.
//
// Le ciblage n'est pas un raffinement : sans lui, corriger une date de
// naissance erronée sur un acte emportait aussi l'attestation d'identité du
// même citoyen, qui n'avait pourtant rien de fautif. Constaté, puis réparé.
exports.revoquerAttestation = async (req, res) => {
  const { uin } = req.params;
  const motif = String(req.body?.motif || '').trim();
  const cible = req.body?.credential_id || null;

  if (motif.length < 3) {
    return res.status(400).json({ success: false,
      message: 'Un motif est requis : une révocation sans raison inscrite '
             + 'ne se distingue pas d\'une erreur de manipulation.' });
  }

  try {
    const externes = await didsExternes();
    if (await refuserSiExterne(res, cible, externes)) return;
    const { rows } = await db.query(
      `UPDATE verifiable_credentials v
          SET revoque_le = NOW(), motif_revocation = $2, revoque_par = $3
         FROM citoyens c
        WHERE c.id = v.citoyen_id AND c.uin = $1 AND v.revoque_le IS NULL
          AND ($4::uuid IS NULL OR v.id = $4::uuid)
          AND (v.emetteur_did IS NULL OR NOT (v.emetteur_did = ANY($5::text[])))
      RETURNING v.index_statut, v.type_vc, c.prenom, c.nom`,
      [uin, motif, req.user?.email || req.user?.id || 'administrateur', cible, externes]
    );

    if (!rows.length) {
      return res.status(404).json({ success: false,
        message: cible ? 'Cette attestation est introuvable ou déjà révoquée'
                       : 'Aucune attestation active sous cet identifiant' });
    }

    const positions = rows.map((r) => r.index_statut);
    console.warn(`[revocation] ${uin} — positions ${positions.join(', ')} — ${motif}`);
    return res.json({ success: true,
                      positions,
                      position: positions[0],          // compatibilité
                      nombre: rows.length,
                      titulaire: `${rows[0].prenom} ${rows[0].nom}` });
  } catch (err) {
    console.error('[revoquerAttestation]', err.message);
    return res.status(500).json({ success: false, message: 'Révocation impossible' });
  }
};

// Le rétablissement existe parce que la révocation est un geste humain, et
// qu'un geste humain se trompe. Il est journalisé comme la révocation.
//
// Il ne ressuscite rien de magique : le bit repasse à 0 dans la liste d'état
// publiée, et l'attestation redevient acceptable. C'est possible précisément
// parce que la révocation n'efface pas l'attestation, elle la marque.
exports.retablirAttestation = async (req, res) => {
  const cible = req.body?.credential_id || req.query?.credential_id || null;
  try {
    const externes = await didsExternes();
    if (await refuserSiExterne(res, cible, externes)) return;
    const { rows } = await db.query(
      `UPDATE verifiable_credentials v
          SET revoque_le = NULL, motif_revocation = NULL, revoque_par = NULL
         FROM citoyens c
        WHERE c.id = v.citoyen_id AND c.uin = $1 AND v.revoque_le IS NOT NULL
          AND ($2::uuid IS NULL OR v.id = $2::uuid)
          AND (v.emetteur_did IS NULL OR NOT (v.emetteur_did = ANY($3::text[])))
      RETURNING v.index_statut`,
      [req.params.uin, cible, externes]
    );
    if (!rows.length) {
      return res.status(404).json({ success: false,
        message: cible ? 'Cette attestation est introuvable ou déjà active'
                       : 'Aucune attestation révoquée sous cet identifiant' });
    }
    const positions = rows.map((r) => r.index_statut);
    console.warn(`[revocation] rétablissement ${req.params.uin} — positions ${positions.join(', ')}`);
    return res.json({ success: true, positions, position: positions[0],
                      nombre: rows.length });
  } catch (err) {
    console.error('[retablirAttestation]', err.message);
    return res.status(500).json({ success: false, message: 'Rétablissement impossible' });
  }
};

// Ouvre une session citoyen à partir d'une présentation vérifiée.
async function _ouvrirSessionDepuisPresentation(verdict) {
  const uin = verdict.attributs?.uin;
  if (!uin) return null;

  const { rows } = await db.query(
    `SELECT id, uin, nom, prenom, telephone, email, nationalite, did, photo_url, actif
       FROM citoyens WHERE uin = $1`, [uin]);
  if (!rows.length) return null;
  const citoyen = rows[0];
  if (citoyen.actif === false) {
    throw new Error('COMPTE_DESACTIVE');
  }

  await db.query(
    `INSERT INTO historique_acces
       (citoyen_id, service_code, service_nom, donnees_accedees, contexte)
     VALUES ($1, 'GUICHET_UNIQUE', 'Guichet Unique', '["uin","nom","prenom"]'::jsonb, $2)`,
    [citoyen.id, 'Connexion par présentation d\'attestation (OpenID4VP)']);

  const token = jwt.sign(
    { id: citoyen.id, uin: citoyen.uin, role: 'CITOYEN' },
    process.env.JWT_SECRET, { expiresIn: '2h' });

  console.log(`[connexion] ${uin} authentifié par son portefeuille`);
  return { token, citoyen };
}

// ── OpenID4VP — LE VÉRIFICATEUR ──────────────────────────────
// Un tiers — banque, employeur, autre administration — affiche un code.
// Le citoyen le scanne avec son portefeuille, qui lui montre QUI demande et
// QUOI, et attend son accord. Rien ne part sans ce geste : c'est là que se
// joue la différence entre présenter une identité et se la faire consulter.
//
// Le vérificateur n'accède à aucune base. Il reçoit une présentation signée
// et en vérifie les signatures — celle du porteur et celle de l'État.

// 1. Le vérificateur ouvre une demande et obtient le code à afficher.
// Se connecter au guichet en présentant son attestation.
//
// C'est le même mécanisme que la vérification par un tiers — le guichet
// devient son propre vérificateur. Ce qui change est ce qu'on fait du
// résultat : au lieu d'afficher une identité, on ouvre une session.
//
// Rien de nouveau n'est demandé au citoyen : l'attestation qu'il présente
// est celle que l'État lui a délivrée, et le consentement se donne sur son
// téléphone comme pour n'importe quel vérificateur.
exports.connexionPortefeuille = async (req, res) => {
  req.body = { ...(req.body || {}),
               demandeur: 'Guichet Unique - République de Guinée',
               usage: 'connexion' };
  return exports.ouvrirVerification(req, res);
};

exports.ouvrirVerification = async (req, res) => {
  try {
    const id    = presentationService.nouvelIdentifiant();
    const nonce = presentationService.nouveauNonce();
    const demandeur = String(req.body?.demandeur || 'Vérificateur').slice(0, 80);
    const base = oid4vciService.basePourOffre(req).replace(/\/api\/auth$/, '') + '/api/auth';
    const usage = req.body?.usage === 'connexion' ? 'connexion' : 'verification';

    // Le document réclamé. Une CONNEXION exige l'attestation d'identité, et
    // rien d'autre : un permis de conduire prouve un droit de conduire, pas
    // l'identité d'un titulaire de compte. Pour une vérification, le type
    // doit appartenir à la liste connue ; tout autre texte est ramené à
    // l'identité plutôt que transmis tel quel au portefeuille.
    const type = usage === 'verification' && presentationService.typeValide(req.body?.type)
      ? req.body.type : presentationService.TYPE_VC;

    // Le vérificateur s'identifie par le DID publié de l'État : c'est lui
    // que le portefeuille résout pour vérifier la signature de la demande.
    const clientId = await ssiService.didEmetteurWeb();

    const { uri, responseUri } = presentationService.construireDemande({
      base, id, nonce, demandeur, clientId, type,
    });

    await redis.setEx(`vp:${id}`, presentationService.DUREE_S,
      JSON.stringify({ etat: 'ATTENTE', nonce, demandeur, base, clientId, type,
                       usage, audience: clientId, ouvert_le: Date.now() }));

    let qr = null;
    try {
      const { toDataURL } = require('qrcode');
      qr = await toDataURL(uri, { errorCorrectionLevel: 'M', margin: 2, width: 512 });
    } catch (err) {
      console.error('[ouvrirVerification] QR indisponible :', err.message);
    }

    return res.json({ success: true, id, uri, qr, response_uri: responseUri, type,
                      expire_dans: presentationService.DUREE_S });
  } catch (err) {
    console.error('[ouvrirVerification]', err.message);
    return res.status(500).json({ success: false, message: 'Demande impossible' });
  }
};

// 1 bis. Le portefeuille lit la demande complète à l'adresse annoncée.
// Le code ne porte que l'adresse : y loger toute la demande donnait un code
// trop dense pour qu'un appareil photo le décode.
exports.demandeVerification = async (req, res) => {
  try {
    const brut = await redis.get(`vp:${req.params.id}`);
    if (!brut) {
      return res.status(404).json({ error: 'invalid_request',
        error_description: 'Demande inconnue ou expirée' });
    }
    const d = JSON.parse(brut);
    const charge = presentationService.objetDeDemande({
      base: d.base, id: req.params.id, nonce: d.nonce,
      demandeur: d.demandeur, clientId: d.clientId,
      type: d.type || presentationService.TYPE_VC,
    });

    // Servi en JWT signé, non en JSON : le portefeuille refuse une demande
    // en clair — « JAR request object is not a valid JWT ». Il vérifie la
    // signature contre le DID publié de l'État, et sait donc QUI demande.
    const jws = await ssiService.signerObjetDemande(charge);
    res.type('application/oauth-authz-req+jwt');
    return res.send(jws);
  } catch (err) {
    console.error('[demandeVerification]', err.message);
    return res.status(500).json({ error: 'server_error' });
  }
};

// 2. Le portefeuille y poste la présentation, une fois le citoyen d'accord.
exports.recevoirPresentation = async (req, res) => {
  const { id } = req.params;
  try {
    const brut = await redis.get(`vp:${id}`);
    if (!brut) {
      return res.status(400).json({ error: 'invalid_request',
        error_description: 'Demande inconnue ou expirée' });
    }
    const demande = JSON.parse(brut);

    // Une demande ne se satisfait qu'une fois. Sans cette garde, une
    // présentation captée pourrait être rejouée sur la même demande tant
    // qu'elle n'a pas expiré — et l'écran du vérificateur afficherait une
    // seconde identité à la place de la première.
    if (demande.etat !== 'ATTENTE') {
      return res.status(400).json({ error: 'invalid_request',
        error_description: 'Cette demande a déjà reçu une réponse' });
    }

    const vpToken = req.body?.vp_token;
    if (!vpToken) {
      return res.status(400).json({ error: 'invalid_request',
        error_description: 'vp_token absent' });
    }

    const verdict = await ssiService.verifierPresentation(
      vpToken, demande.nonce, demande.audience);

    // Le document présenté doit être CELUI demandé. Le portefeuille filtre
    // sur le type, mais un filtre côté portefeuille n'engage que le
    // portefeuille : sans ce contrôle, un citoyen à qui l'on réclame son acte
    // de naissance pourrait présenter n'importe quel autre document valide,
    // et l'écran du vérificateur afficherait « vérifié » sur la mauvaise
    // pièce.
    const attendu = demande.type || presentationService.TYPE_VC;
    if (verdict.valide && !(verdict.type || []).includes(attendu)) {
      const libelle = presentationService.DOCUMENTS[attendu]?.libelle || attendu;
      verdict.valide = false;
      verdict.motif = `Le document présenté n'est pas celui demandé (${libelle})`;
    }

    // Une présentation valide sur une demande de CONNEXION ouvre une
    // session. L'identifiant national figure dans l'attestation, et les
    // contrôles qui précèdent ont établi trois choses : l'État l'a bien
    // délivrée, elle n'est pas révoquée, et celui qui la présente en est le
    // titulaire. C'est tout ce qu'exige une authentification.
    let session = null;
    if (verdict.valide && demande.usage === 'connexion') {
      try {
        session = await _ouvrirSessionDepuisPresentation(verdict);
        if (!session) {
          verdict.valide = false;
          verdict.motif = "Aucun compte citoyen ne correspond à cette attestation";
        }
      } catch (err) {
        if (err.message === 'COMPTE_DESACTIVE') {
          verdict.valide = false;
          verdict.motif = 'Ce compte a été désactivé par l\'administration du guichet';
        } else {
          throw err;
        }
      }
    }

    await redis.setEx(`vp:${id}`, presentationService.DUREE_S, JSON.stringify({
      ...demande,
      etat: verdict.valide ? 'VERIFIE' : 'REFUSE',
      resultat: verdict,
      session,
      repondu_le: Date.now(),
    }));

    // Le portefeuille attend un accusé, pas le verdict : c'est l'écran du
    // vérificateur qui l'affiche. Lui renvoyer le détail donnerait à un
    // portefeuille malveillant un moyen de sonder ce qui passe ou non.
    if (!verdict.valide) {
      return res.status(400).json({ error: 'invalid_presentation' });
    }
    return res.json({ status: 'ok' });
  } catch (err) {
    console.error('[recevoirPresentation]', err.message);
    return res.status(500).json({ error: 'server_error' });
  }
};

// 3. L'écran du vérificateur interroge l'état de sa demande.
exports.etatVerification = async (req, res) => {
  try {
    const brut = await redis.get(`vp:${req.params.id}`);
    if (!brut) return res.json({ success: true, etat: 'EXPIREE' });
    const d = JSON.parse(brut);
    // La session n'est remise qu'UNE fois : l'écran qui la récupère
    // l'utilise, et un second appel — ou une interception du polling — ne
    // doit pas la rendre à nouveau.
    let session = null;
    if (d.session) {
      session = d.session;
      await redis.setEx(`vp:${req.params.id}`, presentationService.DUREE_S,
                        JSON.stringify({ ...d, session: null }));
    }

    return res.json({ success: true, etat: d.etat, demandeur: d.demandeur,
                      usage: d.usage || 'verification',
                      type: d.type || presentationService.TYPE_VC,
                      resultat: d.resultat || null, session });
  } catch (err) {
    console.error('[etatVerification]', err.message);
    return res.status(500).json({ success: false });
  }
};

// ── VÉRIFICATION D'UN VERIFIABLE CREDENTIAL (publique) ────────
// Démontre le principe SSI : un tiers peut vérifier CRYPTOGRAPHIQUEMENT
// un credential sans consulter la base de données ni contacter l'émetteur.
// Body : { jwt } (le credential signé) OU { uin } (récupère celui du citoyen).
exports.verifierVC = async (req, res) => {
  const { jwt: vcJwt, uin, qr } = req.body || {};

  try {
    let credential = vcJwt || req.body?.credential || null;

    // Le contenu brut d'un code QR imprimé, tel qu'un scanner le lit. Le code
    // porte l'attestation elle-même, compressée au format PixelPass : on la
    // décompresse ici, sans quoi le papier ne serait vérifiable qu'avec un
    // outil qui sache le faire lui-même.
    if (!credential && qr) {
      try {
        credential = require('@mosip/pixelpass').decode(String(qr).trim());
      } catch {
        return res.status(400).json({ success: false,
          message: 'Code QR illisible : ce n\'est pas une attestation compressée.' });
      }
    }
    // Une attestation JSON-LD arrive sous forme de texte : on la rend objet.
    if (typeof credential === 'string' && credential.trim().startsWith('{')) {
      try { credential = JSON.parse(credential); } catch { /* laissé tel quel */ }
    }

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
      return res.status(400).json({ success: false,
        message: 'Fournir « jwt », « credential », « qr » ou « uin »' });
    }

    const { verifie, revocation, erreur } = await ssiService.verifierCredential(credential);

    // Décodage du contenu (sans confiance : l'authenticité vient de la vérification)
    let contenu = null;
    try {
      if (typeof credential === 'object') {
        contenu = {
          emetteur:  typeof credential.issuer === 'object' ? credential.issuer.id : credential.issuer,
          sujet:     credential.credentialSubject?.id,
          type:      credential.type,
          attributs: credential.credentialSubject,
          emis_le:   credential.issuanceDate || null,
          expire_le: credential.expirationDate || null,
        };
      } else {
        const payload = JSON.parse(Buffer.from(credential.split('.')[1], 'base64').toString());
        contenu = {
          emetteur:   payload.iss,
          sujet:      payload.sub,
          type:       payload.vc?.type,
          attributs:  payload.vc?.credentialSubject,
          emis_le:    payload.nbf ? new Date(payload.nbf * 1000).toISOString() : null,
          expire_le:  payload.exp ? new Date(payload.exp * 1000).toISOString() : null,
        };
      }
    } catch { /* contenu illisible */ }

    // Le verdict réunit les deux questions. Un document révoqué est refusé
    // même si sa signature est parfaite : c'est précisément le cas qu'une
    // révocation sert à couvrir.
    const authentique = verifie && revocation !== 'revoquee';
    const message =
        !verifie                        ? 'Document NON authentique - signature invalide ou altérée.'
      : revocation === 'revoquee'       ? 'Document RÉVOQUÉ - sa signature est valide, mais l\'autorité l\'a annulé.'
      : revocation === 'valide'         ? 'Document authentique et en vigueur - signature valide, non révoqué.'
      : revocation === 'non_controlee'  ? 'Signature valide, mais la liste de révocation est injoignable : état non vérifié.'
      :                                   'Signature valide ; ce document ne porte pas de statut de révocation.';

    return res.json({
      success: true,
      authentique,
      signature_valide: verifie,
      revocation,
      message,
      erreur,
      contenu,
    });
  } catch (err) {
    console.error('[verifierVC]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur de vérification' });
  }
};

// ── Génération d'une Présentation Vérifiable pour QR Code ──
async function genererPresentationPourQR(credential, holderDid) {
  try {
    const agent = await getAgent();
    
    // Créer une présentation vérifiable
    const presentation = await agent.createVerifiablePresentation({
      presentation: {
        '@context': ['https://www.w3.org/2018/credentials/v1'],
        type: ['VerifiablePresentation'],
        holder: holderDid,
        verifiableCredential: [credential],
      },
      proofFormat: 'jwt', // ou 'lds' selon votre besoin
    });
    
    return presentation;
  } catch (err) {
    console.error('[genererPresentationPourQR] Erreur:', err.message);
    throw err;
  }
};
const exporterCredential = async (req, res) => {
  try {
    const { citoyen_id } = req.params;
    
    // Récupération du credential et du DID du citoyen
    const credential = await getCitizenCredential(citoyen_id);
    const citoyenDid = await creerDidCitoyen(citoyen_id);
    
    if (!credential) {
      return res.status(404).json({ 
        success: false, 
        message: 'Aucun credential trouvé pour ce citoyen' 
      });
    }

    // 1. Générer une présentation vérifiable
    let presentation = null;
    let qr = null;
    
    try {
      // Créer la présentation
      presentation = await genererPresentationPourQR(credential, citoyenDid);
      console.log('Présentation générée avec succès');
      
      // 2. Générer le QR Code avec la présentation
      const pixelpass = require('@mosip/pixelpass');
      
      // Données pour le QR - Format compatible Empe Wallet
      const qrData = {
        type: 'VerifiablePresentation',
        presentation: presentation,
        // Métadonnées pour le wallet
        meta: {
          name: 'Attestation d\'identité nationale',
          issuer: 'République de Guinée',
          timestamp: new Date().toISOString()
        }
      };
      
      // Générer le QR
      const qrResult = await pixelpass.generateQRCode(JSON.stringify(qrData));
      
      // Conversion en base64 pour l'envoi
      if (Buffer.isBuffer(qrResult)) {
        qr = qrResult.toString('base64');
      } else if (typeof qrResult === 'string') {
        qr = qrResult;
      } else {
        qr = JSON.stringify(qrResult);
      }
      
      console.log('QR généré avec succès, taille:', qr.length);
      
    } catch (err) {
      console.error('[exporterCredential] Erreur QR:', err.message);
      // Fallback: générer un QR avec le credential seul
      try {
        const pixelpass = require('@mosip/pixelpass');
        const fallbackQr = await pixelpass.generateQRCode(JSON.stringify(credential));
        qr = Buffer.isBuffer(fallbackQr) ? fallbackQr.toString('base64') : fallbackQr;
      } catch (fallbackErr) {
        console.error('[exporterCredential] Fallback échoué:', fallbackErr.message);
        qr = null;
      }
    }

    // Traçabilité
    await db.query(
      `INSERT INTO historique_acces (citoyen_id, service_code, service_nom, donnees_accedees, contexte)
       VALUES ($1, 'GUICHET_UNIQUE', 'Guichet Unique - Export citoyen', $2::jsonb, $3)`,
      [citoyen_id, JSON.stringify(['nom', 'prenom', 'uin', 'nationalite']),
       'Export de son attestation numérique par le citoyen']
    );

    return res.json({ 
      success: true, 
      credential, 
      presentation, // Pour déboguer
      qr: qr ? { data: qr, format: 'base64' } : null
    });
    
  } catch (err) {
    console.error('[exporterCredential]', err);
    return res.status(500).json({ 
      success: false, 
      message: 'Erreur interne',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
};
// ── HEALTH CHECK ──────────────────────────────────────────────
exports.health = (req, res) => res.json({ success: true, service: 'auth-service', status: 'ok' });

