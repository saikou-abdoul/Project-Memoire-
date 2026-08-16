# Rapport de validation par tests d'API

## Mise en œuvre de MOSIP e-Signet et de Veramo

**Mémoire de fin d'études** — Bahsaikou Abdoul Goudoussy
**Projet :** Guichet Unique de l'Identité Souveraine — République de Guinée
**Objet :** ce rapport rend compte de la mise en œuvre de l'authentification
fédérée **MOSIP e-Signet** et de l'identité souveraine **Veramo**, non par une
description de code, mais par l'**exécution de tests d'API** dont les requêtes
et les réponses réelles sont reproduites.

---

# 1. La démarche

## 1.1 Pourquoi tester par API plutôt que par l'interface

Une démonstration à l'écran prouve qu'un parcours fonctionne. Elle ne dit rien
de **ce qui se passe entre les systèmes** : quels appels, quels paramètres,
quelles vérifications, quels refus.

J'ai donc écrit deux bancs de test qui rejouent les mécanismes sans navigateur :

| Banc | Objet | Fichier |
|---|---|---|
| Parcours OIDC complet | 8 appels successifs à e-Signet | `tests/flux-esignet.py` |
| Service SSI | 6 tests sur DID, émission, vérification | `tests/tests-veramo.js` |
| Diagnostic de couverture | quels champs la signature protège-t-elle | `tests/diagnostic.js` |

Cette approche a un avantage décisif, que la suite démontre : **elle teste aussi
les cas d'échec**. Une démonstration réussie ne montre jamais ce qui se produit
lorsqu'un document est falsifié.

## 1.2 Ce que les tests ont réellement trouvé

Les bancs n'ont pas seulement confirmé le fonctionnement. Ils ont mis au jour
**quatre défauts**, dont un grave, invisible à l'usage normal :

| # | Découverte | Gravité |
|---|---|---|
| 1 | L'émetteur refusé sous forme d'objet par MOSIP | bloquante |
| 2 | La clé publiée dans un format que MOSIP ne lit pas | bloquante |
| 3 | La clé de signature silencieusement ignorée par Veramo | bloquante |
| 4 | **Les attributs du citoyen non couverts par la signature** | **critique** |

---

# PARTIE I — MOSIP e-SIGNET

# 2. Le contexte de la mise en œuvre

e-Signet est le service d'authentification officiel de l'écosystème MOSIP. Ma
plateforme s'y raccorde comme un **client OpenID Connect** : le citoyen quitte
le guichet, s'authentifie chez le fournisseur d'identité, et revient avec un
code d'autorisation.

Le principe fondateur est que **le citoyen ne saisit jamais ses identifiants sur
ma plateforme**.

# 3. Test 1 — Disponibilité et découverte

## 3.1 Les services répondent

```
e-Signet         HTTP 200 · statut « UP »
registre MOSIP   HTTP 200 · statut « UP »
jeton anti-CSRF  obtenu (96 caractères)
```

**Première leçon d'intégration :** e-Signet protège tous ses points d'entrée en
écriture par un **jeton anti-CSRF**, à récupérer sur `/csrf/token` et à renvoyer
avec le cookie de session. Sans lui, chaque appel est refusé par un **HTTP 403**
sans autre explication. C'est la première erreur que j'ai rencontrée.

## 3.2 Le document de découverte

Tout client OIDC commence par lire la configuration publiée par le fournisseur :

```
GET /v1/esignet/oidc/.well-known/openid-configuration        HTTP 200

issuer                   http://localhost:8088
authorization_endpoint   http://localhost:8088/authorize
token_endpoint           http://localhost:8088/v1/esignet/oauth/v2/token
userinfo_endpoint        http://localhost:8088/v1/esignet/oidc/userinfo
jwks_uri                 http://localhost:8088/.well-known/jwks.json

acr_values_supported     ['mosip:idp:acr:knowledge', 'mosip:idp:acr:password',
                          'mosip:idp:acr:static-code', 'mosip:idp:acr:generated-code',
                          'mosip:idp:acr:linked-wallet', 'mosip:idp:acr:biometrics']
auth. du client          ['private_key_jwt']
```

Deux enseignements. D'abord, e-Signet n'accepte **que** `private_key_jwt` pour
authentifier ses clients : pas de secret partagé, uniquement de la signature
asymétrique. Ensuite, il annonce six facteurs d'authentification, dont
`linked-wallet` — la connexion par portefeuille mobile — et `biometrics`.

# 4. Test 2 — Ouverture de la transaction

```
POST /v1/esignet/authorization/v2/oauth-details               HTTP 200

transactionId      Ex61xwCI_glxwSmH9ls3f55Vn4JWXKZLJQP76tHGdao
client reconnu     {'@none': 'Guichet Unique — Republique de Guinee'}
logo affiché       http://localhost:4000/logo-guichet.svg
claims essentiels  ['name']
claims facultatifs ['birthdate', 'gender', 'phone_number', 'email', 'picture']
```

Cette réponse est riche d'enseignements.

**Le client est reconnu par son nom et son logo.** e-Signet les affichera au
citoyen. Ce n'est pas cosmétique : c'est la première défense contre
l'hameçonnage, puisqu'un site frauduleux ne peut pas être enregistré comme
client OIDC auprès de l'État.

**La distinction essentiel/facultatif est effective.** Ma requête déclare le nom
comme `essential: true` ; e-Signet le classe en `essentialClaims` et
verrouillera ce champ sur l'écran de consentement. J'y reviens au §14.

## 4.1 L'empreinte de transaction

Chaque appel suivant doit porter deux en-têtes : l'identifiant de transaction et
une **empreinte SHA-256 de la réponse ci-dessus**, encodée en base64url sans
remplissage.

```python
serialise = json.dumps(reponse, separators=(',', ':'), ensure_ascii=False).encode()
empreinte = base64.urlsafe_b64encode(hashlib.sha256(serialise).digest()).decode().rstrip('=')
```

Omettre cette empreinte fait échouer l'appel suivant sur un laconique
`invalid_request`. C'est une protection contre la **substitution de
transaction** : on ne peut pas continuer un parcours avec les paramètres d'un
autre.

> Un détail m'a coûté du temps : la sérialisation doit être **compacte et
> non échappée**. Le nom du client contient un tiret cadratin ; en échappant les
> caractères non-ASCII, l'empreinte ne correspondait plus.

# 5. Test 3 — Envoi et validation de l'OTP

```
POST /v1/esignet/authorization/send-otp                       HTTP 200
{
  "transactionId": "PeWxaJfdfpPD3VAhwFlQ9YOJCLQXMFkjU294yOM2iVg",
  "maskedEmail": "XXaXXuXXaX@guichet.gn",
  "maskedMobile": "XXXXXXX670472"
}

POST /v1/esignet/authorization/v2/authenticate                HTTP 200
{
  "transactionId": "PeWxaJfdfpPD3VAhwFlQ9YOJCLQXMFkjU294yOM2iVg",
  "consentAction": "CAPTURE"
}
```

Les coordonnées reviennent **masquées** : le service confirme qu'il connaît le
citoyen sans divulguer ses contacts à un appelant non encore authentifié.

`consentAction: CAPTURE` signifie que le consentement doit être recueilli — il
n'a pas été mémorisé d'une session antérieure.

> **Aucun message n'est réellement envoyé.** Le registre fourni par MOSIP ne
> comporte pas de service d'expédition : ni SMS ni courriel. L'OTP est la valeur
> fixe `111111`. Les coordonnées masquées ne font que refléter le registre.

# 6. Test 4 — Consentement et code d'autorisation

```
POST /v1/esignet/authorization/auth-code                      HTTP 200

code délivré       VmKRwdFEowPSkNGt4uANGtN4… (43 caractères)
state renvoyé      3f2284adaf255940adba7d96
identique à l'envoi : True
```

Le `state` revient inchangé : c'est la vérification **anti-CSRF** du parcours.
Une réponse dont le `state` diffère signalerait qu'elle ne répond pas à ma
demande, et devrait être rejetée.

# 7. Test 5 — L'assertion client et l'échange du code

C'est l'étape la plus délicate, et celle qui m'a le plus appris.

## 7.1 L'assertion signée

```
en-tête  {"alg": "RS256", "typ": "JWT", "kid": "guichet-unique-key-1"}
charge   iss=guichet-unique-gn
         aud=http://localhost:8088/v1/esignet/oauth/v2/token
         durée de vie 300 s · jti unique
```

Chaque champ a une raison d'être précise :

| Champ | Rôle |
|---|---|
| `iss` / `sub` | le client s'identifie et parle de lui-même |
| `aud` | l'assertion n'est valable que pour **ce** point d'entrée |
| `exp` | cinq minutes : limite la fenêtre d'exploitation d'une interception |
| `jti` | identifiant unique : empêche le rejeu |
| `kid` | désigne la clé publique enregistrée auprès d'e-Signet |

## 7.2 L'obstacle : `invalid_client`

Au premier essai complet, tout aboutissait côté e-Signet — OTP validé,
consentement donné — mais l'échange du code échouait :

```json
{"error":"invalid_client","error_description":"invalid_client"}
```

Le message est trompeur : le client **était** correctement enregistré et actif.

**La cause.** Mon conteneur joint e-Signet par `host.docker.internal:8088`. Je
construisais donc l'audience à partir de cette adresse. Or e-Signet valide le
champ `aud` contre son **issuer public**, `http://localhost:8088`, tel que
publié dans son document de découverte. Les deux désignent la même machine, mais
ce sont **deux chaînes différentes**, et la comparaison est littérale.

**La correction.** Séparer l'adresse **réseau** de l'adresse **d'identité** :

```
ESIGNET_URL=http://host.docker.internal:8088     # adresse réellement appelée
ESIGNET_PUBLIC_URL=http://localhost:8088         # audience déclarée
```

C'est un piège classique des déploiements conteneurisés, où ces deux notions
divergent.

## 7.3 Le résultat

```
POST /v1/esignet/oauth/v2/token                               HTTP 200

access_token       eyJraWQiOiJqVDNvMElqRW53XzFiOHF1…
token_type         Bearer · expire dans 3600 s
id_token — sub     2v6yfkNHPgZFYUQpUKVeL3koZn8e9-En8OLx0PK52Qg
id_token — nonce   72de6b6131a0db9d3ce180f9 · identique à l'envoi : True
```

Le `nonce` que j'avais émis se retrouve dans le jeton d'identité : c'est la
protection **anti-rejeu**. Un jeton légitime obtenu ailleurs ne porterait pas ce
nonce et serait rejeté.

# 8. Test 6 — L'identité vérifiée

```
GET /v1/esignet/oidc/userinfo                                 HTTP 200
Réponse signée (JWT) :

{
  "name": "Amadou Oury BAH",
  "phone_number": "+224622670472",
  "email": "amadou.bah@guichet.gn",
  "sub": "2v6yfkNHPgZFYUQpUKVeL3koZn8e9-En8OLx0PK52Qg",
  "iss": "http://localhost:8088/v1/esignet",
  "aud": "guichet-unique-gn"
}
```

**L'UIN `96944662741625` n'apparaît nulle part.**

C'est le résultat le plus important de cette partie. e-Signet ne communique
**jamais** l'identifiant national au service client : il renvoie dans `sub` un
**pseudonyme**. Le même citoyen aurait un `sub` différent sur le portail des
impôts et sur celui de la santé.

### La granularité du pseudonyme

J'ai d'abord supposé que ce pseudonyme était propre à chaque **client OIDC**.
Une expérience ultérieure a montré que c'est **inexact**, et la nuance a des
conséquences pratiques importantes.

En enregistrant un second client pour un autre usage, puis un troisième déclarant
un *relying party* différent, j'ai obtenu :

| Client | `relyingPartyId` | `sub` obtenu |
|---|---|---|
| `guichet-unique-gn` | `mock-relying-party-id` | `2v6yfkNHPgZF…` |
| `mimoto-guichet-gn` | `mock-relying-party-id` | `2v6yfkNHPgZF…` — **identique** |
| `test-autre-partenaire` | `un-autre-partenaire` | `7cY2_coIFoyy…` — **différent** |

Le pseudonyme est donc calculé par **partenaire**, non par application. Deux
applications d'une même organisation partagent l'identifiant ; deux
organisations distinctes ne le partagent pas.

C'est en réalité la granularité juste : ce qu'il s'agit d'empêcher, c'est le
recoupement des fichiers **entre administrations**, non entre deux services d'une
même administration — qui, de toute façon, partagent déjà leurs données.

> Je consigne cette correction plutôt que de la masquer : mon affirmation
> initiale reposait sur une déduction, non sur une mesure. C'est en enregistrant
> un second client que j'ai pu la vérifier — et l'infirmer.

Les conséquences sont considérables :

- mon guichet apprend que l'identité est **certifiée par l'État** sans jamais
  obtenir l'identifiant national ;
- **deux administrations ne peuvent pas recouper leurs fichiers** à partir de ce
  pseudonyme pour reconstituer le profil complet d'un citoyen ;
- c'est l'application concrète du principe de **minimisation des données**.

> C'est précisément ce que mon service simulé ne montrait pas : il divulguait
> l'UIN sans réserve, parce que je l'avais écrit ainsi. La contrainte n'apparaît
> qu'en dialoguant avec le vrai logiciel.

# 9. Bilan de la partie e-Signet

**Huit appels d'API, aucun navigateur, parcours complet réussi.** Le script
`tests/flux-esignet.py` est rejouable à volonté et constitue une démonstration
en soi.

| Étape | Point d'entrée | Résultat |
|---|---|---|
| 1 | `/actuator/health` | UP |
| 2 | `/oidc/.well-known/openid-configuration` | découverte |
| 3 | `/authorization/v2/oauth-details` | transaction ouverte |
| 4 | `/authorization/send-otp` | OTP envoyé |
| 5 | `/authorization/v2/authenticate` | authentifié |
| 6 | `/authorization/auth-code` | code délivré |
| 7 | `/oauth/v2/token` | jetons obtenus |
| 8 | `/oidc/userinfo` | identité vérifiée |

---

# PARTIE II — VERAMO

# 10. Le contexte

e-Signet répond à la question « **cette personne est-elle bien celle qu'elle
prétend être ?** ». Veramo répond à une question différente : « **puis-je
prouver à un tiers ce que l'État a certifié ?** ».

Ma première implémentation SSI était simulée : un hachage tenait lieu de DID, un
autre de signature. Le credential **ne pouvait pas être vérifié** — un ministère
devait faire confiance à ma base de données, ce qui contredit le principe même
de l'identité vérifiable.

# 11. Test 1 — Le déterminisme du DID

```
1er appel      did:key:z6MkmKh7HxjqP67FfpJsAqVnXhL9s9KEtm6Jw55qGxuYR6A2
2e appel       did:key:z6MkmKh7HxjqP67FfpJsAqVnXhL9s9KEtm6Jw55qGxuYR6A2
identiques     true
autre citoyen  did:key:z6MkrxR6rwzFfrpVtrDskzCPzcaKpLuxAi7DM54SKq6Uiwjy
distinct       true
```

Deux propriétés indispensables sont vérifiées : un citoyen retrouve **le même**
identifiant à chaque connexion, et deux citoyens en ont de **différents**.

Ce déterminisme vient d'une dérivation `SHA-256(graine maîtresse : UIN)`. Il
évite de stocker une clé privée par citoyen — au prix d'un modèle **custodial**,
où l'État conserve les clés. C'est cohérent avec une identité nationale ; une
souveraineté totale placerait la clé sur l'appareil du citoyen.

# 12. Test 2 — Un émetteur, deux noms

```
did:key         did:key:z6MkhhKAM4udWaJ9puQZM4T3HTmxRX8rTtzRXb4qqC6yUYEm
did:web         did:web:gudustech.com
clé publiée     4F47kpfCB2ogiQZrfVVCSNDxbws141k4qa9uzv8xZKTP
formats publiés ['publicKeyBase58', 'publicKeyPem']
```

L'État dispose de **deux noms pour la même clé**. Le passage de `did:key` à
`did:web` n'est pas un choix technique mais de **gouvernance** :

| | `did:key` | `did:web` |
|---|---|---|
| Fondement de la confiance | la clé se prouve elle-même | le contrôle d'un nom de domaine |
| Ce qu'on sait de l'émetteur | rien | il détient `gudustech.com` |

Pour un État, la seconde sémantique est la bonne : le domaine gouvernemental
**matérialise l'autorité**.

# 13. Tests 3 et 4 — L'émission dans les deux formats

```
Format JWT
  type de preuve  JwtProof2020
  algorithme      EdDSA
  longueur        638 caractères

Format JSON-LD
  contextes       https://www.w3.org/2018/credentials/v1
                  https://gudustech.com/contexts/identite-nationale.jsonld
  types           VerifiableCredential · IdentiteNationale
  émetteur        "did:web:gudustech.com"   (chaîne)
  preuve          Ed25519Signature2018
  méthode         did:web:gudustech.com#key-1
  attributs       id, familyName, givenName, nationality, uin
```

Les deux formats coexistent : le JWT sert en interne, le JSON-LD est celui que
le citoyen exporte vers un vérificateur tiers. **La clé de signature est la
même** ; seule la représentation diffère.

# 14. Test 5 — La vérification

```
JWT      {"verifie": true, "erreur": null}
JSON-LD  {"verifie": true, "erreur": null}
```

La vérification est **purement cryptographique** : elle contrôle la signature
contre la clé publique publiée, sans consulter la base de données.

---

# PARTIE III — CE QUE LES TESTS ONT RÉVÉLÉ

# 15. La faille : des attributs non signés

## 15.1 La découverte

Le sixième test du banc altère un credential authentique et vérifie qu'il est
rejeté. Résultat initial :

```
nom remplacé par DIALLO
résultat       {"verifie": true, "erreur": null}
→ rejeté       false
```

**Un credential dont j'avais remplacé le nom du porteur était déclaré valide.**

J'ai soumis le même document falsifié à **Inji Verify**, le vérificateur
officiel de MOSIP :

```json
{
  "allChecksSuccessful": true,
  "schemaAndSignatureCheck": { "valid": true, "error": null },
  "claims": { "familyName": "DIALLO", "uin": "00000000000000", … }
}
```

Il affichait les valeurs falsifiées **comme authentiques**. Deux implémentations
indépendantes partageaient le même angle mort.

## 15.2 Le diagnostic

J'ai écrit un troisième banc qui altère chaque champ séparément :

| Champ altéré | Réaction |
|---|---|
| `credentialSubject.familyName` | **accepté** |
| `credentialSubject.uin` | **accepté** |
| `credentialSubject.id` | rejeté |
| `issuanceDate` | rejeté |
| `issuer` | rejeté |
| signature tronquée | rejeté |

Le résultat est parlant : **seuls les termes définis dans mon propre contexte
passaient**. Tous ceux du vocabulaire W3C standard étaient protégés.

## 15.3 La cause

Elle n'est pas cryptographique. La signature était parfaitement authentique —
elle ne couvrait simplement pas ces champs.

J'avais défini mon vocabulaire dans un contexte attaché au type
`IdentiteNationale` :

```json
"IdentiteNationale": {
  "@id": "…#IdentiteNationale",
  "@context": { "familyName": "schema:familyName", "uin": "gn:uin", … }
}
```

Or un contexte **« type-scoped »** ne s'applique qu'au nœud portant ce type —
ici le **credential** — et non à son `credentialSubject`. Les attributs du
citoyen étaient donc des **termes inconnus**, et la canonicalisation JSON-LD
**écarte silencieusement** ce qu'elle ne sait pas interpréter. Ils ne faisaient
pas partie du graphe signé.

Le mot important est **silencieusement** : aucun avertissement, ni à l'émission
ni à la vérification.

## 15.4 La correction

Définir les termes à la **racine** du contexte, pour qu'ils s'appliquent partout :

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

## 15.5 La validation après correction

```
credentialSubject.familyName → DIALLO      → rejeté
credentialSubject.uin → 00000000000000     → rejeté
credentialSubject.id → autre DID           → rejeté
issuanceDate → 2020-01-01                  → rejeté
issuer → autre domaine                     → rejeté
signature tronquée                         → rejeté
```

Les six altérations sont rejetées, contre quatre auparavant. Et du côté de
MOSIP :

```
Inji Verify — credential authentique
  allChecksSuccessful : True
  claims : {"familyName": "BAH", "uin": "96944662741625", …}

Inji Verify — credential falsifié
  allChecksSuccessful : False
  erreur : ERR_SIGNATURE_VERIFICATION_FAILED
```

## 15.6 Ce que cet épisode enseigne

C'est le résultat le plus important de tout ce travail.

**Un système peut être cryptographiquement correct et fonctionnellement faux.**
La signature était valide, la clé authentique, l'algorithme éprouvé — et
pourtant on pouvait changer le nom du porteur sans être détecté.

**Deux implémentations indépendantes peuvent partager le même angle mort.**
Veramo et Inji Verify appliquaient l'un et l'autre correctement la
spécification ; le défaut était dans mon document, pas dans leur code.

**Un banc de test qui n'éprouve que les cas de succès ne prouve rien.** La
démonstration à l'écran fonctionnait parfaitement avant comme après la
correction. Seul un test de falsification pouvait révéler le problème.

# 16. Les autres obstacles rencontrés

## 16.1 La clé silencieusement ignorée

Le fournisseur `did:web` de Veramo attend la clé sous `options.key`, là où
`did:key` la prend directement dans `options`. Mal placée, elle est **ignorée
sans erreur** et une clé aléatoire est générée. Le credential se trouvait signé
par une clé absente du document publié.

Le message affiché — « aucune clé de signature adaptée » — ne désignait pas la
cause. Je l'ai trouvé en comparant la clé de l'agent à celle publiée.

## 16.2 L'émetteur refusé sous forme d'objet

J'émettais `"issuer": { "id": "did:web:gudustech.com" }`. Le modèle W3C admet
aussi bien l'objet que la chaîne ; le validateur de MOSIP n'accepte que la
chaîne :

```json
{"errorCode": "ERR_INVALID_ISSUER", "errorMessage": "Validation Error: Invalid URI: issuer"}
```

## 16.3 La clé publiée dans un format illisible

Mon document DID publiait la clé en `publicKeyBase58`, format canonique du type
`Ed25519VerificationKey2018`. Réponse de MOSIP :

```
None of the provided keys were found in verification method
```

Le résolveur `did:web` de MOSIP ne lit que `publicKeyPem`, `publicKeyMultibase`,
`publicKeyJwk` et `publicKeyHex`. J'ai d'abord voulu ajouter
`publicKeyMultibase` — **la lecture du code source a montré que cela aurait
échoué également**, car multibase, JWK et hexadécimal ne sont décodés que pour
la variante **2020**. Seul le **PEM** est associé au type 2018 dans leur table
d'algorithmes.

Le document publie donc les deux représentations de la même clé :
`publicKeyBase58` pour Veramo, `publicKeyPem` pour MOSIP.

> Une précaution s'impose : **n'ajouter qu'un seul** de ces quatre champs. Le
> résolveur sélectionne une valeur dans l'ordre PEM, multibase, JWK, hex, mais
> choisit ensuite son décodeur dans un ordre différent. En publier plusieurs lui
> ferait décoder la mauvaise valeur.

---

# 17. Conclusion

## 17.1 Ce qui est démontré

**L'authentification fédérée fonctionne de bout en bout.** Huit appels d'API
suffisent à conduire un citoyen de l'ouverture de transaction à l'identité
vérifiée, auprès du logiciel MOSIP officiel, avec authentification du client par
clé asymétrique.

**L'identité souveraine est réelle, non simulée.** Les DID sont conformes W3C,
les credentials portent une signature Ed25519 vérifiable par un tiers, et
**Inji Verify — l'outil de MOSIP — les valide** sans jamais accéder à ma base.

**La falsification est détectée.** Six altérations distinctes sont rejetées, par
mon vérificateur comme par celui de MOSIP.

## 17.2 L'enseignement principal

Les quatre défauts découverts disent tous la même chose :

> **La conformité à un standard ne garantit pas l'interopérabilité.**

Mes credentials étaient conformes au modèle W3C et validés par ma propre
implémentation. Ils ont pourtant été refusés trois fois par le vérificateur de
MOSIP, sur des points que le standard laisse au choix de l'implémenteur : objet
ou chaîne pour l'émetteur, base58 ou PEM pour la clé. Et dans un cas, ma
conformité formelle masquait une **faille de sécurité** que ni mon vérificateur
ni celui de MOSIP ne détectaient.

On ne découvre cela qu'en confrontant son travail à celui d'un autre — et en
testant ce qui doit échouer, pas seulement ce qui doit réussir.

## 17.3 Limites de cette validation

Trois réserves, que je préfère énoncer moi-même :

**Le registre d'identité reste simulé**, par le composant fourni par MOSIP. Un
registre national n'est pas accessible publiquement.

**La signature du jeton UserInfo n'est pas vérifiée** côté plateforme : je
décode le JWT sans contrôler sa signature contre le JWKS d'e-Signet. Acceptable
sur un réseau local en HTTP, c'est le premier point à corriger avant toute mise
en production.

**Les tests portent sur le chemin nominal et six falsifications.** Ils ne
constituent pas un audit de sécurité : ni test de charge, ni analyse des
conditions de concurrence, ni revue des dépendances.

---

*Rapport rédigé dans le cadre du mémoire « Guichet Unique et Identité Souveraine
avec MOSIP » — République de Guinée. Les scripts sont dans `tests/` et
rejouables : `python3 tests/flux-esignet.py` et
`docker exec guichet_auth node /app/tests-veramo.js`.*
