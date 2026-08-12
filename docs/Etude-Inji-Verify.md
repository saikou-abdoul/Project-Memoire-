# Étude de faisabilité — Rendre mes credentials vérifiables par Inji Verify

**Projet :** Guichet Unique de l'Identité Souveraine — République de Guinée
**Objet :** évaluer, concevoir et planifier la migration de mes Verifiable
Credentials vers un format vérifiable par **Inji Verify**, l'outil de
vérification officiel de l'écosystème MOSIP.

---

# 1. L'objectif et le critère de réussite

## 1.1 Ce que je cherche à démontrer

Aujourd'hui, mes credentials sont vérifiés par **ma propre page de
vérification**. C'est cryptographiquement honnête — la signature est réellement
contrôlée — mais un jury peut objecter que je suis à la fois juge et partie :
j'ai écrit l'émetteur *et* le vérificateur.

L'objectif est donc précis :

> **Un credential émis par ma plateforme est vérifié avec succès par Inji
> Verify, un logiciel que je n'ai pas écrit, développé par MOSIP, sans qu'il
> consulte ma base de données.**

C'est la démonstration la plus forte possible de l'interopérabilité : elle
prouve que mon identité souveraine respecte réellement les standards, et pas
seulement une interprétation personnelle de ceux-ci.

## 1.2 Le critère d'acceptation

L'étude sera un succès si, à l'écran, Inji Verify affiche un statut **valide**
pour un credential produit par mon `auth-service`, alors que :

- Inji Verify tourne dans ses propres conteneurs, sans configuration pointant
  vers ma base ;
- la seule chose que ma plateforme expose publiquement est un **document DID**
  et un **contexte JSON-LD**, deux fichiers statiques ;
- le credential a transité par un fichier ou un QR Code, hors de tout appel
  d'API entre les deux systèmes.

---

# 2. L'écart à combler

## 2.1 État des lieux, mesuré

| Caractéristique | Mon implémentation actuelle | Ce qu'Inji Verify accepte |
|---|---|---|
| Format du credential | **JWT VC** | JSON-LD (W3C VC 1.1 / 2.0), SD-JWT |
| Type de preuve | JWT signé | Proof JSON-LD : `proofValue` ou `jws` |
| Méthode DID | **`did:key`** | `did:web`, URL `https://` |
| Algorithme | EdDSA / Ed25519 | Ed25519 (2018 **et** 2020), RSA, ECC-R1 |

**L'algorithme est déjà bon.** Mes clés Ed25519 conviennent telles quelles.
Trois choses seulement doivent changer : le **format**, le **type de preuve** et
la **méthode DID**.

## 2.2 Ce que cela implique — et ce que cela n'implique pas

**Cela n'implique pas** d'abandonner Veramo : le framework sait produire du
JSON-LD (`@veramo/credential-ld`) et gérer `did:web`
(`@veramo/did-provider-web`). Je reste sur la même bibliothèque, le même
langage, la même architecture.

**Cela n'implique pas non plus** d'exposer ma plateforme sur Internet. Point
capital, découvert en analysant le mécanisme : `did:web` et les contextes
JSON-LD sont résolus par **simple requête HTTPS sur des fichiers statiques**.
Il me suffit de publier deux fichiers sur mon domaine. Mon guichet peut rester
entièrement en local.

**Cela implique** de repenser la structure du credential pour que chacun de ses
champs soit défini dans un vocabulaire résoluble — c'est le vrai travail, et le
vrai risque.

---

# 3. Architecture cible

```
   MON DOMAINE (hébergement statique, HTTPS)
   ┌──────────────────────────────────────────────┐
   │  /.well-known/did.json                       │  ← document DID de l'État
   │  /contexts/identite-nationale.jsonld         │  ← vocabulaire du credential
   └───────────────────▲──────────────────────────┘
                       │ HTTPS (lecture seule, public)
                       │
   ┌───────────────────┴──────┐         ┌─────────────────────────┐
   │  MA PLATEFORME (local)   │         │  INJI VERIFY (local)    │
   │                          │         │                         │
   │  auth-service            │         │  verify-ui              │
   │   └ Veramo               │         │  verify-service         │
   │      · did:web           │         │   └ résout le DID       │
   │      · JSON-LD + LD proof│         │     et le contexte      │
   │                          │         │     par HTTPS           │
   │  Portefeuille citoyen    │         │                         │
   │   └ export fichier / QR ─┼────────►│  dépôt du credential    │
   └──────────────────────────┘ hors    └─────────────────────────┘
                                 ligne
```

**Le point remarquable de ce schéma** : il n'existe **aucune liaison directe**
entre ma plateforme et Inji Verify. Le credential voyage par un fichier ou un
QR ; la confiance passe uniquement par les deux fichiers statiques publiés sur
mon domaine. C'est exactement le modèle de confiance de l'identité
décentralisée, et c'est ce qui rend la démonstration convaincante.

---

# 4. Les cinq chantiers

## 4.1 Chantier A — Émettre en JSON-LD

**Ce qu'il faut ajouter à l'agent Veramo :**

| Élément | Rôle |
|---|---|
| `@veramo/credential-ld` | Le greffon `CredentialIssuerLD` |
| `LdDefaultContexts` | Les contextes W3C standards |
| Suite de signature Ed25519 | Produit la preuve JSON-LD |
| `proofFormat: 'lds'` | Bascule l'émission de JWT vers Linked Data Signature |

**Le choix de la suite de signature mérite d'être argumenté.** Inji Verify
accepte Ed25519Signature **2018** et **2020**. Côté Veramo, le support de
`Ed25519Signature2020` a été introduit comme *expérimental*, tandis que
`Ed25519Signature2018` est éprouvé de longue date. Les deux étant acceptés en
face, **je retiens 2018** : à couverture fonctionnelle égale, je choisis le
chemin le plus mûr.

**Le piège documenté** — et c'est le risque principal de toute l'opération : le
greffon exige que **chaque propriété du credential soit définie dans un
`@context` résoluble**, et que **l'émetteur et le vérificateur résolvent le même
contexte**. Une propriété non déclarée fait échouer la signature ou la
vérification.

## 4.2 Chantier B — Passer de `did:key` à `did:web`

**Le principe.** `did:web:mondomaine.gn` se résout en
`https://mondomaine.gn/.well-known/did.json`. La confiance ne repose plus sur
l'auto-description de la clé (comme avec `did:key`) mais sur le **contrôle du
nom de domaine** — ce qui, pour un État, est précisément la bonne sémantique :
le domaine gouvernemental *est* la preuve d'autorité.

**L'outillage.** Veramo fournit `@veramo/did-provider-web` pour créer
l'identifiant, et surtout un **routeur qui construit et sert automatiquement le
document DID** à partir des clés que l'agent gère. Je n'ai donc pas à rédiger le
document à la main ni à le maintenir synchronisé — je le génère et je le publie.

**Contrainte incontournable :** `did:web` impose **HTTPS**. Un certificat valide
est obligatoire ; ce n'est pas négociable et aucun contournement local ne serait
honnête à présenter.

**Conséquence sur l'existant.** Les credentials déjà émis portent des DID
`did:key`. Ils resteront vérifiables par ma page actuelle. Les deux méthodes
vont **coexister** — j'y reviens au chantier E.

## 4.3 Chantier C — Publier le vocabulaire

Mon credential porte quatre attributs : `nom`, `prenom`, `uin`, `nationalite`.
Aucun n'existe dans un vocabulaire standard sous cette forme.

**Ma stratégie de réduction du risque** consiste à m'appuyer au maximum sur des
termes standards et à réduire le vocabulaire propre au strict nécessaire :

| Mon attribut | Terme retenu | Origine |
|---|---|---|
| `nom` | `familyName` | schema.org |
| `prenom` | `givenName` | schema.org |
| `nationalite` | `nationality` | schema.org |
| `uin` | terme propre | mon contexte publié |

Seul l'UIN reste spécifique — et c'est légitime, c'est un concept national. Le
contexte à publier se réduit donc à **une poignée de lignes**, ce qui diminue
d'autant la surface d'échec.

Deux fichiers statiques sont à héberger sur mon domaine :

```
https://<mon-domaine>/.well-known/did.json
https://<mon-domaine>/contexts/identite-nationale.jsonld
```

## 4.4 Chantier D — Déployer Inji Verify

**Composition.** Deux modules : `verify-ui` (interface web) et `verify-service`
(moteur de vérification), plus un SDK de vérification.

**Prérequis de compilation** annoncés : Node 18, Java 21, Maven. Un déploiement
par Docker Compose est proposé, en mode « développeur » ou « démonstration ».

| Point de vigilance | Détail |
|---|---|
| **Version** | La documentation renvoie à `release-0.11.x`, le dépôt GitHub mentionne `release-0.18.x`. À trancher au démarrage. |
| **Port 3000** | Inji Verify l'utilise ; il est déjà pris par mon API Gateway. Comme pour e-Signet UI, une redirection sera nécessaire. |
| **Architecture** | Si les images sont publiées en amd64, l'émulation ralentira le démarrage sur Apple Silicon — comme pour e-Signet. |
| **Accès réseau** | Le conteneur doit joindre **Internet** pour résoudre mon domaine. Il n'a en revanche aucun besoin d'atteindre ma plateforme. |

## 4.5 Chantier E — Le transport du credential

Deux voies, à traiter dans cet ordre.

**Voie 1 — le fichier.** Le portefeuille du citoyen gagne un bouton
d'exportation qui produit le credential JSON-LD en fichier. On le dépose dans
Inji Verify. C'est le chemin le plus simple et il suffit à démontrer le
résultat.

**Voie 2 — le QR Code.** Inji Verify sait décoder un QR encodé par
**PixelPass** : la chaîne est *compression zlib → encodage CBOR → base45*. La
bibliothèque existe en paquet npm (`@mosip/pixelpass`), donc je peux produire
ce QR **depuis mon backend Node.js**, sans réécrire l'algorithme.

C'est la voie la plus spectaculaire — le citoyen présente son téléphone, l'agent
scanne — mais elle vient **après** que la vérification par fichier fonctionne.
On ne débogue pas deux inconnues à la fois.

---

# 5. Plan d'exécution

Chaque étape se termine par un **point de contrôle vérifiable**. Si un point de
contrôle échoue, on s'arrête et on corrige avant d'avancer : c'est ce qui évite
de se retrouver avec cinq problèmes enchevêtrés.

| # | Étape | Point de contrôle |
|---|---|---|
| 1 | Préparer le domaine : DNS, hébergement statique, certificat TLS | `https://<domaine>/test.txt` répond depuis un autre réseau |
| 2 | Créer le DID `did:web` dans Veramo et générer le document | Le document DID contient la clé Ed25519 attendue |
| 3 | Publier `did.json` et le contexte JSON-LD | Les deux URL répondent en HTTPS, type MIME correct |
| 4 | Vérifier la résolution du DID depuis un outil tiers | Un résolveur public retrouve mon DID |
| 5 | Ajouter l'émission JSON-LD à l'agent (`proofFormat: 'lds'`) | Un credential JSON-LD est produit sans erreur |
| 6 | Vérifier ce credential **avec Veramo lui-même** | Vérification locale positive — la preuve est cohérente |
| 7 | Déployer Inji Verify | Son interface s'ouvre, port remappé |
| 8 | **Déposer le credential dans Inji Verify** | **Statut valide affiché** ← objectif atteint |
| 9 | Ajouter l'export depuis le portefeuille citoyen | Le citoyen télécharge son credential |
| 10 | *(optionnel)* Générer le QR PixelPass | Inji Verify valide le credential scanné |

L'**étape 6 est la plus importante du plan**. Vérifier le credential avec Veramo
avant de le confier à Inji Verify sépare nettement deux familles de problèmes :
« mon credential est mal formé » et « Inji ne le comprend pas ». Sans ce point
de contrôle, les deux se confondent et le débogage devient très pénible.

---

# 6. Analyse des risques

| # | Risque | Probabilité | Impact | Parade |
|---|---|---|---|---|
| 1 | **Contexte JSON-LD non résolu ou incomplet** — la signature ou la vérification échoue | Élevée | Bloquant | Réduire le vocabulaire propre à l'UIN seul ; valider dès l'étape 6 ; tester la résolution du contexte à la main |
| 2 | Certificat TLS absent ou invalide sur le domaine | Moyenne | Bloquant | Traité en étape 1, avant tout code |
| 3 | Suite `Ed25519Signature2020` immature côté Veramo | Moyenne | Contournable | Choisir **2018**, également accepté par Inji Verify |
| 4 | Le document DID généré ne contient pas la clé au format attendu par la suite 2018 | Moyenne | Moyen | Point de contrôle 2 ; ajuster le type de clé publiée |
| 5 | Version d'Inji Verify incertaine (0.11.x / 0.18.x) | Élevée | Faible | Trancher au démarrage, se caler sur la branche du dépôt |
| 6 | Compilation d'Inji Verify (Java 21, Node 18, émulation) | Moyenne | Moyen | Privilégier des images publiées si elles existent, sinon prévoir une journée |
| 7 | Conflit de port 3000 avec l'API Gateway | Certaine | Faible | Remappage, comme pour e-Signet UI |
| 8 | **Régression sur les credentials existants** | Élevée si non traitée | Grave | Double émission — voir §7 |
| 9 | Inji Verify rejette un émetteur inconnu (liste blanche) | Faible | Bloquant | À sonder tôt ; repli sur la méthode de vérification `https://` |

## Le risque n° 1 mérite un commentaire

C'est celui qui décide du succès. La difficulté des credentials JSON-LD ne vient
pas de la cryptographie mais de la **canonicalisation** : le document est
normalisé avant signature, et cette normalisation dépend entièrement du
contexte. Un terme absent, une URL de contexte injoignable, et la vérification
échoue avec des messages souvent obscurs.

C'est précisément pourquoi je réduis le vocabulaire propre au minimum et pourquoi
j'introduis le point de contrôle 6.

---

# 7. Garde-fous : ne rien casser

## 7.1 Double émission

Je ne remplace pas l'émission JWT : **j'ajoute** l'émission JSON-LD. Le
credential existe alors sous deux formes, stockées côte à côte.

| Usage | Format servi |
|---|---|
| Ma page de vérification agent | JWT (inchangée) |
| Portefeuille citoyen — affichage | indifférent |
| Export vers Inji Verify | JSON-LD |

Le coût de stockage est négligeable, et le bénéfice considérable : **si le
chantier JSON-LD échoue, ma plateforme continue de fonctionner exactement comme
aujourd'hui.** Aucun risque n'est transféré sur l'existant.

## 7.2 Un interrupteur de configuration

Le passage à `did:web` et l'émission JSON-LD sont pilotés par une variable
d'environnement, sur le modèle du `SSI_PROVIDER` déjà en place. En cas de
problème le jour de la soutenance, une variable et un redémarrage suffisent à
revenir à l'état actuel.

Cette précaution n'est pas théorique : mon expérience avec e-Signet montre que
les pannes surviennent au redémarrage, pas pendant le développement.

## 7.3 Ce qui reste intact

Les quatre parcours d'authentification, le consentement, les demandes, les PDF,
l'assistant, le serveur MCP : **rien de tout cela n'est touché**. Le chantier est
circonscrit au service SSI et au portefeuille.

---

# 8. Prérequis à confirmer

| Prérequis | Pourquoi | À confirmer |
|---|---|---|
| Nom de domaine | Base du `did:web` | Lequel exactement ? |
| Accès DNS | Pointer vers l'hébergement | Ai-je la main ? |
| Hébergement statique HTTPS | Servir deux fichiers | Existant, ou à créer ? |
| Certificat TLS valide | Exigé par `did:web` | Inclus dans l'hébergement ? |
| Accès Internet des conteneurs | Résolution du DID | Vérifier depuis Docker |

**Un hébergement statique gratuit suffit** — pages GitHub, Netlify ou
équivalent — dès lors que le domaine y est rattaché avec un certificat valide.
Il n'y a que deux fichiers à servir, en lecture seule, sans aucune donnée
personnelle.

---

# 9. Estimation d'effort

| Chantier | Effort | Incertitude |
|---|---|---|
| A — Émission JSON-LD | 1 à 2 jours | **Forte** (contextes) |
| B — `did:web` | ½ à 1 jour | Faible |
| C — Publication des fichiers | 2 à 3 heures | Faible |
| D — Déploiement d'Inji Verify | 1 jour | Moyenne (compilation) |
| E — Export et QR | ½ à 1 jour | Faible |
| Intégration et mise au point | 1 à 2 jours | Moyenne |
| **Total** | **5 à 7 jours** de travail effectif | |

L'incertitude est concentrée sur le chantier A. Les autres sont des tâches
d'installation, longues mais prévisibles.

---

# 10. Ce que cette migration apporte au mémoire

Au-delà de la démonstration technique, elle **enrichit l'argumentaire** sur
plusieurs points que je pourrai défendre :

**Le passage de `did:key` à `did:web` est un choix de gouvernance, pas de
technique.** Avec `did:key`, la clé se prouve elle-même : personne ne sait qui
elle représente. Avec `did:web`, la confiance découle du **contrôle d'un nom de
domaine**. Pour un État, c'est la bonne sémantique — le domaine gouvernemental
matérialise l'autorité. C'est un excellent sujet de discussion en soutenance.

**Elle démontre une interopérabilité réelle, pas déclarée.** Beaucoup de projets
affirment « respecter le standard W3C ». Peu le prouvent en faisant valider leur
production par un logiciel tiers qu'ils n'ont pas écrit.

**Elle prolonge naturellement le travail sur e-Signet.** J'aurai alors intégré
**deux** composants MOSIP officiels : e-Signet pour l'authentification, Inji
Verify pour la vérification — c'est-à-dire les deux extrémités de la chaîne de
confiance.

---

# 11. Résultats de la mise en œuvre

L'étude a été exécutée. **L'objectif est atteint** : Inji Verify valide un
credential émis par ma plateforme.

## 11.1 Le résultat

Réponse de l'API de vérification de MOSIP :

```json
{
  "allChecksSuccessful": true,
  "schemaAndSignatureCheck": { "valid": true, "error": null },
  "expiryCheck": { "valid": true },
  "claims": {
    "familyName": "BAH",
    "givenName": "Amadou Oury",
    "nationality": "Guinéenne",
    "uin": "96944662741625",
    "id": "did:key:z6MkmKh7HxjqP67FfpJsAqVnXhL9s9KEtm6Jw55qGxuYR6A2"
  }
}
```

Et dans l'interface d'Inji Verify, après dépôt du QR Code :
**« Félicitations, le titre donné est valide ! »**, suivi des quatre attributs
du citoyen.

Aucune liaison n'existe entre les deux systèmes : Inji Verify n'a consulté que
le document DID et le contexte publiés sur le domaine.

## 11.2 Les étapes franchies

| # | Étape | Résultat |
|---|---|---|
| 1 | Domaine servi en HTTPS | l'enregistrement A pointait vers une adresse sans serveur ; corrigé |
| 2 | DID `did:web` créé | `did:web:gudustech.com` |
| 3 | Fichiers publiés | document DID et contexte, types MIME et CORS corrects |
| 4 | Résolution du DID | document résolu depuis le conteneur |
| 5 | Émission JSON-LD | credential produit, preuve Ed25519Signature2018 |
| 6 | Vérification par Veramo | positive |
| 7 | Déploiement d'Inji Verify | images publiées, aucune compilation nécessaire |
| 8 | **Vérification par Inji Verify** | **`allChecksSuccessful: true`** |
| 10 | QR Code PixelPass | validé par l'interface d'Inji Verify |

Le déploiement d'Inji Verify s'est révélé **plus simple que prévu** : des images
`injistack/inji-verify-*` sont publiées, ce qui dispense de la compilation Java
et Node annoncée par la documentation. Seuls trois ports ont dû être remappés.

## 11.3 Les trois obstacles réels

Aucun n'était celui que l'étude avait identifié comme risque principal. **Les
contextes JSON-LD n'ont posé aucun problème** — la stratégie de réduction du
vocabulaire à un seul terme propre a suffi. Les difficultés sont venues
d'ailleurs, et toutes du même endroit : les libertés que le standard laisse aux
implémentations.

**La clé passée au mauvais niveau.** Le fournisseur `did:web` de Veramo attend
la clé sous `options.key`, là où `did:key` la prend directement dans `options`.
Mal placée, elle est **ignorée sans erreur** et une clé aléatoire est générée :
le credential se trouvait signé par une clé absente du document publié. Le
message affiché — « aucune clé de signature adaptée » — ne désignait pas la
cause. Trouvé en comparant la clé de l'agent à celle publiée.

**La forme de l'émetteur.** J'émettais `"issuer": { "id": "…" }`. Le modèle W3C
admet aussi bien l'objet que la chaîne ; le validateur de MOSIP n'accepte que la
chaîne, et répond `ERR_INVALID_ISSUER`.

**La représentation de la clé.** Mon document publiait `publicKeyBase58`, format
canonique du type `Ed25519VerificationKey2018`. Or le résolveur `did:web` de
MOSIP ne lit que `publicKeyPem`, `publicKeyMultibase`, `publicKeyJwk` et
`publicKeyHex`. J'ai d'abord voulu ajouter `publicKeyMultibase` — la lecture du
code source a montré que cela aurait échoué également, car multibase, JWK et hex
ne sont décodés que pour la variante **2020**. Seul le **PEM** est associé au
type 2018 dans leur table d'algorithmes. Le document publie donc les deux
représentations de la même clé : `publicKeyBase58` pour Veramo, `publicKeyPem`
pour MOSIP.

> Ces trois obstacles disent la même chose, et c'est l'enseignement principal de
> l'étude : **la conformité à un standard ne garantit pas l'interopérabilité.**
> Le standard laisse des choix — objet ou chaîne, base58 ou PEM — et deux
> implémentations conformes peuvent ne pas se comprendre. On ne le découvre
> qu'en confrontant son travail à celui d'un autre.

## 11.4 Ce qui a été préservé

L'émission JWT est intacte, la clé de signature est la même dans les deux
formats, et toute la partie JSON-LD reste inactive si `DID_WEB_DOMAINE` n'est
pas défini. Aucun credential déjà délivré n'a été invalidé.

---

# 12. Conclusion et recommandation

**L'opération est faisable.** Aucun obstacle rédhibitoire n'apparaît : Veramo
sait produire du JSON-LD et gérer `did:web`, Inji Verify accepte exactement ce
couple, mes clés Ed25519 conviennent déjà, et la démonstration ne demande de
publier que **deux fichiers statiques** — pas d'exposer ma plateforme.

**Le risque est concentré en un seul point**, la résolution des contextes
JSON-LD, et il est atténuable en réduisant le vocabulaire propre à l'UIN.

**Le risque sur l'existant est nul**, à condition de tenir la règle de la double
émission : j'ajoute un format, je n'en retire aucun.

Je recommande donc de lancer les chantiers **dans l'ordre du plan**, en
respectant strictement les points de contrôle — en particulier la vérification
locale par Veramo avant tout contact avec Inji Verify.

**La première étape n'est pas du code** : c'est le domaine, le DNS et le
certificat. Tant que `https://<mon-domaine>/test.txt` ne répond pas depuis un
autre réseau, il est inutile d'écrire une ligne.

---

*Étude rédigée dans le cadre du mémoire « Guichet Unique et Identité Souveraine
avec MOSIP » — République de Guinée.*
