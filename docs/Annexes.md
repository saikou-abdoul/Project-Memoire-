# ANNEXES

> **Note de rédaction — à retirer avant impression.**
> Toutes les sorties reproduites ici ont été **réellement produites** par les
> bancs de test le 17 août 2026, sur l'environnement décrit en annexe A. Rien
> n'est reconstitué. Les identifiants qui y figurent — pseudonymes, codes,
> jetons — proviennent d'un registre de test et ne correspondent à aucune
> personne réelle.

Ces annexes rassemblent les éléments de preuve qui appuient les chapitres 4
et 5 : l'environnement déployé (A), les artefacts publiés (B), les extraits de
code décisifs (C), et les sorties intégrales des deux bancs de test (D et E).

---

## Annexe A — Environnement de déploiement

L'ensemble s'exécute en conteneurs sur une seule machine. Le tableau A.1 liste
les images effectivement en service au moment des mesures, relevées par
`docker ps`.

**Tableau A.1 — Conteneurs en service**

| Conteneur | Image | Port hôte |
|---|---|---|
| `guichet_gateway` | `guichet-unique-api-gateway` | 3000 |
| `guichet_auth` | `guichet-unique-auth-service` | 3001 |
| `guichet_demandes` | `guichet-unique-demandes-service` | 3002 |
| `guichet_notifications` | `guichet-unique-notification-service` | 3003 |
| `guichet_postgres` | `postgres:16-alpine` | 5433 |
| `guichet_redis` | `redis:7-alpine` | 6379 |
| `esignet-esignet-1` | `mosipid/esignet-with-plugins:1.8.0` | 8088 |
| `esignet-esignet-ui-1` | `mosipid/oidc-ui:1.8.0` | 3010 |
| `esignet-mock-identity-system-1` | `mosipid/mock-identity-system:0.13.0` | 8082 |
| `esignet-database-1` | `postgres:bookworm` | 5455 |
| `esignet-redis` | `redis:6.0` | 6380 |
| `inji-web` | `injistack/inji-web:0.16.0` | 3004 |
| `mimoto-service` | `injistack/mimoto:0.21.0` | 8099 |
| `verify-service` | `injistack/inji-verify-service:0.18.2` | 8080 |
| `verify-ui` | `injistack/inji-verify-ui:0.18.2` | 3020 |
| `injistack-certify-1` | `injistack/inji-certify-with-plugins:0.14.0` | 8090 |
| `injistack-certify-nginx-1` | `nginx:stable` | 8091 |
| `injistack-database-1` | `postgres:15` | 5435 |
| `postgres-db` | `postgres:13` | 5434 |

Deux remarques sur ce tableau.

Les quatre premiers conteneurs et leurs deux bases constituent **la plateforme
développée**. Les treize suivants sont des **composants officiels de MOSIP**,
déployés sans modification de leur code : c'est ce qui donne leur valeur aux
résultats de l'annexe D.

`injistack-certify-1` figure dans la liste alors qu'**il ne participe pas au
parcours**. Inji Certify a été déployé puis écarté au profit du service
d'émission développé ici, pour la raison exposée au § 2.5.3. Sa présence
atteste que le choix procède d'un essai, non d'un contournement.

---

## Annexe B — Artefacts publiés

### B.1 Document d'identifiant de l'émetteur

Publié à l'adresse `https://gudustech.com/.well-known/did.json`. C'est ce
document qu'un vérificateur télécharge pour obtenir la clé publique de l'État
émetteur.

```json
{
  "@context": [
    "https://www.w3.org/ns/did/v1",
    "https://w3id.org/security/suites/ed25519-2018/v1"
  ],
  "id": "did:web:gudustech.com",
  "verificationMethod": [
    {
      "id": "did:web:gudustech.com#key-1",
      "type": "Ed25519VerificationKey2018",
      "controller": "did:web:gudustech.com",
      "publicKeyBase58": "4F47kpfCB2ogiQZrfVVCSNDxbws141k4qa9uzv8xZKTP",
      "publicKeyPem": "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAMCy3Rj3tpudd35jX+rYXmduOtbiCXimd3P31Al3qdxI=\n-----END PUBLIC KEY-----"
    }
  ],
  "authentication": ["did:web:gudustech.com#key-1"],
  "assertionMethod": ["did:web:gudustech.com#key-1"]
}
```

La même clé y figure **deux fois**, sous deux encodages. Ce n'est pas une
redondance mais une nécessité d'interopérabilité : Veramo lit `publicKeyBase58`
tandis que les composants MOSIP attendent `publicKeyPem`. Publier un seul format
rendait la vérification impossible pour l'un ou pour l'autre.

### B.2 Vocabulaire de l'attestation

Publié à l'adresse `https://gudustech.com/contexts/identite-nationale.jsonld`.
Ce fichier de 359 octets est celui dont le chapitre 5 montre qu'une erreur de
structure y avait ouvert une faille.

```json
{
  "@context": {
    "@version": 1.1,
    "@protected": true,
    "schema": "https://schema.org/",
    "gn": "https://gudustech.com/contexts/identite-nationale#",
    "IdentiteNationale": "gn:IdentiteNationale",
    "familyName": "schema:familyName",
    "givenName": "schema:givenName",
    "nationality": "schema:nationality",
    "uin": "gn:uin"
  }
}
```

**Le point décisif est que les quatre attributs sont déclarés à la racine.**
Dans la version fautive, ils étaient imbriqués sous le type
`IdentiteNationale` — une portée dite *type-scoped*. La canonicalisation les
écartait alors silencieusement du graphe signé : ils s'affichaient à l'écran
sans être couverts par la signature. Le déplacement de ces quatre lignes est
la totalité du correctif.

### B.3 Métadonnées de l'émetteur OpenID4VCI

Publiées à l'adresse `/api/auth/.well-known/openid-credential-issuer`. C'est ce
document que le portefeuille Inji Web lit pour découvrir ce que la plateforme
sait délivrer.

```json
{
  "credential_issuer": "http://host.docker.internal:3000/api/auth",
  "authorization_servers": ["http://host.docker.internal:3000/api/auth"],
  "credential_endpoint": "http://host.docker.internal:3000/api/auth/credential",
  "credential_configurations_supported": {
    "IdentiteNationaleCredential": {
      "format": "ldp_vc",
      "scope": "mosip_identity_vc_ldp",
      "cryptographic_binding_methods_supported": ["did:jwk"],
      "credential_signing_alg_values_supported": ["EdDSA"],
      "proof_types_supported": {
        "jwt": { "proof_signing_alg_values_supported": ["RS256", "ES256"] }
      },
      "order": ["familyName", "givenName", "nationality", "uin"],
      "credential_definition": {
        "type": ["IdentiteNationale", "VerifiableCredential"]
      }
    }
  }
}
```

Deux valeurs y sont **imposées par le portefeuille**, non choisies : le format
`ldp_vc` — MOSIP n'acceptant pas le format JWT en vérification — et la portée
`mosip_identity_vc_ldp`, codée en dur dans la configuration d'e-Signet. Elles
illustrent le propos du § 5.6.1 : la norme laisse ces champs libres, mais
l'implémentation qui doit dialoguer avec un tiers n'a pas le choix.

---

## Annexe C — Extraits de code décisifs

Quatre extraits suffisent à rendre compte des décisions les plus discutées du
mémoire. Le volume complet est d'environ 9 100 lignes.

### C.1 Dérivation déterministe des clés citoyennes

`services/auth-service/src/services/ssi.service.js`

```js
// Dérivation déterministe d'une clé privée Ed25519 (32 octets)
function deriverCle(label) {
  return crypto.createHash('sha256')
    .update(`${MASTER_SEED}:${label}`)
    .digest('hex');
}

// DID d'un citoyen (stable pour un UIN donné)
async function creerDidCitoyen(uin) {
  const agent = await getAgent();
  const identifier = await agent.didManagerCreate({
    provider: 'did:key',
    options: { keyType: 'Ed25519', privateKeyHex: deriverCle(`citoyen:${uin}`) },
  });
  return identifier.did;
}
```

Ces onze lignes portent le choix discuté au § 3.3.3. Un citoyen retrouve
toujours le même identifiant sans qu'aucune clé privée ne soit conservée — au
prix d'un modèle où l'État peut recalculer la clé de n'importe qui. La graine
`MASTER_SEED` est un secret d'environnement, absent du dépôt.

### C.2 Le vocabulaire, à la racine

`services/auth-service/src/services/ssi.service.js`

```js
const CONTEXTE_IDENTITE = {
  '@context': {
    '@version': 1.1,
    '@protected': true,

    schema: 'https://schema.org/',
    gn: `https://${DID_WEB_DOMAINE}/contexts/identite-nationale#`,

    IdentiteNationale: 'gn:IdentiteNationale',

    familyName:  'schema:familyName',
    givenName:   'schema:givenName',
    nationality: 'schema:nationality',
    uin:         'gn:uin',
  },
};
```

Version corrigée du vocabulaire décrit en B.2. La faille tenait entièrement à
l'endroit où les quatre dernières lignes étaient écrites.

### C.3 Liaison de l'attestation au portefeuille

`services/auth-service/src/services/oid4vci.service.js`

```js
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
  // … la clé publique de l'en-tête devient l'identifiant du sujet (did:jwk)
}
```

C'est le mécanisme par lequel l'attestation se trouve liée à **un** portefeuille :
celui-ci signe une preuve avec sa propre clé, dont l'émetteur dérive
l'identifiant du sujet. C'est aussi ce qui rend réversible le choix du § C.1 —
la clé du titulaire vient déjà du portefeuille.

### C.4 L'ordre des intergiciels

`services/demandes-service/src/routes/demandes.routes.js`

```js
// IMPORTANT : multer doit tourner AVANT checkConsent pour que req.body
// soit parsé (FormData) et que type_service_id soit lisible.
router.post('/',
  verifyToken(['CITOYEN']),
  upload.array('fichiers', 10),
  checkConsent,
  controller.soumettre
);
```

Trois lignes dans un ordre différent, et le contrôle de consentement lisait un
corps de requête vide : il laissait tout passer, en s'affichant correctement
dans l'interface. C'est le défaut rapporté au § 4.5, et la raison d'être du
principe « contrôle avant traitement » énoncé au § 3.7.

---

## Annexe D — Parcours OpenID Connect complet

Sortie intégrale du banc `tests/flux-esignet.py`. Le parcours est conduit
**par appels d'API, sans navigateur** : chaque protection du protocole est donc
franchie explicitement plutôt que par un clic.

```
ÉTAPE 1 — Contrôle de disponibilité
  e-Signet         HTTP 200 · statut « UP »
  registre MOSIP   HTTP 200 · statut « UP »
  jeton anti-CSRF  obtenu (96 caractères)

ÉTAPE 2 — Document de découverte OpenID Connect
  HTTP 200
  issuer                   http://localhost:8088
  authorization_endpoint   http://localhost:8088/authorize
  token_endpoint           http://host.docker.internal:8088/v1/esignet/oauth/v2/token
  userinfo_endpoint        http://localhost:8088/v1/esignet/oidc/userinfo
  jwks_uri                 http://localhost:8088/.well-known/jwks.json
  auth. du client          ['private_key_jwt']

ÉTAPE 3 — Ouverture de la transaction d'autorisation
  HTTP 200
  transactionId      yZ-PlDyhjYBLzzLPzSqLjDiSuLjWuMmxK6ud_H4Q1fM
  client reconnu     Guichet Unique — Republique de Guinee
  claims essentiels  ['name']
  claims facultatifs ['birthdate', 'gender', 'phone_number', 'email', 'picture']

ÉTAPE 4 — Demande d'un code à usage unique
  HTTP 200
  { "maskedEmail": "XXaXXuXXaX@guichet.gn",
    "maskedMobile": "XXXXXXX670472" }

ÉTAPE 5 — Validation de l'OTP
  HTTP 200
  { "consentAction": "CAPTURE" }

ÉTAPE 6 — Consentement du citoyen et délivrance du code
  HTTP 200
  code délivré       OGVMgAhuYF4zEnkplCZ5uEuN… (43 caractères)
  state renvoyé      identique à l'envoi : True

ÉTAPE 7 — Échange du code contre un jeton (private_key_jwt)
  audience lue dans la découverte :
      http://host.docker.internal:8088/v1/esignet/oauth/v2/token
  assertion signée par la clé privée du client
    en-tête  {"alg": "RS256", "typ": "JWT", "kid": "guichet-unique-key-1"}
    charge   iss=guichet-unique-gn  aud=<point de jeton publié>
             durée de vie 300 s · jti unique
  HTTP 200
  access_token       eyJraWQiOiJnUUhyTTRsRGdiWEkyenAw…
  token_type         Bearer · expire dans 3600 s
  id_token — nonce   identique à l'envoi : True

ÉTAPE 8 — Récupération de l'identité vérifiée (UserInfo)
  HTTP 200 · réponse signée (JWT)
  {
    "name": "Amadou Oury BAH",
    "phone_number": "+224622670472",
    "email": "amadou.bah@guichet.gn",
    "sub": "2v6yfkNHPgZFYUQpUKVeL3koZn8e9-En8OLx0PK52Qg",
    "iss": "http://localhost:8088/v1/esignet",
    "aud": "guichet-unique-gn"
  }

  L'UIN 96944662741625 n'apparaît PAS :
  « sub » est un pseudonyme propre au partenaire.

PARCOURS COMPLET RÉUSSI — 8 étapes, aucun navigateur
```

### Ce que l'étape 7 a appris

Cette exécution a d'abord **échoué**, avec un `invalid_client`. La cause tenait
à ce que le banc de test figeait l'audience de l'assertion à
`http://localhost:8088/…`, alors que le déploiement avait entre-temps changé
l'adresse du point de jeton pour rendre Mimoto capable de le joindre.

La correction consiste à **lire l'audience dans le document de découverte** au
lieu de l'écrire en dur — ce que prescrit d'ailleurs la RFC 7523 [11].

L'incident mérite d'être consigné parce qu'il illustre en petit la thèse du
chapitre 5 : rien n'était non conforme, ni du côté du client, ni du côté du
serveur. Une valeur d'adresse avait changé, et deux implémentations correctes
ont cessé de se comprendre.

---

## Annexe E — Banc de test de l'identité souveraine

Sortie intégrale du banc `tests/tests-veramo.js`, exécuté dans le conteneur
`guichet_auth`.

```
TEST 1 — Le DID du citoyen est-il stable ?
  1er appel      did:key:z6MkmKh7HxjqP67FfpJsAqVnXhL9s9KEtm6Jw55qGxuYR6A2
  2e appel       did:key:z6MkmKh7HxjqP67FfpJsAqVnXhL9s9KEtm6Jw55qGxuYR6A2
  identiques     true
  autre citoyen  did:key:z6MkrxR6rwzFfrpVtrDskzCPzcaKpLuxAi7DM54SKq6Uiwjy
  distinct       true

TEST 2 — L'émetteur : deux noms, une seule clé
  did:key        did:key:z6MkhhKAM4udWaJ9puQZM4T3HTmxRX8rTtzRXb4qqC6yUYEm
  did:web        did:web:gudustech.com
  clé publiée    4F47kpfCB2ogiQZrfVVCSNDxbws141k4qa9uzv8xZKTP
  formats publiés [ 'publicKeyBase58', 'publicKeyPem' ]

TEST 3 — Émission d'un credential au format JWT
  type de preuve JwtProof2020
  longueur JWT   638 caractères
  algorithme     EdDSA

TEST 4 — Émission d'un credential au format JSON-LD
  contextes      [ 'https://www.w3.org/2018/credentials/v1',
                   'https://gudustech.com/contexts/identite-nationale.jsonld' ]
  types          [ 'VerifiableCredential', 'IdentiteNationale' ]
  émetteur       "did:web:gudustech.com" (chaîne, exigée par MOSIP)
  preuve         Ed25519Signature2018
  méthode        did:web:gudustech.com#key-1
  attributs      id, familyName, givenName, nationality, uin

TEST 5 — Vérification cryptographique des deux formats
  JWT      {"verifie":true,"erreur":null}
  JSON-LD  {"verifie":true,"erreur":null}

TEST 6 — Un credential altéré est-il rejeté ?
  nom remplacé par DIALLO
  résultat       {"verifie":false,"erreur":"Verification error(s)."}
  → rejeté       true

TOUS LES TESTS SONT PASSÉS
```

Trois résultats appellent un commentaire.

**Le test 1** établit les deux propriétés qui conditionnent l'usage d'un
identifiant décentralisé : stabilité pour un même citoyen, distinction entre
citoyens. Sans la première, un citoyen perdrait ses attestations à chaque
connexion ; sans la seconde, deux personnes seraient confondues.

**Le test 4** montre que l'émetteur est déclaré comme une **chaîne** et non
comme un objet `{ "id": … }`. Le modèle W3C admet les deux ; les composants
MOSIP n'acceptent que la première. C'est l'une des neuf incompatibilités du
tableau 5.5.

**Le test 6** est celui qui compte. Un banc qui ne vérifie que les cas nominaux
ne prouve rien : c'est en éprouvant le rejet d'une attestation falsifiée que la
faille du § 5.5.1 a été découverte — à l'époque, ce test **passait** alors qu'il
aurait dû échouer.
