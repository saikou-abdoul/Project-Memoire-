# Rapport — Intégration de MOSIP e-Signet dans le Guichet Unique

**Projet :** Guichet Unique de l'Identité Souveraine — République de Guinée.
**Objet :** ce rapport décrit le déploiement du **véritable service
d'authentification MOSIP e-Signet** et son intégration effective dans ma
plateforme, depuis la motivation jusqu'au test de bout en bout, en passant par
les obstacles techniques rencontrés et la manière dont je les ai résolus.

---

# PARTIE I — Pourquoi e-Signet

## 1. Le reproche fait à mon prototype

Jusqu'à ce stade, ma plateforme s'appuyait sur un **service MOSIP simulé** que
j'avais écrit moi-même (`mosip.service.js`). Ce service imitait fidèlement les
API de MOSIP — demande d'OTP, validation, retour eKYC — mais il restait **mon
propre code** : rien ne prouvait que la plateforme savait dialoguer avec le vrai
logiciel.

C'est exactement la remarque de mon encadreur : il voulait **plus de MOSIP**,
c'est-à-dire une preuve que l'architecture tient face au logiciel réel, et pas
seulement face à une imitation que j'aurais taillée à ma convenance.

Le problème était que **MOSIP dans son intégralité** (registration, ID
repository, IDA, partner management, Kernel…) représente plusieurs dizaines de
microservices, un déploiement Kubernetes conséquent et des ressources matérielles
que je n'ai pas. Déployer MOSIP « en entier » n'était pas réaliste.

## 2. Le composant que j'ai retenu

MOSIP est **modulaire**. Parmi ses briques, **e-Signet** est celle qui
m'intéresse directement : c'est le **service d'authentification** officiel de
l'écosystème MOSIP (dépôt `github.com/mosip/esignet`). Son rôle est précisément
celui dont ma plateforme a besoin :

> permettre à un service tiers — ici le Guichet Unique — d'authentifier un
> citoyen auprès du registre national **sans jamais manipuler ses données
> d'authentification**, au moyen du protocole standard **OpenID Connect**.

C'est le composant qui, dans un déploiement national, fait le lien entre les
services publics en ligne et le registre d'identité. C'est donc **le bon point
d'entrée** : celui qui prouve l'interopérabilité, sans exiger de déployer tout
MOSIP.

## 3. Ce que ce choix démontre

| Avant (mock) | Après (e-Signet) |
|---|---|
| Service d'authentification écrit par moi | **Logiciel MOSIP officiel**, images publiées par MOSIP |
| Protocole propriétaire, inventé pour le prototype | **OpenID Connect**, standard IETF/OpenID Foundation |
| La plateforme voit l'UIN en clair | La plateforme reçoit un **pseudonyme**, jamais l'UIN |
| Confiance = « croyez ma base de données » | Confiance = **signature cryptographique** vérifiable |

L'intégration est **additive** : les parcours existants (OTP via le mock,
empreinte biométrique, mot de passe agent) restent en place et fonctionnels.
e-Signet vient s'ajouter comme **second parcours citoyen**.

---

# PARTIE II — Déploiement d'e-Signet

## 4. Les services déployés

J'ai déployé e-Signet à partir du `docker-compose` officiel du dépôt MOSIP.
Cinq conteneurs sont mis en route :

| Service | Port | Rôle |
|---|---|---|
| `esignet` | 8088 | service d'authentification OIDC — le cœur |
| `esignet-ui` | 3010 | interface de connexion officielle (React) |
| `mock-identity-system` | 8082 | registre d'identité fourni par MOSIP |
| `database` | 5455 | PostgreSQL propre à e-Signet |
| `redis` | 6380 | cache des transactions d'authentification |

**Une précision importante et honnête** : le `mock-identity-system` est lui aussi
un composant *mock*, mais — différence essentielle — **il est fourni par MOSIP**,
pas écrit par moi. Il joue le rôle du registre national, inaccessible
publiquement pour des raisons évidentes de souveraineté. Le service
d'authentification, lui, est bien le **vrai e-Signet**.

Autrement dit : la **chaîne d'authentification est réelle**, seule la **source
des données d'identité** est simulée — et par MOSIP lui-même.

## 5. Les obstacles de déploiement

Trois conflits ont dû être résolus, consignés dans un fichier de surcharge
`local-override.yml` :

| Problème | Cause | Correction |
|---|---|---|
| Port 3000 occupé | L'API Gateway de mon guichet l'utilise déjà | e-Signet UI exposée sur **3010** |
| Port 6379 occupé | Le Redis de mon guichet l'utilise déjà | Redis e-Signet exposé sur **6380** |
| Images incompatibles | Images MOSIP publiées en **amd64**, mon Mac est en **arm64** | `platform: linux/amd64` (émulation) |

Le premier point m'a coûté du temps : en Docker Compose, une liste `ports:`
déclarée dans un fichier de surcharge est **fusionnée** avec celle du fichier de
base, pas remplacée. Déclarer `- 3010:3000` ajoutait donc simplement une
redirection sans supprimer celle sur 3000, et le conflit persistait. La solution
est la directive **`!override`** :

```yaml
esignet-ui:
  platform: linux/amd64
  ports: !override
    - 3010:3000
```

## 6. Création d'un citoyen dans le registre MOSIP

J'ai enregistré une identité guinéenne de test dans le `mock-identity-system` :
**Amadou Oury BAH**, UIN `96944662741625`, téléphone `+224622670472`.

L'API de création est stricte et m'a renvoyé plusieurs erreurs successives, dont
chacune m'a appris quelque chose sur le modèle de données MOSIP :

| Erreur reçue | Cause réelle |
|---|---|
| `invalid_zone` | Le champ ne s'appelle pas `zone` mais `zoneInfo` |
| `invalid_preferredlang` | Les champs `preferredLang` et `locale` sont obligatoires |
| `invalid_individualbiometrics` | Le champ doit être **omis** si aucune biométrie n'est fournie |
| `requestTime: invalid_request` | L'horodatage doit être **proche de l'heure courante**, au format `AAAA-MM-JJTHH:MM:SS.mmmZ` |

Ce dernier point est un mécanisme **anti-rejeu** : MOSIP refuse une requête dont
l'horodatage est trop ancien, pour empêcher qu'une requête interceptée soit
rejouée plus tard.

## 7. Enregistrement du Guichet Unique comme client OIDC

Pour qu'e-Signet accepte d'authentifier des citoyens pour mon compte, ma
plateforme doit être **enregistrée comme client OIDC**.

J'ai généré une **paire de clés RSA** (`kid : guichet-unique-key-1`) et réparti
les rôles selon le principe asymétrique :

- e-Signet conserve la **clé publique** ;
- ma plateforme conserve la **clé privée** et signe ses requêtes avec.

C'est la méthode d'authentification **`private_key_jwt`**, plus robuste qu'un
simple `client_secret` : aucun secret partagé ne circule sur le réseau, et
e-Signet vérifie une **signature** au lieu de comparer un mot de passe.

```bash
# 1) jeton anti-CSRF
CSRF=$(curl -s -c cookies.txt http://localhost:8088/v1/esignet/csrf/token \
       | python3 -c "import sys,json;print(json.load(sys.stdin)['token'])")

# 2) enregistrement du client
curl -b cookies.txt -X POST http://localhost:8088/v1/esignet/client-mgmt/client \
     -H "Content-Type: application/json" -H "X-XSRF-TOKEN: $CSRF" \
     -d @create-oidc-client.json
```

**Client enregistré :**

| Paramètre | Valeur |
|---|---|
| `clientId` | `guichet-unique-gn` |
| `clientName` | Guichet Unique — Republique de Guinee |
| statut | `ACTIVE` |
| `redirectUris` | `http://localhost:4000/#/esignet/callback` |
| `clientAuthMethods` | `private_key_jwt` |
| `authContextRefs` | `mosip:idp:acr:generated-code`, `mosip:idp:acr:password` |

La **clé privée n'est pas versionnée** (`.gitignore`) : elle est montée en
lecture seule dans le conteneur `auth-service`. En production, elle serait
conservée dans un gestionnaire de secrets.

---

# PARTIE III — Le flux d'authentification

## 8. Vue d'ensemble

```
   Citoyen              Guichet Unique                    MOSIP e-Signet
      │                       │                                  │
      │ 1. clic « e-Signet »  │                                  │
      ├──────────────────────►│                                  │
      │                       │ 2. GET /auth/esignet/url         │
      │                       │    (génère state + nonce)        │
      │ 3. redirection vers la page officielle e-Signet          │
      ├─────────────────────────────────────────────────────────►│
      │                       │                                  │
      │ 4. saisie UIN → OTP → consentement                       │
      │◄────────────────────────────────────────────────────────►│
      │                       │                                  │
      │ 5. retour ?code=…&state=…                                │
      │◄─────────────────────────────────────────────────────────┤
      ├──────────────────────►│                                  │
      │                       │ 6. POST /token                   │
      │                       │    + assertion signée RS256      │
      │                       ├─────────────────────────────────►│
      │                       │◄─────────────────────────────────┤
      │                       │    access_token + id_token       │
      │                       │                                  │
      │                       │ 7. GET /userinfo (Bearer)        │
      │                       ├─────────────────────────────────►│
      │                       │◄─────────────────────────────────┤
      │                       │    identité vérifiée             │
      │                       │                                  │
      │  8. session ouverte : DID Veramo + Verifiable Credential │
      │◄──────────────────────┤                                  │
```

## 9. Détail de chaque étape

**Étape 1–2 — Préparation.** Le citoyen clique sur « Se connecter avec MOSIP
e-Signet ». Le frontend appelle `GET /api/auth/esignet/url`. Le backend construit
l'URL d'autorisation et génère deux valeurs aléatoires :

- le **`state`**, mémorisé côté navigateur, sert à vérifier au retour que la
  réponse correspond bien à *ma* demande — c'est la protection **anti-CSRF** ;
- le **`nonce`**, transmis à e-Signet, sera réinjecté dans le jeton d'identité :
  il empêche qu'un jeton légitime obtenu ailleurs soit **rejoué** chez moi.

**Étape 3 — Redirection.** Le citoyen quitte ma plateforme pour la page de
connexion officielle e-Signet. C'est le point capital : **il ne saisit jamais ses
identifiants chez moi**. Cette page affiche le nom **et le logo** de mon service
— « Guichet Unique — Republique de Guinee » — face au logo e-Signet, ce qui
confirme que le client OIDC est bien reconnu.

> Ce détail visuel n'est pas cosmétique : il **rassure le citoyen**. Il voit
> explicitement quel service demande à l'authentifier, ce qui est la première
> défense contre l'hameçonnage. J'ai donc créé un logo dédié
> (`frontend/public/logo-guichet.svg` : édifice public et bandeau tricolore
> guinéen) et je l'ai déclaré comme `logoUri` du client OIDC — auparavant, le
> `logoUri` pointait vers un favicon inexistant et la page affichait une image
> cassée.

**Étape 4 — Authentification.** Le citoyen saisit son UIN. e-Signet interroge le
registre, envoie un OTP au téléphone et à l'email associés (affichés masqués :
`XXXXXXX670472`), puis affiche un **écran de consentement** listant les données
demandées : nom, date de naissance, genre, téléphone, email, photo. Le citoyen
autorise ou refuse, **champ par champ**.

> Ce détail est remarquable : e-Signet applique nativement le **consentement
> granulaire** que j'avais implémenté de mon côté dans le guichet. Les deux
> systèmes partagent la même philosophie, ce qui conforte mes choix de
> conception.

**Étape 5 — Retour avec un code.** e-Signet renvoie le citoyen vers
`http://localhost:4000/#/esignet/callback?code=…&state=…`. Le code est
**à usage unique et de courte durée** ; il ne contient aucune donnée personnelle.

**Étape 6 — Échange du code.** Mon backend appelle le *token endpoint* en
présentant une **assertion client** : un JWT qu'il signe lui-même avec sa clé
privée en RS256. e-Signet la vérifie avec la clé publique enregistrée. En
échange, il délivre un `access_token` et un `id_token`.

**Étape 7 — Récupération de l'identité.** Muni de l'`access_token`, mon backend
interroge le *UserInfo endpoint* et reçoit l'identité vérifiée, signée par
e-Signet.

**Étape 8 — Ouverture de session.** Mon backend normalise ces données au format
interne, puis appelle la même fonction que les autres parcours,
`_creerSessionCitoyen()` : création ou mise à jour du citoyen, génération du
**DID Veramo**, émission du **Verifiable Credential**, initialisation des
consentements, journalisation de l'accès et émission du JWT de session.

---

# PARTIE IV — L'implémentation

## 10. Côté backend (`auth-service`)

J'ai créé un service dédié, `src/services/esignet.service.js`, et deux points
d'entrée dans le contrôleur d'authentification :

| Route | Rôle |
|---|---|
| `GET /api/auth/esignet/url` | construit l'URL d'autorisation, génère `state` et `nonce` |
| `POST /api/auth/esignet/callback` | échange le code, récupère l'identité, ouvre la session |

Le cœur du service est la **construction de l'assertion client** :

```js
function assertionClient() {
  const maintenant = Math.floor(Date.now() / 1000);
  const pem = clePriveePem();
  return jwt.sign(
    {
      iss: CLIENT_ID,          // c'est moi qui émets
      sub: CLIENT_ID,          // …à propos de moi-même
      aud: TOKEN_URL_PUBLIC,   // destinée au token endpoint d'e-Signet
      iat: maintenant,
      exp: maintenant + 300,   // valable 5 minutes
      jti: crypto.randomUUID() // identifiant unique : anti-rejeu
    },
    pem,
    { algorithm: 'RS256', keyid: _kid }
  );
}
```

Chaque champ a une raison d'être : `exp` limite la fenêtre d'exploitation d'une
assertion interceptée, `jti` empêche de la rejouer, `aud` empêche de la
présenter à un autre service.

Le point d'entrée de retour réutilise entièrement la logique existante :

```js
const jetons    = await esignetService.echangerCode(code);
const userinfo  = await esignetService.recupererIdentite(jetons.access_token);
const identite  = esignetService.versIdentiteInterne(userinfo);
// … rattachement du citoyen …
return _creerSessionCitoyen(uin, identite, 'Authentification via MOSIP e-Signet (OIDC)');
```

C'est un choix d'architecture assumé : **quel que soit le moyen
d'authentification** — OTP, empreinte, e-Signet — la suite du traitement est
identique. Le DID, le credential, les consentements et la traçabilité sont
produits de la même manière.

## 11. Côté frontend

Deux ajouts seulement :

- un bouton **« Se connecter avec MOSIP e-Signet »** sur la page de connexion,
  sous un séparateur « ou », qui laisse les parcours OTP et empreinte intacts ;
- une route `#/esignet/callback` (`EsignetCallbackPage.jsx`) qui **vérifie le
  `state`** avant de transmettre le code au backend :

```js
const attendu = sessionStorage.getItem('esignet_state');
if (attendu && state && attendu !== state) {
  return setErreur('Le paramètre « state » ne correspond pas — connexion interrompue par sécurité.');
}
```

Une subtilité liée à mon routeur : la plateforme utilise **HashRouter**, donc les
paramètres arrivent **après le `#`** (`#/esignet/callback?code=…`) et non dans
`window.location.search`. Il a fallu les extraire de `window.location.hash`.

## 12. Configuration

```
ESIGNET_ENABLED=true
ESIGNET_URL=http://host.docker.internal:8088     # adresse réseau appelée
ESIGNET_PUBLIC_URL=http://localhost:8088         # issuer public (champ « aud »)
ESIGNET_UI_URL=http://localhost:3010
ESIGNET_CLIENT_ID=guichet-unique-gn
ESIGNET_REDIRECT_URI=http://localhost:4000/#/esignet/callback
ESIGNET_PRIVATE_KEY_PATH=/app/esignet/client-private.jwk.json
```

Le conteneur `auth-service` reçoit la clé privée en lecture seule
(`./esignet:/app/esignet:ro`) et joint la pile e-Signet — qui tourne dans un
projet Docker séparé — via `host.docker.internal`.

---

# PARTIE V — Les deux difficultés techniques

## 13. `invalid_client` — l'audience de l'assertion

Au premier essai complet, l'authentification aboutissait côté e-Signet (OTP
validé, consentement donné), mais l'échange du code échouait :

```
[esignetCallback] {"error":"invalid_client","error_description":"invalid_client"}
```

Le message est trompeur : le client **était** correctement enregistré et actif.

**La cause.** Mon conteneur joint e-Signet par `host.docker.internal:8088`. Je
construisais donc l'audience de l'assertion à partir de cette adresse. Or
e-Signet valide le champ `aud` contre son **issuer public**, déclaré dans son
document de découverte :

```json
{
  "issuer": "http://localhost:8088",
  "token_endpoint": "http://localhost:8088/v1/esignet/oauth/v2/token"
}
```

`host.docker.internal:8088` et `localhost:8088` désignent la même machine, mais
ce sont **deux chaînes différentes** — et la validation est une comparaison
littérale, comme le veut la spécification OIDC.

**La correction.** Séparer les deux notions par deux variables distinctes :

```js
const TOKEN_URL        = `${BASE_URL}/…`;    // adresse réellement appelée
const TOKEN_URL_PUBLIC = `${PUBLIC_URL}/…`;  // audience déclarée dans l'assertion
```

C'est un piège classique des déploiements conteneurisés, où l'adresse **réseau**
et l'adresse **d'identité** d'un service divergent.

## 14. Le `sub` n'est pas l'UIN

Une fois la connexion réussie, j'ai constaté que la carte d'identité de mon
citoyen n'affichait pas `96944662741625` mais **`ESIGNET-2v6yfkNHPgZF`**.

Ce n'est pas un défaut : c'est **délibéré et souhaitable**. e-Signet ne
communique **jamais l'UIN** au service client. Il renvoie dans le champ `sub` un
**pseudonyme propre à chaque client OIDC** — le même citoyen aura un `sub`
différent sur le portail des impôts et sur celui de la santé.

Les conséquences sont considérables :

- le Guichet Unique apprend que **l'identité est certifiée par l'État** sans
  jamais obtenir l'identifiant national ;
- **deux services ne peuvent pas recouper leurs fichiers** à partir du `sub`
  pour reconstituer le profil complet d'un citoyen ;
- c'est l'application concrète du principe de **minimisation des données**
  (RGPD, article 5) et du *privacy by design*.

**Ma gestion.** Au retour d'e-Signet, la plateforme tente de rattacher le
citoyen à un compte existant par **email ou téléphone**. À défaut, elle crée un
compte identifié par `ESIGNET-<sub>`.

> Cette contrainte est en réalité un **argument fort pour la soutenance** : elle
> montre concrètement ce que le mock ne pouvait pas montrer, à savoir qu'un vrai
> fournisseur d'identité protège l'identifiant national là où mon mock le
> divulguait sans réserve.

## 14 bis. Deux registres, deux populations

En testant avec d'autres citoyens, e-Signet a refusé la connexion :

```
invalid_individual_id — Failed to send otp
```

**La cause est structurelle, pas accidentelle.** Le Guichet Unique et e-Signet
possèdent **chacun leur registre** : ma base comptait 15 citoyens, le registre
MOSIP un seul — celui que j'avais créé à la main. Un citoyen inscrit au guichet
n'existe tout simplement pas pour MOSIP.

C'est le comportement correct : un guichet ne peut pas inscrire quelqu'un dans
le registre national ; seul l'État le peut, après enrôlement biométrique. J'ai
donc écrit `enroler-citoyens.py`, qui reproduit ce que ferait un centre
d'enrôlement en enregistrant les citoyens du guichet dans le registre MOSIP.
Le script est idempotent et a enrôlé 13 citoyens en une passe.

> À retenir : ce n'était pas un bogue. C'est la conséquence directe du fait que
> **l'autorité d'identité n'est plus ma plateforme**. Avec mon mock, cette
> question ne se posait même pas puisque je lisais ma propre base.

## 14 ter. Le consentement peut vider l'identité

En rejouant le parcours, j'ai refusé tous les champs sur l'écran de consentement
d'e-Signet. Résultat : la connexion a **réussi**, mais le `UserInfo` ne
contenait que le `sub`. Ma plateforme a créé un compte **sans nom, sans
téléphone, sans email** — un compte fantôme, et sans téléphone elle n'a même pas
pu le rattacher au citoyen déjà connu.

J'ai corrigé sur deux niveaux, selon le principe de la défense en profondeur :

**En amont**, la requête d'autorisation déclare désormais le nom comme claim
**essentiel** — e-Signet verrouille alors ce champ sur l'écran de consentement :

```js
const claims = {
  userinfo: {
    name:         { essential: true  },   // indispensable à toute démarche
    phone_number: { essential: false },   // sert seulement au rattachement
    email:        { essential: false },
  },
};
```

**En aval**, le point d'entrée de retour refuse la session si le nom est absent,
avec un message qui explique quoi faire plutôt qu'une erreur technique.

C'est un arbitrage intéressant à défendre : **le consentement n'est pas absolu**.
Un citoyen peut refuser de partager sa photo ou sa date de naissance, mais un
service qui doit délivrer un acte d'état civil ne peut pas travailler sans nom.
Le rôle de l'`essential claim` est précisément de rendre cette frontière
explicite et lisible pour le citoyen, au lieu de la laisser échouer plus tard.

---

# PARTIE VI — Résultats

## 15. Test de bout en bout

Le parcours complet a été exécuté et vérifié :

| Étape | Résultat observé |
|---|---|
| Clic sur le bouton | Redirection vers `localhost:3010/authorize` |
| Page e-Signet | Affiche « Guichet Unique — Republique de Guinee is requesting authentication » |
| Saisie de l'UIN `96944662741625` | Citoyen trouvé, OTP envoyé (`XXXXXXX670472`, `XXaXXuXXaX@guichet.gn`) |
| Saisie de l'OTP | Écran de consentement à six champs |
| Consentement accordé | Retour sur `localhost:4000/#/esignet/callback?code=…` |
| Échange du code | `access_token` + `id_token` obtenus |
| UserInfo | Identité vérifiée reçue |
| Session | **Amadou Oury BAH** connecté à son espace citoyen |

Contrôles en base de données :

```
uin                  | nom | prenom      | telephone     | did
ESIGNET-2v6yfkNHPgZF | BAH | Amadou Oury | +224622670472 | did:key:z6MknpHwV1wJYJyfsqpr6ZNW…
```

```
service_nom                              | contexte
MOSIP Identity Service — IIIT Bangalore  | Authentification via MOSIP e-Signet (OIDC)
```

Tout s'est enchaîné correctement : le citoyen a reçu un **DID Veramo réel**
(`did:key:` sur courbe Ed25519), un **Verifiable Credential signé**, ses
consentements par ministère, et l'accès est **tracé** dans l'historique
consultable par le citoyen lui-même.

## 16. Non-régression

Les parcours préexistants ont été vérifiés après l'intégration : **connexion par
OTP**, **connexion par empreinte**, **connexion agent par mot de passe** — tous
fonctionnels. L'intégration est strictement **additive**.

---

# PARTIE VII — Analyse

## 17. Ce que l'intégration démontre

**Interopérabilité réelle.** Ma plateforme dialogue avec un logiciel MOSIP
officiel via un protocole standard. Elle pourrait, sans modification de code,
être branchée sur un déploiement national d'e-Signet : seules les variables
d'environnement changeraient.

**Séparation des responsabilités.** L'authentification appartient au
fournisseur d'identité ; le guichet ne gère que le service rendu. C'est
l'architecture attendue d'un guichet unique gouvernemental.

**Défense en profondeur.** Le parcours enchaîne plusieurs mécanismes :
`state` (anti-CSRF), `nonce` (anti-rejeu du jeton), assertion signée à durée de
vie limitée avec `jti` unique (anti-rejeu de l'assertion), code d'autorisation à
usage unique, et consentement explicite du citoyen.

**Complémentarité avec Veramo.** Les deux briques ne se recouvrent pas, elles
s'enchaînent :

| Brique | Rôle | Réponse à la question |
|---|---|---|
| **e-Signet** | authentifier | « Cette personne est-elle bien celle qu'elle prétend être ? » |
| **Veramo** | attester | « Puis-je prouver à un tiers ce que l'État a certifié ? » |

e-Signet **vérifie l'identité auprès de l'État** ; Veramo **transforme cette
vérification en preuve portable** que le citoyen détient et présente à qui il
veut, sans repasser par l'État.

## 18. Limites assumées

Je dois être transparent sur trois points :

1. **Le registre d'identité reste simulé** — mais par le `mock-identity-system`
   *de MOSIP*, pas par moi. Un registre national réel n'est pas accessible
   publiquement, ce qui est normal.
2. **Le déploiement est local**, sur une seule machine, en HTTP. Un déploiement
   réel exigerait HTTPS, un nom de domaine, des certificats et un HSM pour la
   clé privée.
3. **La signature du jeton UserInfo n'est pas encore vérifiée** côté plateforme :
   je décode le JWT sans contrôler sa signature contre le JWKS d'e-Signet. Sur
   un réseau local en HTTP cela reste acceptable, mais c'est le premier point à
   corriger avant toute mise en production.

## 19. Perspectives

- **Vérifier la signature du jeton UserInfo** contre `/.well-known/jwks.json`.
- **Activer l'authentification biométrique d'e-Signet** (`acr` de type
  empreinte), qu'e-Signet prend en charge nativement via SBI.
- **Passer en HTTPS** et déplacer la clé privée dans un gestionnaire de secrets.
- **Rattacher le pseudonyme** : proposer au citoyen, lors de sa première
  connexion e-Signet, de lier son compte existant plutôt que d'en créer un.

---

# 20. Conclusion

L'objectif fixé par mon encadreur — **davantage de MOSIP réel** — est atteint sur
la partie qui compte pour un guichet unique : **l'authentification**.

Ma plateforme ne se contente plus d'imiter MOSIP : elle **dialogue avec le
logiciel MOSIP officiel**, selon un protocole standard, avec une authentification
cryptographique par clé asymétrique, et elle en tire une session complète —
identité vérifiée, DID, credential signé, consentements, traçabilité.

Le fait même que l'intégration ait révélé des contraintes que mon mock ignorait
— la validation stricte de l'audience, la pseudonymisation de l'identifiant
national — est la meilleure démonstration que le service en face **n'est plus le
mien**.

---

*Rapport rédigé dans le cadre du mémoire « Guichet Unique et Identité Souveraine
avec MOSIP » — République de Guinée.*
