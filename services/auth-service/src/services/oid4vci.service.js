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

function estActif() {
  return !!process.env.DID_WEB_DOMAINE;
}

// ── 1. Métadonnées de l'émetteur ──────────────────────────────
// Le portefeuille les lit pour savoir quoi proposer au citoyen et comment
// présenter la carte à l'écran.
function metadonnees() {
  const libelle = (name, locale = 'en') => ({ name, locale });

  return {
    credential_issuer: ISSUER_URL,
    // On désigne la plateforme elle-même : c'est elle qui relaie les
    // métadonnées d'e-Signet à l'emplacement RFC 8414 (voir § 1 bis).
    authorization_servers: [ISSUER_URL],
    credential_endpoint: `${ISSUER_URL}/credential`,
    display: [{
      name: 'Guichet Unique — République de Guinée',
      locale: 'en',
      logo: {
        url: 'http://localhost:4000/logo-guichet.svg',
        alt_text: 'Guichet Unique de Guinée',
      },
    }],
    credential_configurations_supported: {
      IdentiteNationaleCredential: {
        format: 'ldp_vc',
        scope:  SCOPE,
        // Le porteur est identifié par la clé qu'il présente dans sa preuve,
        // exprimée en did:jwk — c'est ce qui lie le credential à SON
        // portefeuille et empêche qu'un autre le présente comme sien.
        cryptographic_binding_methods_supported: ['did:jwk'],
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
          background_color: '#1F4E79',
          text_color: '#FFFFFF',
        }],
        order: ['familyName', 'givenName', 'nationality', 'uin'],
        credential_definition: {
          type: [TYPE_VC, 'VerifiableCredential'],
          credentialSubject: {
            familyName:  { display: [libelle('Nom')] },
            givenName:   { display: [libelle('Prénom')] },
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

  if (!entete.jwk) throw new Error('La preuve ne contient pas de clé publique (jwk)');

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
  // Attention au chemin : « /.well-known/jwks.json », annoncé par la
  // découverte, n'est servi que par le proxy de l'interface. Le service, lui,
  // les publie sous /v1/esignet/oauth/.well-known/jwks.json.
  const { data } = await axios.get(
    `${AUTH_SERVER}/v1/esignet/oauth/.well-known/jwks.json`, { timeout: 10000 });
  _clesCache  = data.keys || [];
  _clesExpire = Date.now() + 10 * 60 * 1000;
  return _clesCache;
}

async function sujetDuJeton(jeton) {
  const jwt = require('jsonwebtoken');
  const entete = JSON.parse(
    Buffer.from(jeton.split('.')[0], 'base64url').toString());

  const cles = await _clesPubliques();
  const jwk  = cles.find((k) => k.kid === entete.kid) || cles[0];
  if (!jwk) throw new Error('Aucune clé publique disponible pour vérifier le jeton');

  const pem = crypto.createPublicKey({ key: jwk, format: 'jwk' })
                    .export({ type: 'spki', format: 'pem' });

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

module.exports = {
  estActif,
  metadonnees,
  metadonneesServeurAutorisation,
  sujetDuJeton,
  didDepuisPreuve,
  uinDepuisPseudonyme,
  SCOPE,
  TYPE_VC,
  ISSUER_URL,
};
