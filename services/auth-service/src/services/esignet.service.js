// ══════════════════════════════════════════════════════════════
// SERVICE e-SIGNET (MOSIP) — authentification OIDC RÉELLE
//
// e-Signet est le service d'authentification officiel de MOSIP. Contrairement
// au mock interne, il s'agit ici du vrai logiciel MOSIP, déployé localement,
// interrogé via un flux OpenID Connect standard :
//
//   1) le citoyen est redirigé vers la page de connexion e-Signet ;
//   2) e-Signet le renvoie avec un « code » d'autorisation ;
//   3) ce service échange le code contre un jeton (authentification du client
//      par « private_key_jwt », signature RS256 avec notre clé privée) ;
//   4) le jeton permet de récupérer l'identité vérifiée (endpoint UserInfo).
// ══════════════════════════════════════════════════════════════
const fs     = require('fs');
const path   = require('path');
const axios  = require('axios');
const crypto = require('crypto');
const jwt    = require('jsonwebtoken');

const ENABLED      = process.env.ESIGNET_ENABLED === 'true';
const BASE_URL     = process.env.ESIGNET_URL      || 'http://host.docker.internal:8088';
const UI_URL       = process.env.ESIGNET_UI_URL   || 'http://localhost:3010';
const CLIENT_ID    = process.env.ESIGNET_CLIENT_ID || 'guichet-unique-gn';
const REDIRECT_URI = process.env.ESIGNET_REDIRECT_URI || 'http://localhost:4000/#/esignet/callback';
const KEY_PATH     = process.env.ESIGNET_PRIVATE_KEY_PATH || '/app/esignet/client-private.jwk.json';

// Deux URL distinctes pour le même service :
//   • BASE_URL   : adresse réseau réellement appelée depuis le conteneur
//   • PUBLIC_URL : adresse publique déclarée par e-Signet (« issuer »)
// L'assertion client doit porter l'URL PUBLIQUE dans « aud », sinon e-Signet
// rejette la requête avec « invalid_client ».
const PUBLIC_URL   = process.env.ESIGNET_PUBLIC_URL || 'http://localhost:8088';

const TOKEN_URL         = `${BASE_URL}/v1/esignet/oauth/v2/token`;
const TOKEN_URL_PUBLIC  = `${PUBLIC_URL}/v1/esignet/oauth/v2/token`;
const USERINFO_URL      = `${BASE_URL}/v1/esignet/oidc/userinfo`;

function estActif() { return ENABLED; }

// ── Clé privée du client (JWK → PEM) ──────────────────────────
let _pem = null, _kid = null;
function clePriveePem() {
  if (_pem) return _pem;
  const jwk = JSON.parse(fs.readFileSync(path.resolve(KEY_PATH), 'utf8'));
  _kid = jwk.kid || null;
  _pem = crypto.createPrivateKey({ key: jwk, format: 'jwk' })
               .export({ type: 'pkcs8', format: 'pem' });
  return _pem;
}

// ── URL d'autorisation (étape 1) ──────────────────────────────
function urlAutorisation({ state, nonce }) {
  // Le nom est déclaré « essentiel » : sans lui, impossible d'ouvrir un dossier
  // administratif, donc e-Signet ne laisse pas le citoyen le refuser. Le
  // téléphone et l'email restent facultatifs — ils servent seulement à
  // rattacher la connexion à un compte existant du guichet.
  const claims = {
    userinfo: {
      name:         { essential: true  },
      phone_number: { essential: false },
      email:        { essential: false },
    },
  };

  const params = new URLSearchParams({
    client_id:      CLIENT_ID,
    redirect_uri:   REDIRECT_URI,
    response_type:  'code',
    scope:          'openid profile',
    acr_values:     'mosip:idp:acr:generated-code',
    state, nonce,
    claims:         JSON.stringify(claims),
    claims_locales: 'en',
    ui_locales:     'en',
  });
  return `${UI_URL}/authorize?${params.toString()}`;
}

// ── Assertion client signée (private_key_jwt) ─────────────────
function assertionClient() {
  const maintenant = Math.floor(Date.now() / 1000);
  const pem = clePriveePem();   // renseigne aussi _kid
  return jwt.sign(
    {
      iss: CLIENT_ID,
      sub: CLIENT_ID,
      aud: TOKEN_URL_PUBLIC,
      iat: maintenant,
      exp: maintenant + 300,
      jti: crypto.randomUUID(),
    },
    pem,
    { algorithm: 'RS256', ..._kid ? { keyid: _kid } : {} }
  );
}

// ── Échange du code contre un jeton (étape 3) ─────────────────
async function echangerCode(code) {
  const body = new URLSearchParams({
    grant_type:            'authorization_code',
    code,
    client_id:             CLIENT_ID,
    redirect_uri:          REDIRECT_URI,
    client_assertion_type: 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
    client_assertion:      assertionClient(),
  });

  const { data } = await axios.post(TOKEN_URL, body.toString(), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    timeout: 15000,
  });
  return data; // { access_token, id_token, … }
}

// ── Récupération de l'identité vérifiée (étape 4) ─────────────
async function recupererIdentite(accessToken) {
  const { data } = await axios.get(USERINFO_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
    timeout: 15000,
  });

  // e-Signet renvoie un JWT signé (application/jwt) ou un objet JSON.
  if (typeof data === 'string') {
    const payload = jwt.decode(data);           // signature vérifiable via JWKS
    if (payload) return payload;
    throw new Error('Réponse UserInfo illisible');
  }
  return data;
}

// ── Normalisation vers le format interne (comme l'eKYC MOSIP) ──
function versIdentiteInterne(userinfo) {
  const nomComplet = userinfo.name || '';
  const morceaux   = nomComplet.trim().split(/\s+/);
  return {
    // e-Signet renvoie un identifiant pseudonymisé dans « sub »
    sub:       userinfo.sub,
    name:      userinfo.family_name || (morceaux.length > 1 ? morceaux[morceaux.length - 1] : nomComplet),
    firstName: userinfo.given_name  || (morceaux.length > 1 ? morceaux.slice(0, -1).join(' ') : nomComplet),
    phone:     userinfo.phone_number || null,
    email:     userinfo.email        || null,
    dob:       userinfo.birthdate    || null,
    gender:    userinfo.gender       || null,
  };
}

module.exports = {
  estActif,
  urlAutorisation,
  echangerCode,
  recupererIdentite,
  versIdentiteInterne,
  CLIENT_ID,
  REDIRECT_URI,
};
