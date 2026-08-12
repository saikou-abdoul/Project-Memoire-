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
| *(à venir)* `did.json` | `.well-known/` | `https://gudustech.com/.well-known/did.json` |

Le document DID n'est pas encore présent : il est généré par Veramo à partir de
la clé de l'émetteur (chantier B de l'étude), une fois le domaine opérationnel.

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

### `.well-known/did.json` *(à venir)*

Le **document DID** de l'émetteur. Il contient la clé publique Ed25519 avec
laquelle la République signe les credentials. C'est ce que le vérificateur va
chercher pour contrôler la signature.

`did:web:gudustech.com` se résout en `https://gudustech.com/.well-known/did.json`
— c'est la forme canonique de la méthode.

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
