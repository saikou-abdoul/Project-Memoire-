# Fichiers publics à héberger sur `gudustech.com`

Ce dossier contient les fichiers destinés à être publiés sur mon domaine, afin
que **Inji Verify** — et tout autre vérificateur — puisse contrôler les
Verifiable Credentials émis par la plateforme.

> **La plateforme, elle, reste entièrement locale.** Seuls ces fichiers
> statiques sont publics. Ils ne contiennent **aucune donnée personnelle** :
> uniquement une clé publique et un vocabulaire.

---

## 1. Où déposer quoi

À la racine web du domaine (`public_html` ou `www` chez LWS) :

| Fichier local | Destination | URL publique attendue |
|---|---|---|
| `test.txt` | racine | `https://gudustech.com/test.txt` |
| `.htaccess` | racine | — (configuration serveur) |
| `contexts/identite-nationale.jsonld` | `contexts/` | `https://gudustech.com/contexts/identite-nationale.jsonld` |
| `contexts/documents-gn.jsonld` | `contexts/` | `https://gudustech.com/contexts/documents-gn.jsonld` |
| `contexts/documents-gn-v2.jsonld` | `contexts/` | `https://gudustech.com/contexts/documents-gn-v2.jsonld` |
| `contexts/statut-gn.jsonld` | `contexts/` | `https://gudustech.com/contexts/statut-gn.jsonld` |
| `.well-known/did.json` | `.well-known/` | `https://gudustech.com/.well-known/did.json` |
| `mairie-conakry/did.json` | `mairie-conakry/` | `https://gudustech.com/mairie-conakry/did.json` |

`documents-gn.jsonld` est le vocabulaire des cinq documents ministériels.
`documents-gn-v2.jsonld` le reprend à l'identique et ajoute trois termes — `delivre_par`, `qualite`, `acte_dresse_le` — pour que le nom de l'agent qui délivre soit couvert par la signature (Code civil, art. 191). Les documents délivrés avant restent sous la version 1, qui doit donc **rester en ligne**. Il
est **produit par le code** (`CONTEXTE_DOCUMENTS` dans `ssi.service.js`) et ne
doit pas être retouché à la main : un vocabulaire publié ne se modifie plus,
puisque la signature des documents déjà émis en dépend. Pour ajouter un champ,
on publie un nouveau fichier sous un autre nom.

---

## 2. Le rôle de chaque fichier

### `test.txt`

Fichier de contrôle de l'étape 1. Tant qu'il ne répond pas en HTTPS **depuis un
autre réseau**, il est inutile d'écrire une ligne de code : `did:web` exige un
domaine réellement servi et un certificat valide.

```bash
curl -I https://gudustech.com/test.txt
```

### `contexts/identite-nationale.jsonld`

Le **vocabulaire** du credential. Sans lui, la signature JSON-LD ne peut être ni
produite ni vérifiée : le document est canonicalisé avant signature, et cette
normalisation dépend entièrement du contexte.

Le vocabulaire propre est réduit au strict minimum — **le seul terme spécifique
est `uin`**. Tout le reste s'appuie sur schema.org :

| Attribut du credential | Terme | Origine |
|---|---|---|
| Nom de famille | `familyName` | schema.org |
| Prénom | `givenName` | schema.org |
| Nationalité | `nationality` | schema.org |
| Numéro d'identité | `uin` | vocabulaire national |

Ce choix n'est pas cosmétique : chaque terme propre est un point de rupture
potentiel entre l'émetteur et le vérificateur. Moins il y en a, plus la
vérification a de chances d'aboutir.

### `.htaccess`

Deux réglages indispensables :

- **le type MIME** `application/ld+json` pour les fichiers `.jsonld`, qu'Apache
  ne déclare pas par défaut — un contexte servi en `text/plain` peut être
  rejeté par un processeur JSON-LD ;
- **l'en-tête CORS** `Access-Control-Allow-Origin: *`, pour qu'un vérificateur
  s'exécutant dans un navigateur puisse lire ces fichiers. L'ouverture est sans
  risque : ces fichiers sont publics par nature et en lecture seule.

### `.well-known/did.json`

Le **document DID** de l'émetteur. Il contient la clé publique Ed25519 avec
laquelle la République signe les credentials. C'est ce que le vérificateur va
chercher pour contrôler la signature.

`did:web:gudustech.com` se résout en `https://gudustech.com/.well-known/did.json`
— c'est la forme canonique de la méthode.

**La clé publiée n'est pas une clé nouvelle.** Elle est produite par le script
`services/auth-service/scripts/generer-did-web.js`, qui interroge Veramo avec la
clé dont le service se sert réellement (`SSI_EMETTEUR_CLE`, ou à défaut la
dérivation depuis la graine). Le document décrit donc exactement la clé qui
signe les credentials aujourd'hui.

### `mairie-conakry/did.json`

Le document DID de la **seconde autorité émettrice** : la commune, qui délivre
les actes de naissance. `did:web:gudustech.com:mairie-conakry` se résout en
`https://gudustech.com/mairie-conakry/did.json` — un segment de chemin dans le
DID devient un segment de chemin dans l'URL, et le fichier ne va donc **pas**
dans `.well-known`.

Il se produit avec le même script, en nommant l'autorité :

```bash
docker exec guichet_auth node scripts/generer-did-web.js mairie
```

Deux autorités, deux clés, deux listes de révocation : la mairie révoque ses
actes sans rien pouvoir sur les passeports, et réciproquement. C'est ce qui
distingue une séparation réelle d'une simple mention imprimée sur un document.

> Sa clé vit dans `SSI_MAIRIE_CLE`. Si cette variable manque, le service
> retombe sur une clé dérivée de la graine commune : les signatures diffèrent,
> mais les deux autorités cessent d'être indépendantes — un détenteur de la
> graine peut signer pour les deux.

Contrôle de cohérence effectué : la clé publiée, ré-encodée au format `did:key`,
redonne bien le DID émetteur actuel
`did:key:z6MkhhKAM4udWaJ9puQZM4T3HTmxRX8rTtzRXb4qqC6yUYEm`. Émetteur `did:key` et
émetteur `did:web` sont donc **deux noms de la même clé** — ce qui permet aux
credentials déjà émis et aux nouveaux de coexister sans rupture.

Le format retenu est `Ed25519VerificationKey2018` avec `publicKeyBase58`, en
cohérence avec la suite de signature Ed25519Signature2018 choisie dans l'étude.

> **Attention :** régénérer ce document après un changement de
> `SSI_MASTER_SEED` produirait une clé différente et invaliderait tous les
> credentials déjà émis.

---

## 3. Pourquoi `did:web` plutôt que `did:key`

Avec `did:key`, la clé se prouve elle-même : elle est mathématiquement valide,
mais **rien ne dit qui elle représente**.

Avec `did:web`, la confiance découle du **contrôle d'un nom de domaine**. Pour
un État, c'est la sémantique correcte : le domaine gouvernemental matérialise
l'autorité. Quiconque vérifie un credential sait qu'il a été signé par le
détenteur du domaine.

C'est un choix de gouvernance autant que de technique.

---

## 4. État d'avancement

| Étape | État |
|---|---|
| Domaine enregistré, DNS géré par LWS | fait |
| Domaine servi en HTTPS avec certificat valide | **fait** |
| Fichiers préparés | fait |
| Fichiers téléversés sur le domaine | à faire |
| Document DID généré et publié | en attente |

### L'incident du départ, et son enseignement

Le domaine ne répondait initialement ni en HTTP ni en HTTPS, alors que le
panneau d'administration l'affichait comme actif. La zone DNS était pourtant
correcte — serveurs de noms LWS, enregistrement MX présent — mais
l'enregistrement A pointait vers **113.30.149.71**, une adresse d'un bloc au
pays déclaré inconnu, sur laquelle aucun serveur web ne répondait.

Après correction, le domaine pointe vers **193.37.145.72** et répond en
`HTTP/2 200`, avec un certificat Let's Encrypt valide.

> L'enseignement mérite d'être retenu : **un domaine « actif » dans un panneau
> d'hébergeur n'est pas un domaine servi.** Enregistrement, gestion DNS et
> service web sont trois choses distinctes. C'est précisément pourquoi l'étape 1
> du plan est un contrôle mesuré depuis l'extérieur, et non une case à cocher
> dans une interface.

### Vérification de l'étape 1

```bash
curl -I https://gudustech.com/test.txt
```

Le fichier doit répondre `200` **depuis un autre réseau** que celui de la
machine de développement.

### Point de vigilance

Le certificat Let's Encrypt se renouvelle par périodes de trois mois. Comme
`did:web` **exige** un HTTPS valide, un certificat expiré rendrait tous les
credentials invérifiables. À surveiller avant toute démonstration.
