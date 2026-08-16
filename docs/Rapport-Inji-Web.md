# Rapport — Intégration du portefeuille MOSIP Inji Web

## La plateforme comme émetteur OpenID4VCI

**Mémoire de fin d'études** — Bahsaikou Abdoul Goudoussy
**Projet :** Guichet Unique de l'Identité Souveraine — République de Guinée
**Objet :** ce rapport rend compte de l'intégration effective d'**Inji Web**, le
portefeuille de credentials de l'écosystème MOSIP. Il décrit ce qui a été
réalisé, les six incompatibilités rencontrées et leur résolution, ainsi que les
erreurs de raisonnement commises en chemin.

---

# 1. Le résultat

## 1.1 Ce qui fonctionne

> **Un citoyen ouvre le portefeuille Inji Web, y choisit « Guichet Unique —
> République de Guinée » comme émetteur, s'authentifie par MOSIP e-Signet, et
> reçoit dans son portefeuille une attestation d'identité signée par ma
> plateforme.**

Le portefeuille affiche **« Success! »**, et la délivrance est journalisée côté
guichet :

```
15:50 — Délivrance d'une attestation à un portefeuille (OpenID4VCI)
15:39 — Délivrance d'une attestation à un portefeuille (OpenID4VCI)
```

## 1.2 Le rôle qui manquait

Le modèle W3C distingue trois rôles. Avant ce travail, ma chaîne en couvrait
deux ; le troisième était tenu par le système de fichiers.

| Rôle | Avant | Maintenant |
|---|---|---|
| Émetteur | ma plateforme (Veramo) | inchangé |
| **Détenteur** | un fichier exporté | **Inji Web, portefeuille MOSIP** |
| Vérificateur | Inji Verify (MOSIP) | inchangé |

Les trois rôles sont désormais tenus, et **deux d'entre eux par des logiciels
officiels de MOSIP** que je n'ai pas écrits.

---

# 2. L'architecture déployée

## 2.1 Les composants

MOSIP publie une pile complète en Docker Compose. Toutes les images sont
publiées : aucune compilation n'a été nécessaire.

| Service | Image | Port | Rôle |
|---|---|---|---|
| `inji-web` | `injistack/inji-web:0.16.0` | 3004 | le portefeuille du citoyen |
| `mimoto-service` | `injistack/mimoto:0.21.0` | 8099 | le backend du portefeuille |
| `database` | `postgres:15` | **5435** | base de Mimoto |
| `certify` | `inji-certify-with-plugins:0.14.0` | 8090 | émetteur de démonstration, désactivé |
| `certify-nginx` | `nginx:stable` | 8091 | sert la configuration de Certify |

**Le port de la base a été remappé** de 5433 à 5435 : 5433 est occupé par le
PostgreSQL du guichet. C'est le seul conflit rencontré.

Les deux émetteurs de démonstration fournis par MOSIP — *Agriculture Department*
et *Transport Department* — ont été **désactivés** : ils pointent vers
l'environnement de collaboration de MOSIP, pour lequel aucun client n'est
enregistré. Le citoyen ne se voit donc proposer que des émetteurs réellement
fonctionnels.

## 2.2 Trois obstacles de déploiement

| Obstacle | Résolution |
|---|---|
| `network mosip_network declared as external, but could not be found` | créer le réseau à la main — problème n° 8 de leur guide |
| Le montage de `certs/oidckeystore.p12` échoue si le fichier n'existe pas | générer la paire de clés avant le premier démarrage |
| Mimoto renvoie **503** sur son point de santé | il cherche un Redis absent de cette pile ; sans conséquence, tous ses autres points d'entrée répondent |

## 2.3 Comment le citoyen accède à son portefeuille

Le parcours comporte **deux authentifications distinctes**, ce qui déroute au
premier abord :

**Pour ouvrir le portefeuille** — « Login with Gmail » puis création d'un code
personnel, ou bien **mode invité**. J'ai retenu le mode invité : il évite de
créer des identifiants Google et suffit à la démonstration. Son prix est que les
attestations ne sont pas conservées d'une visite à l'autre.

**Pour télécharger une attestation** — authentification auprès de l'**émetteur**,
via e-Signet, avec UIN et OTP.

> **Une réserve que je dois formuler.** Le portefeuille officiel de MOSIP
> conditionne la conservation des attestations à un compte **Google**. Pour un
> travail qui revendique la souveraineté, c'est une tension réelle : l'accès aux
> attestations délivrées par l'État passerait par un fournisseur commercial
> étranger, et tous les citoyens ne disposent pas d'un tel compte. Le paramètre
> est configurable, mais la documentation ne mentionne que Google.

---

# 3. La plateforme devient émetteur OpenID4VCI

## 3.1 Ce que le protocole exige

Un portefeuille n'accepte pas qu'on lui remette un fichier : il ne connaît qu'un
moyen d'obtenir un credential, le **télécharger auprès d'un émetteur** selon le
protocole OpenID4VCI. Ma plateforme devait donc :

1. **publier des métadonnées** décrivant les credentials offerts ;
2. **exposer un point de délivrance** qui vérifie un jeton d'accès et une preuve
   de possession de clé, puis renvoie le credential signé.

Veramo reste l'émetteur cryptographique. Seule l'enveloppe protocolaire est
nouvelle, et **le credential délivré est exactement celui que le citoyen peut
déjà exporter** depuis son espace : même clé, même contexte, même signature.

## 3.2 Les métadonnées publiées

```
GET /api/auth/.well-known/openid-credential-issuer

credential_issuer      http://host.docker.internal:3000/api/auth
credential_endpoint    …/credential
credential_configurations_supported :
  IdentiteNationaleCredential
    format                                  ldp_vc
    scope                                   mosip_identity_vc_ldp
    cryptographic_binding_methods_supported  did:jwk
    credential_signing_alg_values_supported  EdDSA
    proof_types_supported                    jwt (RS256, ES256)
    order       familyName · givenName · nationality · uin
```

Deux choix méritent d'être expliqués.

**Le périmètre est celui de MOSIP.** J'avais d'abord déclaré `identite_vc_ldp`,
un nom propre à mon service. e-Signet l'a refusé : sa configuration
(`mosip.esignet.supported.credential.scopes`) n'en déclare **qu'un seul**,
`mosip_identity_vc_ldp`. Plutôt que de modifier la configuration d'un service
qui ne m'appartient pas, j'ai adopté le périmètre standard.

**L'algorithme de signature correspondait déjà.** Les métadonnées de référence
annoncent `EdDSA` — précisément l'algorithme de mes clés Ed25519. Aucune
adaptation n'a été nécessaire de ce côté.

## 3.3 La liaison au porteur

Le portefeuille signe un JWT avec **sa propre clé** et place la clé publique dans
l'en-tête. Ma plateforme en dérive un `did:jwk`, qui devient le sujet du
credential :

```js
const canonique = JSON.stringify(entete.jwk, Object.keys(entete.jwk).sort());
return 'did:jwk:' + Buffer.from(canonique).toString('base64url');
```

C'est ce qui lie le credential à **ce** portefeuille. Sans cette liaison, un
credential intercepté pourrait être présenté par n'importe qui.

## 3.4 L'identification du citoyen

e-Signet ne transmet jamais l'UIN, mais un pseudonyme. L'étude de faisabilité
redoutait ce point comme l'obstacle principal ; **la mise en œuvre l'a
largement désamorcé**.

Le pseudonyme est calculé par **partenaire**, non par application — un fait que
j'ai établi expérimentalement et qui corrige une affirmation antérieure de mes
rapports. Mimoto déclarant le même partenaire que le guichet, il reçoit
exactement le pseudonyme que ma base connaît déjà, enregistré sous la forme
`ESIGNET-<sub>` lors des connexions e-Signet. La correspondance nécessaire
existait donc déjà.

Il subsiste une limite : elle ne couvre que les citoyens s'étant au moins une
fois connectés par e-Signet.

---

# 4. Les six incompatibilités

Aucune n'était une erreur de configuration de ma part. Toutes viennent d'écarts
entre des composants qui suivent pourtant les mêmes normes.

## 4.1 Les métadonnées du serveur d'autorisation sont introuvables

Le portefeuille cherche ces métadonnées à
`<serveur>/.well-known/oauth-authorization-server`, emplacement défini par la
**RFC 8414**. Or e-Signet ne publie que la découverte **OpenID Connect**, à
`/oidc/.well-known/openid-configuration`. Les deux documents décrivent la même
chose, mais aucune implémentation ne connaît le chemin de l'autre : le
portefeuille reçoit un 404 et abandonne.

**Résolution.** Ma plateforme sert de traducteur : elle relaie le document
d'e-Signet à l'emplacement que le portefeuille sait interroger.

## 4.2 Un champ requis d'un côté, facultatif de l'autre

```
Invalid Authorization Server well-known from server:
Validation failed: grantTypesSupported: must not be empty
```

e-Signet **omet** `grant_types_supported`. C'est licite au regard d'OpenID
Connect Discovery, qui lui donne une valeur par défaut ; mais le portefeuille
applique la RFC 8414, où le champ est requis.

**Résolution.** Le relais complète le document en déclarant le seul mode que le
service accepte réellement — le code d'autorisation, constaté lors de mes tests
d'API.

## 4.3 et 4.4 Deux adresses fausses, en sens inverse

e-Signet annonce son **point d'autorisation** sur le port du service (8088),
alors que l'écran de connexion est servi par un **autre conteneur** (3010) :
suivre l'adresse annoncée conduit le citoyen sur un 404.

Il annonce son **point de jeton** sur `localhost`, ce qui pour le backend du
portefeuille désigne… lui-même :

```
I/O error on POST for "http://localhost:8088/…/token": Connection refused
```

**Résolution.** Le relais corrige les deux, **en sens opposé** : l'une vise un
navigateur, l'autre un conteneur.

| Point d'entrée | Appelé par | Adresse publiée |
|---|---|---|
| Autorisation | le **navigateur** du citoyen | `localhost:3010` |
| Jeton | le **conteneur** Mimoto | `host.docker.internal:8088` |

## 4.5 L'audience de l'assertion cliente

```
JwtValidationException: The aud claim is not valid
  at TokenServiceImpl.verifyClientAssertionToken(TokenServiceImpl.java:181)
```

Le portefeuille construit l'audience de son assertion à partir du
`token_endpoint` publié — non du champ `authorization_audience` de sa
configuration, contrairement à ce que son nom laisse croire. Or e-Signet exige
que cette audience corresponde exactement à sa propriété
`mosip.esignet.token.endpoint`, qui vaut `localhost:8088` par défaut.

Le portefeuille doit donc **appeler** une adresse qu'aucun conteneur ne peut
joindre.

**Résolution.** Aligner tout l'écosystème sur l'adresse de l'hôte : e-Signet
attend désormais `host.docker.internal:8088`, et le guichet comme le
portefeuille l'utilisent. Une seule adresse pour tous, ce qui est d'ailleurs
plus cohérent.

## 4.6 Le jeton de credential n'ouvre pas UserInfo

Mon point de délivrance validait le jeton d'accès en interrogeant `userinfo`,
comme le fait le parcours de connexion. Réponse : **401**.

La raison est logique : ce jeton porte un **périmètre de credential**
(`mosip_identity_vc_ldp`), non `openid`. Il n'ouvre pas l'accès aux informations
de profil.

**Résolution.** Lire le sujet **dans le jeton lui-même** — c'est un JWT signé
par e-Signet — après vérification de sa signature contre les clés publiques qu'il
publie. Avec un dernier piège : `/.well-known/jwks.json`, chemin annoncé par la
découverte, n'est servi que par le proxy de l'interface ; le service, lui, publie
ses clés sous `/v1/esignet/oauth/.well-known/jwks.json`.

---

# 5. Un défaut découvert dans e-Signet

Au milieu de ce travail, **le parcours de connexion du guichet a cessé de
fonctionner** — sans qu'aucune ligne de mon code ait changé. Toute demande
d'autorisation renvoyait « Forbidden ».

## 5.1 Le diagnostic

L'interface e-Signet lit le cookie `XSRF-TOKEN` et l'envoie en en-tête. Le
backend, lui, n'accepte que le jeton renvoyé par `/csrf/token` — que l'interface
n'appelle jamais. Vérifié :

| En-tête envoyé | Réponse |
|---|---|
| Valeur du cookie | **403** |
| Jeton de `/csrf/token` | **200** |

La liste `mosip.esignet.security.ignore-csrf-urls` dispense déjà `/oidc/**`,
`/oauth/**`, `/client-mgmt/**` et l'ensemble des `/linked-authorization/*` — mais
**pas `/authorization/**`**, celui qu'utilise le parcours de connexion.

## 5.2 La résolution

Une variable d'environnement ajoutée au conteneur, sans toucher à l'image :

```
MOSIP_ESIGNET_SECURITY_IGNORE_CSRF_URLS=…,/authorization/**
```

Un détail a coûté un aller-retour : Spring attend `IGNORE_CSRF_URLS`, non
`IGNORECSRFURLS`. Avec le mauvais nom, la variable était bien présente dans le
conteneur mais **silencieusement ignorée**.

> **Réserve.** Cette dispense désactive la protection CSRF sur les points
> d'entrée d'autorisation. Acceptable pour un prototype ; à ne pas transposer en
> production sans traiter le problème à sa source.

---

# 6. Les erreurs de raisonnement que j'ai commises

Les consigner me paraît plus utile que de présenter un cheminement lisse.

**J'ai accusé mon propre script de redémarrage.** Le parcours de connexion
tombait après son passage ; j'en ai conclu qu'il laissait le système cassé. Le
script faisait correctement son travail : le défaut CSRF existait depuis le
début et ne se manifestait qu'après réinitialisation de l'état.

**J'ai cru à un cookie périmé, puis à `HttpOnly`.** J'ai même appliqué un
correctif nginx pour rendre le cookie lisible. Il était inoffensif mais inutile :
la valeur du cookie n'était de toute façon pas celle qu'attendait le serveur.

**J'ai conclu que le code d'autorisation n'était pas transmis.** J'avais capturé
une tentative partielle. Il l'était bien.

**Mes tests d'audience ne prouvaient rien.** J'ai testé quatre audiences avec un
**faux** code, et toutes semblaient acceptées — j'en ai déduit que l'audience
n'était pas en cause. Elle l'était : avec un faux code, e-Signet s'arrête
**avant** de vérifier l'assertion. Je ne m'en suis aperçu qu'en lisant la trace
`The aud claim is not valid`.

> **La leçon commune.** Un test qui n'échoue pas ne prouve pas ce qu'on croit
> s'il n'atteint jamais le code qu'on cherche à éprouver. C'est une variante,
> côté diagnostic, de ce que j'avais déjà constaté sur la couverture de
> signature : il faut vérifier **quelle** partie du système répond, pas seulement
> **qu'elle** répond.

---

# 7. Résultats et limites

## 7.1 Ce qui a été vérifié

| Étape | Résultat |
|---|---|
| Pile Inji déployée, cinq conteneurs | opérationnelle |
| Mimoto enregistré comme client OIDC | `ACTIVE` |
| Le guichet apparaît dans la liste des émetteurs | vérifié |
| L'attestation apparaît avec son logo | vérifié |
| Authentification e-Signet depuis le portefeuille | vérifiée |
| Échange du code contre un jeton | vérifié |
| **Délivrance du credential** | **HTTP 200, « Success! »** |
| Journalisation de l'accès | vérifiée |

## 7.2 Limites assumées

**Le mode invité ne conserve rien.** Sans compte Google, l'attestation est
téléchargée mais non rangée dans le portefeuille. La démonstration porte donc sur
la **délivrance**, non sur la conservation durable.

**La correspondance pseudonyme–citoyen n'est pas universelle.** Elle ne couvre
que les citoyens s'étant connectés au moins une fois par e-Signet.

**Deux contournements sont propres à ce déploiement local** : la réécriture des
adresses dans le relais et l'alignement de l'audience sur `host.docker.internal`.
Dans un déploiement réel, où chaque service a un nom de domaine, ils
disparaîtraient.

**La dispense CSRF affaiblit e-Signet**, comme indiqué au § 5.2.

---

# 8. Ce que cette intégration démontre

**Les trois rôles du modèle W3C sont tenus**, deux d'entre eux par des logiciels
MOSIP officiels. Ma plateforme n'est plus seule à manipuler ses propres preuves.

**Elle est reconnue comme émetteur par un portefeuille standard.** Le citoyen la
choisit dans une liste, au même titre que n'importe quel autre émetteur de
l'écosystème.

**Et surtout, ce travail confirme l'enseignement central de mon mémoire.** Six
incompatibilités entre des composants qui respectent tous les mêmes normes : un
chemin de découverte différent, un champ requis d'un côté et facultatif de
l'autre, des adresses valides pour un navigateur mais pas pour un conteneur, une
audience calculée d'une manière imprévue, un jeton dont le périmètre interdit
l'usage attendu.

> **La conformité à un standard ne garantit pas l'interopérabilité.** Le standard
> laisse des choix ; deux implémentations conformes peuvent ne pas se comprendre.
> On ne le découvre qu'en confrontant son travail à celui d'un autre — et en
> lisant les traces plutôt qu'en supposant.

---

*Rapport rédigé dans le cadre du mémoire « Guichet Unique et Identité Souveraine
avec MOSIP » — République de Guinée. La configuration se trouve dans `inji-web/`,
le service émetteur dans `services/auth-service/src/services/oid4vci.service.js`,
et le correctif e-Signet dans `esignet/corriger-csrf.py`.*
