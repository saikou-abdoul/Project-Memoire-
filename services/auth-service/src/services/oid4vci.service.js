// ══════════════════════════════════════════════════════════════
// SERVICE OpenID4VCI — délivrance de credentials à un portefeuille
//
// Jusqu'ici, le citoyen exportait son attestation depuis son espace : le
// fichier quittait la plateforme, mais aucun portefeuille ne savait aller la
// chercher. OpenID4VCI — OpenID for Verifiable Credential Issuance — est le
// protocole qui permet à un portefeuille tiers, ici Inji Web de MOSIP, de
// demander lui-même le credential.
//
// La plateforme devient donc un « credential issuer » au sens du protocole,
// ce qui suppose deux choses :
//
//   1. publier des MÉTADONNÉES décrivant les credentials offerts, leur format,
//      et les preuves acceptées ;
//   2. exposer un POINT DE DÉLIVRANCE qui, sur présentation d'un jeton d'accès
//      valide et d'une preuve de possession de clé, renvoie le credential signé.
//
// Veramo reste l'émetteur cryptographique : ce module n'ajoute que l'enveloppe
// protocolaire. Le credential délivré est exactement celui que le citoyen peut
// déjà exporter — même clé, même contexte, même signature Ed25519.
// ══════════════════════════════════════════════════════════════
const crypto = require('crypto');

// URL par laquelle le portefeuille joint la plateforme. Elle diffère de
// l'adresse locale : Mimoto tourne dans une autre pile Docker et atteint
// l'hôte par host.docker.internal — même distinction que pour e-Signet.
const ISSUER_URL   = process.env.OID4VCI_ISSUER_URL
                  || 'http://host.docker.internal:3000/api/auth';
const AUTH_SERVER  = process.env.OID4VCI_AUTH_SERVER_URL || 'http://localhost:8088';
// Périmètre imposé par e-Signet : « mosip.esignet.supported.credential.scopes »
// n'en déclare qu'un seul. Plutôt que de modifier la configuration du service
// d'authentification — qui ne m'appartient pas — j'adopte le périmètre standard.
const SCOPE        = 'mosip_identity_vc_ldp';
const TYPE_VC      = 'IdentiteNationale';

// Les libellés et couleurs sous lesquels un portefeuille affiche chaque
// document. Ils doivent correspondre au catalogue des documents : un
// passeport bleu et une attestation verte se distinguent d'un coup d'œil
// dans une liste de cartes.
const LIBELLES = {
  ActeNaissance:          'Acte de naissance',
  CarteIdentiteNationale: "Carte nationale d'identité",
  PasseportBiometrique:   'Passeport biométrique',
  AttestationResidence:   'Attestation de résidence',
  PermisConduire:         'Permis de conduire',
};
const COULEURS = {
  ActeNaissance: '#0B5D3B', CarteIdentiteNationale: '#0B5D3B',
  PasseportBiometrique: '#1B3A5C', AttestationResidence: '#6B4E16',
  PermisConduire: '#5C2E2E',
};

function estActif() {
  return !!process.env.DID_WEB_DOMAINE;
}

// ── 1. Métadonnées de l'émetteur ──────────────────────────────
// Le portefeuille les lit pour savoir quoi proposer au citoyen et comment
// présenter la carte à l'écran.
// `base` permet de répondre avec l'adresse par laquelle le demandeur nous a
// effectivement joints. Un conteneur nous atteint par host.docker.internal,
// un téléphone par le réseau local : leur annoncer la même adresse en
// condamnerait forcément un. Faute d'indication, on garde celle d'origine.
function metadonnees(base = ISSUER_URL) {
  const libelle = (name, locale = 'en') => ({ name, locale });

  return {
    credential_issuer: base,
    // On désigne la plateforme elle-même : c'est elle qui relaie les
    // métadonnées d'e-Signet à l'emplacement RFC 8414 (voir § 1 bis).
    // Le second est celui du parcours mobile, qui délivre un jeton contre
    // un code pré-autorisé — ce qu'e-Signet ne sait pas faire.
    // Émetteur et serveur d'autorisation confondus pour un appelant
    // externe : c'est ce que fait l'agent de référence, et cela fait
    // coïncider l'emplacement RFC 8414 avec le chemin réellement servi.
    authorization_servers: [base],
    credential_endpoint: `${base}/credential`,
    // Le portefeuille lit ce drapeau ICI avant de tenter un code
    // pré-autorisé sans authentification préalable.
    ...(base !== ISSUER_URL ? { 'pre-authorized_grant_anonymous_access_supported': true } : {}),
    // Point de jeton annoncé ICI, et non seulement dans les métadonnées du
    // serveur d'autorisation. Un portefeuille mobile les cherche à
    // l'emplacement de la RFC 8414 — « /.well-known/... » inséré APRÈS
    // l'hôte, avant le chemin — que la passerelle ne sert pas ; il se rabat
    // alors sur ce document, et n'y trouvait pas de « token_endpoint ».
    //
    // Réservé aux appelants externes. Inji Web nous joint par l'adresse
    // interne et se sert du relais e-Signet : lui annoncer ce point de
    // jeton l'enverrait vers un service qui ne connaît pas ses codes.
    // /token et non /mobile/token : c'est la seule adresse que nginx et la
    // passerelle exposent publiquement (réécrite en interne vers
    // /api/auth/mobile/token) — /mobile/token nu renvoie 404 avant même
    // d'atteindre la passerelle.
    ...(base !== ISSUER_URL ? { token_endpoint: `${base}/token` } : {}),
    // Même credential, décrit une seconde fois au format du brouillon 11.
    // Les brouillons 13 et 14 le déclarent dans un objet indexé par
    // identifiant ; le 11 attendait une liste. Un portefeuille qui applique
    // le 11 ne voyait donc AUCUN credential offert — sa liste était vide,
    // et il refusait celui qu'on lui proposait comme inconnu.
    //
    // Réservé aux appelants externes : Inji Web lit le format récent, et
    // lui ajouter un champ d'un brouillon antérieur ne ferait que
    // l'exposer à en changer.
    ...(base !== ISSUER_URL ? {
      credentials_supported: [{
        // Le JWT d'abord : un portefeuille qui retient le premier format
        // qu'il comprend tombe sur le plus largement supporté. Le JSON-LD
        // suit, pour ceux de l'écosystème MOSIP qui le préfèrent.
        id: 'IdentiteNationaleCredentialJwt',
        format: 'jwt_vc_json',
        scope: SCOPE,
        types: ['VerifiableCredential', TYPE_VC],
        cryptographic_binding_methods_supported: ['did:jwk', 'did:key'],
        cryptographic_suites_supported: ['EdDSA'],
        credential_definition: { type: ['VerifiableCredential', TYPE_VC] },
        display: [{
          name: "Attestation d'identité nationale",
          locale: 'en',
          background_color: '#0B5D3B',
          text_color: '#FFFFFF',
        }],
      },
      // Les mêmes documents, décrits une seconde fois au format du
      // brouillon 11. Ne les déclarer que dans la forme récente les rendait
      // invisibles aux portefeuilles qui appliquent l'ancienne : ils
      // refusaient un acte de naissance comme « absent des credentials
      // offerts » alors qu'il figurait dans l'autre champ.
      ...['ActeNaissance', 'CarteIdentiteNationale', 'PasseportBiometrique',
          'AttestationResidence', 'PermisConduire'].map((type) => ({
        id: `${type}Jwt`,
        format: 'jwt_vc_json',
        scope: SCOPE,
        types: ['VerifiableCredential', type],
        cryptographic_binding_methods_supported: ['did:jwk', 'did:key'],
        cryptographic_suites_supported: ['EdDSA'],
        credential_definition: { type: ['VerifiableCredential', type] },
        display: [{
          name: LIBELLES[type] || type,
          locale: 'en',
          background_color: COULEURS[type] || '#0B5D3B',
          text_color: '#FFFFFF',
        }],
      })),
      {
        id: 'IdentiteNationaleCredential',
        format: 'ldp_vc',
        scope: SCOPE,
        types: ['VerifiableCredential', TYPE_VC],
        cryptographic_binding_methods_supported: ['did:jwk', 'did:key'],
        cryptographic_suites_supported: ['EdDSA'],
        credential_definition: {
          type: ['VerifiableCredential', TYPE_VC],
        },
        display: [{
          name: "Attestation d'identité nationale",
          locale: 'en',
          background_color: '#0B5D3B',
          text_color: '#FFFFFF',
        }],
      }],
    } : {}),
    display: [{
      name: 'Guichet Unique - République de Guinée',
      locale: 'en',
      logo: {
        url: 'http://localhost:4000/logo-guichet.svg',
        alt_text: 'Guichet Unique de Guinée',
      },
    }],
    credential_configurations_supported: {
      // Variante JWT, proposée aux portefeuilles qui ne traitent pas le
      // JSON-LD. Même contenu, même émetteur, même clé : seule l'enveloppe
      // de signature change.
      ...(base !== ISSUER_URL ? {
        IdentiteNationaleCredentialJwt: {
          format: 'jwt_vc_json',
          scope: SCOPE,
          cryptographic_binding_methods_supported: ['did:jwk', 'did:key'],
          credential_signing_alg_values_supported: ['EdDSA'],
          proof_types_supported: {
            jwt: { proof_signing_alg_values_supported: ['RS256', 'ES256'] },
          },
          display: [{
            name: "Attestation d'identité nationale",
            locale: 'en',
            background_color: '#0B5D3B',
            text_color: '#FFFFFF',
          }],
          credential_definition: { type: ['VerifiableCredential', TYPE_VC] },
        },
      } : {}),
      // Un document administratif par configuration. Sans ces entrées, le
      // portefeuille refuserait l'offre : il vérifie que ce qu'on lui
      // propose figure bien parmi ce que l'émetteur déclare savoir délivrer.
      ...(base !== ISSUER_URL ? Object.fromEntries(
        ['ActeNaissance', 'CarteIdentiteNationale', 'PasseportBiometrique',
         'AttestationResidence', 'PermisConduire'].map((type) => [
          `${type}Jwt`, {
            format: 'jwt_vc_json',
            scope: SCOPE,
            cryptographic_binding_methods_supported: ['did:jwk', 'did:key'],
            credential_signing_alg_values_supported: ['EdDSA'],
            proof_types_supported: {
              jwt: { proof_signing_alg_values_supported: ['RS256', 'ES256', 'EdDSA'] },
            },
            display: [{
              name: LIBELLES[type] || type,
              locale: 'en',
              background_color: COULEURS[type] || '#0B5D3B',
              text_color: '#FFFFFF',
            }],
            credential_definition: { type: ['VerifiableCredential', type] },
          },
        ])) : {}),
      IdentiteNationaleCredential: {
        format: 'ldp_vc',
        scope:  SCOPE,
        // Le porteur est identifié par la clé qu'il présente dans sa preuve,
        // exprimée en did:jwk — c'est ce qui lie le credential à SON
        // portefeuille et empêche qu'un autre le présente comme sien.
        cryptographic_binding_methods_supported: ['did:jwk', 'did:key'],
        credential_signing_alg_values_supported: ['EdDSA'],
        proof_types_supported: {
          jwt: { proof_signing_alg_values_supported: ['RS256', 'ES256'] },
        },
        display: [{
          name: 'Attestation d\'identité nationale',
          locale: 'en',
          logo: {
            url: 'http://localhost:4000/logo-guichet.svg',
            alt_text: 'République de Guinée',
          },
          // Vert de la République, et non le bleu générique de départ :
          // la carte doit se reconnaître d'un coup d'œil dans un
          // portefeuille qui en contient d'autres.
          background_color: '#0B5D3B',
          text_color: '#FFFFFF',
        }],
        // L'ordre est celui d'une pièce d'identité : le visage d'abord,
        // puis le nom, puis ce qui distingue — et l'identifiant en dernier,
        // car c'est le champ qu'on lit quand on cherche, pas quand on
        // reconnaît quelqu'un.
        order: ['face', 'familyName', 'givenName', 'birthDate', 'nationality', 'uin'],
        credential_definition: {
          type: [TYPE_VC, 'VerifiableCredential'],
          credentialSubject: {
            // « face » est le nom que MOSIP donne au portrait. Les
            // portefeuilles de l'écosystème le reconnaissent et l'affichent
            // comme une image, non comme une chaîne de caractères.
            face:        { display: [libelle('Portrait')] },
            familyName:  { display: [libelle('Nom')] },
            givenName:   { display: [libelle('Prénom')] },
            birthDate:   { display: [libelle('Date de naissance')] },
            nationality: { display: [libelle('Nationalité')] },
            uin:         { display: [libelle('Numéro d\'identité (UIN)')] },
          },
        },
      },
    },
  };
}

// ── 1 bis. Métadonnées du serveur d'autorisation ──────────────
// Le portefeuille cherche ces métadonnées à
// « <serveur>/.well-known/oauth-authorization-server », défini par la RFC 8414.
// Or e-Signet ne publie que la découverte OpenID Connect, à
// « /oidc/.well-known/openid-configuration ». Les deux documents décrivent la
// même chose, mais aucune des deux implémentations ne connaît le chemin de
// l'autre : le portefeuille reçoit un 404 et abandonne.
//
// La plateforme sert donc de traducteur : elle relaie le document
// d'e-Signet à l'emplacement que le portefeuille sait interroger. Les URL ne
// sont pas réécrites — celle de l'autorisation doit rester joignable depuis le
// navigateur du citoyen, non depuis un conteneur.
let _asCache = null, _asExpire = 0;

async function metadonneesServeurAutorisation() {
  if (_asCache && Date.now() < _asExpire) return _asCache;

  const axios = require('axios');
  const { data } = await axios.get(
    `${AUTH_SERVER}/v1/esignet/oidc/.well-known/openid-configuration`,
    { timeout: 10000 }
  );

  // e-Signet omet « grant_types_supported », que le portefeuille exige et
  // refuse vide : « Validation failed: grantTypesSupported: must not be empty ».
  // L'omission est licite — la spécification OpenID Connect Discovery donne à ce
  // champ une valeur par défaut lorsqu'il est absent — mais le portefeuille
  // applique la RFC 8414, où il est requis. Le relais comble donc l'écart en
  // déclarant explicitement le seul mode que ce service accepte réellement,
  // constaté lors de mes tests d'API : le code d'autorisation.
  const complete = {
    grant_types_supported: ['authorization_code'],
    ...data,
  };

  // e-Signet annonce son point d'autorisation sur le port du service — mais
  // c'est une INTERFACE WEB, servie par un conteneur distinct, sur un autre
  // port. Le document de découverte ne reflète pas cette séparation : suivre
  // l'adresse annoncée conduit le citoyen sur un 404. On la corrige donc ici,
  // avec l'adresse à laquelle son navigateur atteint réellement l'écran de
  // connexion.
  const UI = process.env.ESIGNET_UI_URL;
  if (UI) complete.authorization_endpoint = `${UI}/authorize`;

  // Symétriquement, le point d'échange du jeton n'est PAS appelé par le
  // navigateur mais par le backend du portefeuille, depuis son conteneur. Pour
  // lui, « localhost » désigne lui-même : l'adresse annoncée par e-Signet lui
  // vaut un « Connection refused ». On lui donne donc l'adresse de l'hôte.
  //
  // Les deux corrections vont en sens inverse, et c'est logique : l'une vise un
  // navigateur, l'autre un conteneur. C'est la même distinction que celle entre
  // l'adresse réseau et l'audience, rencontrée en intégrant e-Signet.
  complete.token_endpoint = process.env.OID4VCI_TOKEN_ENDPOINT
    || `${AUTH_SERVER}/v1/esignet/oauth/v2/token`;
  complete.jwks_uri = `${AUTH_SERVER}/v1/esignet/oauth/.well-known/jwks.json`;

  _asCache  = complete;
  _asExpire = Date.now() + 5 * 60 * 1000;
  return complete;
}

// ── 2. La preuve de possession envoyée par le portefeuille ────
// Le portefeuille signe un JWT avec SA clé et place la clé publique dans
// l'en-tête. On en dérive un did:jwk, qui devient le sujet du credential.
// Sans cette liaison, un credential intercepté pourrait être présenté par
// n'importe qui.
function didDepuisPreuve(preuve) {
  if (!preuve || preuve.proof_type !== 'jwt' || !preuve.jwt) {
    throw new Error('Preuve de possession absente ou de type non supporté');
  }

  const [enteteB64] = preuve.jwt.split('.');
  let entete;
  try {
    entete = JSON.parse(Buffer.from(enteteB64, 'base64url').toString());
  } catch {
    throw new Error('En-tête de la preuve illisible');
  }

  // Un portefeuille désigne sa clé de deux façons, et il faut accepter les
  // deux. Certains joignent la clé publique elle-même (« jwk ») ; d'autres
  // donnent l'identifiant décentralisé qui la porte (« kid »), le plus
  // souvent un did:key. Refuser la seconde forme faisait échouer la
  // liaison : « uses did method key, but issuer only supports did:jwk ».
  if (entete.kid && String(entete.kid).startsWith('did:')) {
    // Le « kid » peut désigner une clé précise dans le document du porteur
    // (« did:key:z6Mk…#z6Mk… ») : le sujet du credential est le DID, sans
    // ce fragment.
    return String(entete.kid).split('#')[0];
  }

  if (!entete.jwk) {
    throw new Error('La preuve ne désigne aucune clé : ni « jwk », ni « kid »');
  }

  // did:jwk = "did:jwk:" + base64url(JWK canonique, clés triées)
  const canonique = JSON.stringify(entete.jwk, Object.keys(entete.jwk).sort());
  return 'did:jwk:' + Buffer.from(canonique).toString('base64url');
}

// ── 2 bis. Le sujet désigné par le jeton d'accès ──────────────
// Le jeton délivré pour un périmètre de credential n'ouvre PAS l'accès à
// « userinfo » : ce point d'entrée exige le périmètre « openid » et répond 401.
// On lit donc le jeton lui-même — c'est un JWT signé par e-Signet — après avoir
// vérifié sa signature contre les clés publiques qu'il publie.
let _clesCache = null, _clesExpire = 0;

async function _clesPubliques() {
  if (_clesCache && Date.now() < _clesExpire) return _clesCache;
  const axios = require('axios');

  let cles = [];
  try {
    // Attention au chemin : « /.well-known/jwks.json », annoncé par la
    // découverte, n'est servi que par le proxy de l'interface. Le service, lui,
    // les publie sous /v1/esignet/oauth/.well-known/jwks.json.
    const { data } = await axios.get(
      `${AUTH_SERVER}/v1/esignet/oauth/.well-known/jwks.json`, { timeout: 10000 });
    cles = (data.keys || []).map((k) => ({
      kid: k.kid,
      pem: crypto.createPublicKey({ key: k, format: 'jwk' })
                 .export({ type: 'spki', format: 'pem' }),
    }));
  } catch (err) {
    console.warn('[oid4vci] JWKS indisponible, repli sur le certificat :',
                 err.response?.data?.error_description || err.message);
  }

  // Repli. Le point d'entrée JWKS de ce déploiement échoue —
  // « Cannot invoke LocalDateTime.toEpochSecond because expireAt is null » —
  // et il échoue pour TOUTES les clés à la fois, y compris celle qui nous
  // intéresse. Or e-Signet publie par ailleurs le certificat du service, qui
  // porte exactement la même clé publique : c'est la signature du jeton qu'on
  // vérifie, et une clé lue depuis un certificat la vérifie aussi bien.
  //
  // Le repli n'affaiblit rien : la clé vient toujours d'e-Signet, par un
  // canal qu'il expose lui-même. Il évite seulement qu'un défaut d'un de ses
  // points d'entrée empêche la délivrance d'un credential.
  if (!cles.length) {
    const { data } = await axios.get(
      `${AUTH_SERVER}/v1/esignet/system-info/certificate`,
      { params: { applicationId: 'OIDC_SERVICE' }, timeout: 10000 });
    const pem = data?.response?.certificate;
    if (!pem) throw new Error('e-Signet ne publie ni JWKS ni certificat');
    cles = [{ kid: null,
              pem: new crypto.X509Certificate(pem).publicKey
                     .export({ type: 'spki', format: 'pem' }) }];
  }

  _clesCache  = cles;
  _clesExpire = Date.now() + 10 * 60 * 1000;
  return _clesCache;
}

async function sujetDuJeton(jeton) {
  const jwt = require('jsonwebtoken');
  const entete = JSON.parse(
    Buffer.from(jeton.split('.')[0], 'base64url').toString());

  const cles = await _clesPubliques();
  const cle  = cles.find((k) => k.kid && k.kid === entete.kid) || cles[0];
  if (!cle) throw new Error('Aucune clé publique disponible pour vérifier le jeton');
  const pem = cle.pem;

  // L'audience du jeton d'accès est le client, non ce service : on ne la
  // contrôle pas ici. Ce qui importe est que la signature soit celle d'e-Signet.
  const charge = jwt.verify(jeton, pem, { algorithms: [entete.alg || 'RS256'] });
  if (!charge.sub) throw new Error('Le jeton ne désigne aucun sujet');
  return charge.sub;
}

// ── 3. Le citoyen désigné par le jeton d'accès ────────────────
// e-Signet ne renvoie pas l'UIN mais un pseudonyme, calculé par partenaire.
// Mimoto déclarant le même partenaire que le guichet, ce pseudonyme est
// exactement celui que la plateforme enregistre lors d'une connexion e-Signet.
function uinDepuisPseudonyme(sub) {
  return `ESIGNET-${sub}`.slice(0, 20);
}


// ── 4. Offre de credential pour un portefeuille MOBILE ────────
// Le QR existant encode l'attestation elle-même, compressée : il sert à la
// PRÉSENTER à un vérificateur. Un portefeuille qui veut la STOCKER attend
// l'inverse — une offre, qui lui dit où venir la chercher. Les deux QR ont
// des rôles opposés, et un portefeuille rejette celui qui n'est pas le sien.
//
// Le grant retenu est le code pré-autorisé : le citoyen est déjà connecté
// au guichet quand il affiche le QR depuis son espace. Lui redemander de
// s'authentifier dans le téléphone n'ajouterait aucune sécurité — il vient
// de prouver qui il est — et doublerait les occasions d'échouer.
const GRANT_PRE_AUTORISE = 'urn:ietf:params:oauth:grant-type:pre-authorized_code';

// Adresse par laquelle un TÉLÉPHONE joint la plateforme. Ni « localhost »,
// qui désigne le téléphone lui-même, ni « host.docker.internal », qui n'a
// de sens qu'entre conteneurs : il faut une adresse du réseau local.
//
// Elle ne peut pas se deviner depuis un conteneur. Une première version
// lisait les cartes réseau du processus et annonçait « 172.18.0.9 » —
// l'adresse du conteneur sur le réseau Docker, injoignable depuis un
// téléphone. On prend donc l'adresse par laquelle l'appelant nous a
// effectivement joints, et OID4VCI_PUBLIC_BASE tranche quand elle ne
// convient pas (un citoyen qui navigue sur « localhost » depuis le poste
// où tourne la plateforme, par exemple).
const BASE_DECLAREE = process.env.OID4VCI_PUBLIC_BASE || null;

// On ne se fie qu'à « x-forwarded-host », posé par le tunnel. L'en-tête
// « host », lui, est réécrit par la passerelle vers sa cible interne : s'en
// servir annonçait « auth-service:3001 » comme adresse d'émetteur — une
// adresse qu'aucun portefeuille ne peut joindre, et qui cassait le parcours
// d'Inji Web qui fonctionnait.
//
// Absent d'en-tête de transfert, on rend l'adresse d'origine : un appelant
// interne reste servi exactement comme avant.
function baseSelonAppelant(req) {
  const hote = req?.headers?.['x-forwarded-host'];
  if (!hote) return ISSUER_URL;
  const schema = req?.headers?.['x-forwarded-proto'] || 'https';
  return `${schema}://${hote}/api/auth`;
}

// Deux règles distinctes, et les confondre a produit deux pannes opposées.
//
// Les MÉTADONNÉES suivent l'appelant : Inji Web nous joint par le réseau
// Docker et doit recevoir l'adresse interne ; un téléphone passe par le
// tunnel et doit recevoir l'adresse publique.
function baseMobile(req) {
  const externe = !!req?.headers?.['x-forwarded-host'];
  if (!externe) return ISSUER_URL;
  return BASE_DECLAREE || baseSelonAppelant(req);
}

// L'OFFRE, elle, ne suit pas son demandeur : elle est demandée par le
// navigateur du citoyen, sur ce poste, mais CONSOMMÉE par un téléphone.
// Lui donner l'adresse du demandeur y inscrivait « host.docker.internal »,
// qu'aucun téléphone ne peut joindre. Elle porte donc toujours l'adresse
// publique dès qu'une est déclarée.
function basePourOffre(req) {
  return BASE_DECLAREE || baseSelonAppelant(req);
}

// Serveur d'autorisation propre à ce parcours. Il est distinct de celui
// qu'on relaie pour Inji Web — lequel est e-Signet — parce qu'e-Signet ne
// délivre pas de jeton contre un code pré-autorisé. Les séparer évite de
// toucher un chemin qui fonctionne.
function metadonneesServeurMobile(req) {
  const base = basePourOffre(req);
  return {
    issuer: base,
    // Même raison que ci-dessus (§ métadonnées de l'émetteur) : /token est
    // la seule adresse publique, /mobile/token nu n'est routé nulle part.
    token_endpoint: `${base}/token`,
    grant_types_supported: [GRANT_PRE_AUTORISE],
    response_types_supported: ['code'],
    'pre-authorized_grant_anonymous_access_supported': true,
  };
}

/** L'offre elle-même, et l'URI que le QR encodera. */
function construireOffre(codePreAutorise, req, typeDocument = null) {
  const base = basePourOffre(req);
  // L'identifiant de configuration désigne CE que le portefeuille va
  // recevoir. Un acte de naissance et une attestation d'identité ne
  // s'affichent pas pareil dans un portefeuille : lui annoncer le mauvais
  // type lui ferait présenter un acte sous le libellé d'une carte.
  const configuration = typeDocument
    ? `${typeDocument}Jwt` : 'IdentiteNationaleCredentialJwt';
  const offre = {
    credential_issuer: base,
    // Un seul credential proposé, au format JWT. En annoncer deux faisait
    // que le portefeuille tentait aussi le JSON-LD, qu'il ne traite pas, et
    // rapportait un échec partiel là où l'essentiel avait réussi. Les
    // métadonnées continuent de décrire les deux formats : c'est l'offre
    // qui choisit, et elle choisit le plus largement supporté.
    credential_configuration_ids: [configuration],
    // Le même choix exprimé au format du brouillon 11.
    credentials: [configuration],
    grants: {
      [GRANT_PRE_AUTORISE]: {
        'pre-authorized_code': codePreAutorise,
        // Aucun serveur d'autorisation distinct : il est confondu avec
        // l'émetteur, comme dans l'agent de référence. En désigner un autre
        // envoyait le portefeuille chercher des métadonnées ailleurs.
        user_pin_required: false,
      },
    },
  };
  return {
    offre,
    uri: 'openid-credential-offer://?credential_offer='
       + encodeURIComponent(JSON.stringify(offre)),
  };
}


// ── Vérification de la preuve de possession ───────────────────
// La preuve est un JWT que le portefeuille signe avec SA clé. Elle répond à
// une question précise : « celui qui demande cette attestation détient-il
// bien la clé à laquelle il veut la lier ? »
//
// Jusqu'ici nous lisions son en-tête sans contrôler sa signature. Autant
// dire que nous acceptions la réponse sans poser la question : n'importe
// qui pouvait présenter la clé publique d'un autre et se faire délivrer une
// attestation liée à une clé qu'il ne possède pas.
//
// Trois contrôles, et chacun ferme une porte différente :
//   la SIGNATURE  — le demandeur détient bien la clé privée ;
//   le GRAIN      — la preuve répond à CET échange, pas à un précédent ;
//   l'AUDIENCE    — elle nous est adressée, à nous et pas à un autre émetteur.
async function verifierPreuve(preuve, { nonceAttendu, audience } = {}) {
  if (!preuve || preuve.proof_type !== 'jwt' || !preuve.jwt) {
    throw new Error('Preuve de possession absente ou de type non supporté');
  }

  const [enteteB64] = preuve.jwt.split('.');
  let entete;
  try {
    entete = JSON.parse(Buffer.from(enteteB64, 'base64url').toString());
  } catch {
    throw new Error('En-tête de la preuve illisible');
  }

  const jwk = await _clePubliqueDeLaPreuve(entete);
  if (!jwk) throw new Error('La preuve ne désigne aucune clé vérifiable');

  const { importJWK, jwtVerify } = require('jose');
  const alg = entete.alg || jwk.alg || 'ES256';

  let charge;
  try {
    const cle = await importJWK(jwk, alg);
    ({ payload: charge } = await jwtVerify(preuve.jwt, cle));
  } catch (err) {
    // Message volontairement sobre : détailler ce qui cloche dans une
    // signature aide surtout celui qui essaie d'en fabriquer une.
    throw new Error(`Signature de la preuve invalide : ${err.message}`);
  }

  // Le grain n'est contrôlé que lorsqu'on en a émis un. Le parcours par
  // e-Signet n'en délivre pas — son jeton d'accès vient d'un autre service —
  // et exiger ici un grain que nous n'avons jamais donné romprait un
  // parcours qui fonctionne.
  if (nonceAttendu && charge.nonce !== nonceAttendu) {
    throw new Error('Preuve rejouée : elle ne répond pas à cette demande');
  }

  // L'audience n'est vérifiée que si la preuve en porte une. Toutes n'en
  // mettent pas, et refuser sur une absence ferait échouer des portefeuilles
  // corrects.
  if (audience && charge.aud) {
    const auds = Array.isArray(charge.aud) ? charge.aud : [charge.aud];
    if (!auds.includes(audience)) {
      throw new Error("La preuve est adressée à un autre émetteur");
    }
  }

  return didDepuisPreuve(preuve);
}

/** La clé publique désignée par l'en-tête, sous forme de JWK. */
async function _clePubliqueDeLaPreuve(entete) {
  // Forme 1 : la clé est jointe en clair.
  if (entete.jwk) return entete.jwk;

  const kid = entete.kid ? String(entete.kid).split('#')[0] : null;
  if (!kid || !kid.startsWith('did:')) return null;

  // Forme 2 : « did:jwk » encode la clé dans l'identifiant lui-même — il n'y
  // a rien à aller chercher, seulement à décoder.
  if (kid.startsWith('did:jwk:')) {
    try {
      return JSON.parse(Buffer.from(kid.slice(8), 'base64url').toString());
    } catch { return null; }
  }

  // Forme 3 : « did:key » demande une résolution. Elle est locale — la clé
  // est dérivée de l'identifiant — donc sans requête réseau ni dépendance à
  // un service tiers au moment de délivrer.
  const { Resolver } = require('did-resolver');
  const keyDidResolver = require('key-did-resolver');
  const resolveur = new Resolver({ ...keyDidResolver.getResolver() });
  const resolution = await resolveur.resolve(kid);
  const methode = resolution?.didDocument?.verificationMethod?.[0];
  if (!methode) return null;

  return _versJwk(methode);
}

/**
 * Une méthode de vérification exprime sa clé de trois façons selon le
 * résolveur. La bibliothèque « did:key » rend du base58 ; d'autres rendent
 * du multibase ou directement un JWK. Ne lire que la dernière forme faisait
 * échouer toute liaison en did:key — « aucune clé vérifiable » — alors que
 * la clé était là, sous une autre écriture.
 */
function _versJwk(methode) {
  if (methode.publicKeyJwk) return methode.publicKeyJwk;

  let brut = null;
  if (methode.publicKeyBase58) {
    brut = _base58(methode.publicKeyBase58);
  } else if (methode.publicKeyMultibase) {
    const m = String(methode.publicKeyMultibase);
    if (!m.startsWith('z')) return null;
    const octets = _base58(m.slice(1));
    // Le multibase préfixe la clé de son code de type sur deux octets.
    brut = octets.length > 32 ? octets.subarray(octets.length - 32) : octets;
  }
  if (!brut || brut.length !== 32) return null;

  // Une clé de 32 octets issue d'un « z6Mk… » est une Ed25519 : c'est ce que
  // ce préfixe désigne, et c'est la courbe qu'emploient les portefeuilles
  // qui se lient en did:key.
  return { kty: 'OKP', crv: 'Ed25519', x: brut.toString('base64url') };
}

const _ALPHABET58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

function _base58(chaine) {
  let n = 0n;
  for (const c of chaine) {
    const i = _ALPHABET58.indexOf(c);
    if (i < 0) return null;
    n = n * 58n + BigInt(i);
  }
  let hex = n.toString(16);
  if (hex.length % 2) hex = '0' + hex;
  let zeros = 0;
  for (const c of chaine) { if (c === '1') zeros++; else break; }
  return Buffer.concat([Buffer.alloc(zeros), Buffer.from(hex, 'hex')]);
}

module.exports = {
  estActif,
  metadonnees,
  metadonneesServeurAutorisation,
  sujetDuJeton,
  didDepuisPreuve,
  verifierPreuve,
  uinDepuisPseudonyme,
  SCOPE,
  TYPE_VC,
  ISSUER_URL,
  baseMobile,
  basePourOffre,
  baseSelonAppelant,
  GRANT_PRE_AUTORISE,
  metadonneesServeurMobile,
  construireOffre,
};
