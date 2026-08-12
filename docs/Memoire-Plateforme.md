# Guichet Unique et Identité Souveraine avec MOSIP

## Document technique de la plateforme

**Mémoire de fin d'études** — Bahsaikou Abdoul Goudoussy
**Projet :** Guichet Unique Administratif de la République de Guinée
**Objet :** ce document décrit la plateforme que j'ai conçue et réalisée : son
architecture, ses choix techniques et leurs justifications, le détail de chaque
composant, les difficultés rencontrées et la manière dont je les ai résolues,
ainsi que les limites que j'assume.

---

# PARTIE I — CONTEXTE ET OBJECTIFS

## 1. Le problème

Un citoyen guinéen qui veut obtenir une carte d'identité, un passeport, un acte
de naissance ou un permis de conduire doit aujourd'hui :

- se déplacer physiquement dans **plusieurs administrations distinctes**, chacune
  disposant de son propre fichier ;
- **refournir à chaque fois les mêmes justificatifs**, parce qu'aucune
  administration ne peut interroger les données détenues par une autre ;
- prouver son identité par des **documents papier**, falsifiables et
  invérifiables à distance ;
- attendre sans visibilité sur l'avancement de son dossier.

Deux causes structurelles se cachent derrière ces symptômes. D'abord la
**fragmentation** : chaque ministère détient un morceau de l'identité du
citoyen, sans référentiel partagé. Ensuite l'**absence de preuve numérique
vérifiable** : rien ne permet à un tiers de contrôler l'authenticité d'un
document sans appeler l'administration émettrice.

## 2. Les objectifs

J'ai fixé cinq objectifs, qui structurent tout ce document :

| Objectif | Traduction technique |
|---|---|
| Point d'entrée unique | Une plateforme web unique donnant accès aux services de cinq ministères |
| Identité vérifiée | Authentification adossée au registre national via MOSIP |
| Identité souveraine | Le citoyen détient des preuves cryptographiques qu'il contrôle |
| Consentement effectif | Le citoyen autorise ou refuse chaque partage, champ par champ |
| Traçabilité | Tout accès à ses données est journalisé et consultable par lui |

## 3. Le périmètre

La plateforme couvre **cinq services administratifs** relevant de cinq
ministères différents :

| Code | Service | Ministère |
|---|---|---|
| `CNI` | Carte Nationale d'Identité | Ministère de l'Intérieur |
| `PASSEPORT` | Passeport biométrique | Ministère des Affaires Étrangères |
| `ACTE_NAISSANCE` | Certificat de naissance | Ministère de la Justice |
| `ATTESTATION_RES` | Attestation de résidence | Mairie |
| `PERMIS_CONDUIRE` | Permis de conduire | Ministère des Transports |

Trois profils d'utilisateurs interviennent : le **citoyen**, l'**agent
administratif** rattaché à un ministère, et l'**administrateur** de la
plateforme.

---

# PARTIE II — ARCHITECTURE GÉNÉRALE

## 4. Vue d'ensemble

```
                        ┌─────────────────────────────┐
                        │   NAVIGATEUR DU CITOYEN     │
                        │   React 18 + Vite  (:4000)  │
                        └──────────────┬──────────────┘
                                       │ HTTPS / JSON
                        ┌──────────────▼──────────────┐
                        │      API GATEWAY  (:3000)   │
                        │  routage · CORS · limitation│
                        └──┬─────────┬─────────┬──────┘
                           │         │         │
        ┌──────────────────▼──┐ ┌────▼──────┐ ┌▼──────────────────┐
        │   AUTH-SERVICE      │ │ DEMANDES  │ │  NOTIFICATION     │
        │      (:3001)        │ │  (:3002)  │ │     (:3003)       │
        │ • MOSIP / e-Signet  │ │ • dossiers│ │ • SMS / email     │
        │ • DID & credentials │ │ • PDF+QR  │ │   (simulés)       │
        │ • consentements     │ │ • RAG+LLM │ │                   │
        └──────────┬──────────┘ └─────┬─────┘ └─────────┬─────────┘
                   │                  │                 │
                   └────────┬─────────┴─────────────────┘
                            │
              ┌─────────────▼─────────────┐     ┌──────────────────┐
              │   PostgreSQL 15  (:5433)  │     │  Redis  (:6379)  │
              │   10 tables — le RNPP     │     │  OTP · sessions  │
              └───────────────────────────┘     └──────────────────┘

   ── Systèmes externes ─────────────────────────────────────────────
              ┌───────────────────────────────────────────┐
              │  MOSIP e-Signet (logiciel officiel MOSIP) │
              │  esignet :8088 · UI :3010 · registre :8082│
              └───────────────────────────────────────────┘
              ┌───────────────────────────────────────────┐
              │  MOSIP Inji Verify (vérificateur officiel) │
              │  UI :3020 · service :8080                  │
              └───────────────────────────────────────────┘
              ┌───────────────────────────────────────────┐
              │  gudustech.com — document DID et contexte  │
              │  JSON-LD (deux fichiers statiques, HTTPS)  │
              └───────────────────────────────────────────┘
              ┌───────────────────────────────────────────┐
              │  Groq — llama-3.3-70b (assistant RAG)     │
              └───────────────────────────────────────────┘
              ┌───────────────────────────────────────────┐
              │  Serveur MCP — 6 outils, transport stdio  │
              └───────────────────────────────────────────┘
```

## 5. Pourquoi une architecture en microservices

Le découpage n'est pas décoratif : chaque service correspond à une
**responsabilité qui évolue à son propre rythme** et, dans un déploiement réel,
relèverait d'une autorité différente.

| Service | Lignes | Responsabilité | Pourquoi séparé |
|---|---|---|---|
| `api-gateway` | 65 | Point d'entrée unique, routage, CORS, limitation de débit | Un seul port exposé : la surface d'attaque est réduite |
| `auth-service` | 1 542 | Identité, MOSIP, DID, credentials, consentements | Le composant le plus sensible — isolable et auditable seul |
| `demandes-service` | 1 583 | Dossiers, documents, assistant RAG | Le plus sollicité — celui qu'on met à l'échelle en premier |
| `notification-service` | 91 | SMS et emails | Dépend d'un opérateur externe : les pannes restent confinées |

Le **frontend** représente 4 621 lignes, le **serveur MCP** 159. L'ensemble
avoisine **8 000 lignes** écrites, hors dépendances.

Cette séparation a un bénéfice concret que j'ai constaté pendant le
développement : j'ai pu reconstruire et redémarrer l'`auth-service` une
vingtaine de fois pour intégrer e-Signet **sans jamais interrompre** le service
des demandes ni perdre une session en cours.

## 6. La passerelle API

Tout passe par le port 3000. Le gateway assure trois fonctions :

- **le routage** — `/api/auth/*` vers l'auth-service, `/api/demandes/*` vers le
  service des demandes, et ainsi de suite ;
- **la limitation de débit**, qui protège les points d'entrée publics ;
- **la politique CORS**, centralisée en un seul endroit plutôt que dupliquée
  dans chaque service.

Conséquence importante pour la sécurité : les microservices ne sont **jamais
joignables directement** depuis l'extérieur. Le navigateur ne connaît qu'une
seule adresse.

---

# PARTIE III — LE MODÈLE DE DONNÉES

## 7. Les dix tables

La base PostgreSQL joue le rôle de **Registre National des Personnes Physiques
(RNPP)** dans le prototype. Elle est construite par **neuf migrations
successives**, ce qui permet de rejouer l'historique du schéma.

| Table | Rôle |
|---|---|
| `citoyens` | Identité de référence : UIN, état civil, DID, statut de vérification |
| `utilisateurs` | Agents et administrateurs : email, mot de passe haché, rôle, ministère |
| `types_services` | Catalogue : libellé, ministère, coût, délai, pièces requises, FAQ, étapes |
| `demandes` | Dossiers déposés : service, statut, pièces jointes, numéro de suivi |
| `historique_demandes` | Chaque changement de statut, avec son auteur |
| `verifiable_credentials` | Attestations signées : type, attributs, JWT **et JSON-LD**, DID émetteur, expiration |
| `consentements` | Autorisation par service **et par champ** |
| `historique_acces` | Journal des accès aux données personnelles |
| `pre_inscriptions` | Demandes d'inscription en attente de validation |
| `notifications` | Messages destinés au citoyen |

## 8. Trois choix de conception à défendre

**Le consentement est une table, pas une colonne.** Un booléen « le citoyen
accepte » n'aurait rien voulu dire : le consentement est *relatif à un service*
et *à un ensemble de champs*. La table `consentements` porte donc un couple
`(citoyen, service)` et une liste JSON de champs autorisés. C'est ce qui rend
possible le refus sélectif décrit en partie V.

**La traçabilité est une table à part, jamais mise à jour.** `historique_acces`
n'accepte que des insertions. Un journal qu'on peut modifier ne prouve rien.

**Les credentials sont dissociés de l'identité.** Un citoyen a une ligne dans
`citoyens`, mais **plusieurs** credentials possibles. Cela reflète le modèle
W3C : l'identité est une chose, les attestations qu'on en tire en sont une
autre.

---

# PARTIE IV — L'IDENTITÉ

C'est le cœur du mémoire. Trois briques s'y superposent, et il est essentiel de
ne pas les confondre.

| Brique | Question à laquelle elle répond |
|---|---|
| **MOSIP e-Signet** | « Cette personne est-elle bien celle qu'elle prétend être ? » |
| **Veramo** | « Puis-je prouver à un tiers ce que l'État a certifié ? » |
| **MOSIP Inji Verify** | « Un tiers indépendant sait-il vérifier cette preuve ? » |
| **Consentement** | « Qui a le droit de voir quoi, et qui l'a décidé ? » |

Deux de ces quatre briques sont des **logiciels MOSIP officiels**, aux deux
extrémités de la chaîne : e-Signet authentifie à l'entrée, Inji Verify vérifie
à la sortie. Entre les deux, ma plateforme émet et le citoyen détient.

## 9. Identité centralisée ou décentralisée ?

La plateforme est **hybride**, et c'est un choix assumé.

**L'ancrage est centralisé.** L'UIN est attribué par l'État après enrôlement ;
lui seul fait autorité. Aucun système décentralisé ne peut décider qui est
citoyen guinéen — c'est un acte de souveraineté.

**L'usage est décentralisé.** Une fois l'identité vérifiée, le citoyen reçoit un
**DID** et des **Verifiable Credentials** qu'il détient et présente lui-même. Un
tiers peut les vérifier **sans interroger l'État**.

C'est exactement le modèle de la carte d'identité physique : l'État l'émet
(centralisé), mais vous la présentez au guichet d'une banque sans que la banque
téléphone au ministère (décentralisé). La différence est que la vérification
devient **cryptographique** au lieu d'être visuelle.

## 10. MOSIP : du simulé au réel

### 10.1 Première étape — le service simulé

J'ai d'abord écrit `mosip.service.js`, qui imite fidèlement les API MOSIP :
demande d'OTP, validation, retour eKYC. Cela m'a permis de construire toute la
plateforme sans dépendre d'un déploiement lourd.

**Sa limite est honnête** : c'était mon propre code. Rien ne prouvait que
l'architecture tenait face au vrai logiciel.

### 10.2 Seconde étape — e-Signet réel

MOSIP étant modulaire, j'ai déployé **e-Signet**, son service d'authentification
officiel, à partir des images publiées par MOSIP. Cinq conteneurs :

| Service | Port | Rôle |
|---|---|---|
| `esignet` | 8088 | service d'authentification OIDC |
| `esignet-ui` | 3010 | interface de connexion officielle |
| `mock-identity-system` | 8082 | registre d'identité **fourni par MOSIP** |
| `database` | 5455 | PostgreSQL propre à e-Signet |
| `redis` | 6380 | cache des transactions |

La distinction est capitale : **la chaîne d'authentification est réelle**, seule
la **source des données** est simulée — et par MOSIP lui-même, un registre
national n'étant évidemment pas accessible publiquement.

### 10.3 Le flux OpenID Connect

```
   Citoyen              Guichet Unique                    MOSIP e-Signet
      │  1. clic            │                                  │
      ├────────────────────►│ 2. génère state + nonce          │
      │  3. redirection vers la page officielle e-Signet       │
      ├───────────────────────────────────────────────────────►│
      │  4. UIN → OTP → écran de consentement                  │
      │◄──────────────────────────────────────────────────────►│
      │  5. retour ?code=…&state=…                             │
      │◄───────────────────────────────────────────────────────┤
      ├────────────────────►│ 6. POST /token                   │
      │                     │    + assertion signée RS256      │
      │                     ├─────────────────────────────────►│
      │                     │ 7. GET /userinfo (Bearer)        │
      │                     ├─────────────────────────────────►│
      │  8. session : DID + Verifiable Credential              │
      │◄────────────────────┤                                  │
```

Le point capital est l'étape 3 : **le citoyen ne saisit jamais ses identifiants
sur ma plateforme**. Il les saisit chez le fournisseur d'identité, qui affiche
le nom et le logo du service demandeur — première défense contre l'hameçonnage.

L'authentification du client se fait par **`private_key_jwt`** : ma plateforme
signe une assertion avec sa clé privée RSA, e-Signet la vérifie avec la clé
publique enregistrée. Aucun secret partagé ne circule.

### 10.4 Deux difficultés instructives

**`invalid_client` sur l'échange du code.** Mon conteneur joint e-Signet par
`host.docker.internal:8088`, mais e-Signet valide le champ `aud` de l'assertion
contre son **issuer public** `localhost:8088`. Deux chaînes différentes pour la
même machine, et la comparaison est littérale. J'ai donc séparé l'**adresse
réseau appelée** de l'**audience déclarée**. C'est un piège classique des
déploiements conteneurisés.

**Le `sub` n'est pas l'UIN.** e-Signet ne communique **jamais** l'identifiant
national au service client : il renvoie un **pseudonyme propre à chaque client
OIDC**. Le même citoyen aura un identifiant différent sur le portail des impôts
et sur celui de la santé.

> C'est un argument fort. Deux administrations **ne peuvent pas recouper leurs
> fichiers** à partir de cet identifiant. C'est l'application concrète de la
> minimisation des données — et c'est précisément ce que mon mock ne montrait
> pas, puisqu'il divulguait l'UIN sans réserve.

## 11. Veramo : l'identité souveraine cryptographique

### 11.1 Le problème que Veramo résout

Ma première implémentation SSI était **simulée** :

```js
const did = `did:mosip:GN${md5(uin).slice(0, 12).toUpperCase()}`;
const signature = `sha256:${md5(uin + nom + prenom)}`;
```

Un hachage n'est pas une signature. Le credential **ne pouvait pas être
vérifié** : un ministère devait faire confiance à ma base de données — ce qui
contredit le principe même de l'identité vérifiable.

### 11.2 L'implémentation réelle

**Veramo** est un framework TypeScript conforme aux standards W3C. Je l'ai
retenu parce qu'il s'intègre directement dans un backend Node.js, sans changer
de langage ni d'architecture.

| Élément | Choix technique |
|---|---|
| Méthode DID | `did:key` — auto-contenu, aucun registre externe requis |
| Courbe | Ed25519 |
| Format du credential | JWT signé en **EdDSA** |
| Dérivation des clés | `SHA-256(graine maîtresse : label)` — DID déterministe et reproductible |

Le choix du DID **déterministe** mérite d'être défendu : un citoyen qui se
reconnecte doit retrouver **le même** identifiant. En dérivant la clé d'une
graine maîtresse et de l'UIN, j'obtiens la stabilité sans stocker de clé privée
par citoyen.

### 11.3 Ce que le citoyen obtient

À sa première connexion, quel que soit le moyen d'authentification :

1. un **DID** — par exemple `did:key:z6MknpHwV1wJYJyfsqpr6ZNW…` ;
2. un **Verifiable Credential « Identité Nationale »**, signé par le DID
   émetteur de la République ;
3. ses **six consentements** ministériels, actifs par défaut ;
4. une **entrée de journal** consignant l'accès.

### 11.4 La vérification par un tiers

J'ai ajouté dans l'espace agent une page de **vérification d'identité** : on y
colle un credential — ou on saisit un UIN — et la plateforme répond par une
bannière verte ou rouge.

La vérification est **purement cryptographique** : elle contrôle la signature
contre la clé publique contenue dans le DID. Elle ne consulte pas ma base de
données. C'est ce qui distingue une preuve d'une simple affirmation.

**Sa limite est cependant réelle** : j'ai écrit l'émetteur *et* le vérificateur.
Un jury peut objecter que je suis juge et partie. C'est ce qui m'a conduit à
l'étape suivante.

## 12. La vérification par un logiciel que je n'ai pas écrit

C'est la démonstration la plus forte de tout le travail.

**Inji Verify** est l'outil de vérification de l'écosystème MOSIP, à côté
d'e-Signet. Je l'ai déployé localement et je lui ai soumis un credential émis
par ma plateforme. Sa réponse :

```json
{
  "allChecksSuccessful": true,
  "schemaAndSignatureCheck": { "valid": true, "error": null },
  "expiryCheck": { "valid": true },
  "claims": { "familyName": "BAH", "givenName": "Amadou Oury",
              "nationality": "Guinéenne", "uin": "96944662741625" }
}
```

**Aucune liaison n'existe entre les deux systèmes.** Inji Verify n'a consulté
que deux fichiers statiques publiés sur mon domaine : le document DID et le
vocabulaire du credential. C'est le modèle de confiance décentralisé dans son
principe même — la preuve voyage, l'émetteur n'est pas interrogé.

### 12.1 Ce qu'il a fallu changer

Mes credentials étaient conformes W3C et validés par ma propre implémentation.
Ils ont pourtant été **refusés trois fois**.

| Format | Avant | Après |
|---|---|---|
| Représentation | JWT | **JSON-LD** |
| Preuve | JWT signé | **Ed25519Signature2018** |
| Émetteur | `did:key` | **`did:web:gudustech.com`** |
| Clé de signature | Ed25519 | **inchangée** |

Le passage de `did:key` à `did:web` est un **choix de gouvernance, pas de
technique**. Avec `did:key`, la clé se prouve elle-même : elle est
mathématiquement valide, mais rien ne dit qui elle représente. Avec `did:web`,
la confiance découle du **contrôle d'un nom de domaine**. Pour un État, c'est la
sémantique correcte : le domaine gouvernemental matérialise l'autorité.

### 12.2 Les trois refus, et ce qu'ils enseignent

**La clé silencieusement ignorée.** Le fournisseur `did:web` de Veramo attend la
clé sous `options.key`, là où `did:key` la prend directement dans `options`. Mal
placée, elle est **ignorée sans la moindre erreur** et une clé aléatoire est
générée : mon credential se trouvait signé par une clé absente du document
publié. Le message affiché ne désignait pas la cause.

**L'émetteur refusé.** J'écrivais `"issuer": { "id": "…" }`. Le modèle W3C admet
l'objet **comme** la chaîne ; le validateur de MOSIP n'accepte que la chaîne.

**La clé publiée dans le mauvais format.** Mon document DID exposait la clé en
`publicKeyBase58`, format canonique du type `Ed25519VerificationKey2018`. Or le
résolveur de MOSIP ne lit que `publicKeyPem`, `publicKeyMultibase`,
`publicKeyJwk` et `publicKeyHex`. J'allais ajouter le multibase ; la lecture du
code source de MOSIP m'a montré que cela aurait échoué aussi, ces trois formats
n'étant décodés que pour la variante **2020**. Seul le **PEM** convient au type
2018. Le document publie donc les deux représentations de la même clé : base58
pour Veramo, PEM pour MOSIP.

> **C'est l'enseignement principal de tout mon travail : la conformité à un
> standard ne garantit pas l'interopérabilité.** Le standard laisse des choix —
> objet ou chaîne, base58 ou PEM — et deux implémentations également conformes
> peuvent ne pas se comprendre. On ne le découvre qu'en confrontant sa
> production à celle d'un autre.

### 12.3 Le citoyen emporte sa preuve

La vérification n'aurait pas de sens si le credential ne pouvait pas quitter la
plateforme. Le portefeuille comporte donc un bloc **« Emporter mon
attestation »** : le citoyen télécharge son credential en fichier, ou l'affiche
en **QR Code**.

Le QR utilise **PixelPass**, l'encodage de l'écosystème MOSIP — compression,
puis CBOR, puis base45 : 913 caractères ramenés à 755, un credential brut
dépassant la capacité d'un QR lisible.

C'est ce geste qui distingue une identité réellement souveraine d'un simple
compte en ligne. Auparavant, mon « portefeuille » affichait le credential sans
permettre de l'emporter : la preuve restait chez moi. Désormais le citoyen la
détient, et ma plateforme ne peut plus la modifier.

L'export est lui-même **journalisé** : c'est un accès à ses données, il apparaît
donc dans son propre historique.

## 13. Les quatre parcours d'authentification

| Parcours | Utilisateur | Mécanisme |
|---|---|---|
| OTP | Citoyen | UIN → code à usage unique via MOSIP simulé |
| Empreinte digitale | Citoyen | Capture biométrique simulée, vérifiée contre le registre |
| **MOSIP e-Signet** | Citoyen | **OpenID Connect vers le vrai logiciel MOSIP** |
| Email + mot de passe | Agent / Admin | bcrypt + JWT, rôles `AGENT` et `ADMIN` |

Un point d'architecture que je revendique : **les quatre parcours convergent
vers la même fonction**, `_creerSessionCitoyen()`. Quel que soit le moyen
d'authentification, la suite est identique — DID, credential, consentements,
journalisation. Ajouter un cinquième moyen demanderait une trentaine de lignes.

---

# PARTIE V — LE CONSENTEMENT

## 14. Le principe

Dans un guichet unique, le danger n'est pas le vol de données : c'est la
**concentration**. Réunir cinq ministères sur une même plateforme crée
mécaniquement un point où toute la vie administrative d'un citoyen devient
lisible d'un seul coup d'œil.

Le consentement est le contrepoids. Il ne suffit pas de l'afficher : il faut
qu'il **bloque effectivement** un traitement lorsqu'il est refusé.

## 15. Trois niveaux de granularité

**Par service.** Le citoyen active ou désactive chaque ministère. Six
consentements sont créés par défaut : guichet, Intérieur, Justice, Affaires
Étrangères, Transports, Mairie.

**Par champ.** À l'intérieur d'un service, il choisit les données précises. Le
Ministère de la Justice reçoit par défaut nom, prénom, UIN et adresse — le
citoyen peut retirer l'adresse tout en gardant le service actif.

**Par claim OIDC.** Sur le parcours e-Signet, l'écran de consentement de MOSIP
liste les champs demandés et le citoyen les autorise un par un. Les deux
systèmes appliquent la même philosophie, ce qui conforte mes choix.

## 16. L'application effective

Un middleware `consent.js` vérifie le consentement **avant** tout traitement.

Un bogue rencontré mérite d'être raconté, car il illustre une subtilité réelle :
le contrôle de consentement s'exécutait **avant** l'intergiciel de téléversement
de fichiers. Or celui-ci est ce qui remplit `req.body`. Le contrôle lisait donc
un corps de requête **vide** et laissait tout passer. La correction a consisté à
inverser l'ordre : `upload.array()` puis `checkConsent`.

> La leçon vaut d'être formulée : **un contrôle de sécurité mal placé dans une
> chaîne d'intergiciels est un contrôle absent.** Il s'affichait correctement
> dans l'interface et ne bloquait rien.

## 17. La limite du consentement

En testant e-Signet, j'ai refusé tous les champs sur l'écran de consentement.
La connexion a réussi, mais le service ne renvoyait que l'identifiant
pseudonyme : la plateforme a créé un **compte sans nom ni contact**, impossible
à rattacher.

J'ai corrigé sur deux niveaux, selon le principe de la défense en profondeur :
la requête d'autorisation déclare désormais le nom comme **claim essentiel** —
e-Signet verrouille alors ce champ — et le point d'entrée de retour refuse la
session avec un message explicite si le nom manque malgré tout.

> **Le consentement n'est pas absolu.** Un citoyen peut refuser sa photo ou sa
> date de naissance, mais un service qui délivre un acte d'état civil ne peut
> pas travailler sans nom. Le rôle du claim essentiel est de rendre cette
> frontière explicite *avant* que le citoyen décide, plutôt que de la laisser
> échouer après.

## 18. La traçabilité

Chaque accès aux données personnelles est consigné dans `historique_acces` :
quel service, quel motif, quelles données, à quelle date. Le citoyen consulte ce
journal depuis son espace, onglet **Historique**.

C'est le pendant nécessaire du consentement : autoriser sans pouvoir vérifier
l'usage n'aurait pas de sens.

---

# PARTIE VI — LES SERVICES ADMINISTRATIFS

## 19. Le cycle de vie d'une demande

```
  CITOYEN                        AGENT DU MINISTÈRE
     │                                   │
     │ 1. choisit un service             │
     │ 2. dépose ses pièces              │
     │ 3. contrôle du consentement ──────┼──► refus si désactivé
     │ 4. demande créée : EN_ATTENTE     │
     │    → numéro de suivi GU-XXXX-XXXX │
     │                                   │
     │                    5. consulte le dossier
     │                    6. contrôle du consentement
     │                    7. VALIDE ou REJETE (avec motif)
     │                                   │
     │ 8. notification + PDF officiel avec QR Code
     │◄──────────────────────────────────┤
```

Chaque transition est écrite dans `historique_demandes` avec son auteur : le
dossier porte sa propre histoire.

## 20. Le document officiel et son QR Code

Une demande validée produit un **PDF** généré automatiquement, portant un **QR
Code** qui permet à un tiers — employeur, banque, autre administration — de
vérifier le document sans contacter l'administration émettrice.

### La faille corrigée

Ma première version encodait **l'UIN en clair** dans le QR Code. N'importe qui
scannant le document lisait l'identifiant national du porteur.

La correction repose sur une **URL signée par HMAC-SHA256** : le QR Code ne
contient plus que le numéro de suivi et une signature. Le serveur recalcule la
signature avant de répondre. Le document reste vérifiable, mais **ne divulgue
plus rien** à qui le scanne sans autorisation.

> Ce défaut est instructif : il ne venait pas d'une négligence de codage mais
> d'une confusion entre **vérifiable** et **lisible**. Un document doit pouvoir
> être authentifié sans que son contenu soit exposé.

---

# PARTIE VII — INTELLIGENCE ARTIFICIELLE

## 21. L'assistant RAG

**RAG** — *Retrieval-Augmented Generation* — répond à une question en
**récupérant** d'abord les passages pertinents d'une base documentaire, puis en
les faisant **reformuler** par un modèle de langage.

L'intérêt pour une administration est décisif : le modèle ne répond **que** sur
la base des documents fournis. Il n'invente pas de délai ni de pièce
justificative — c'est la condition pour qu'un service public puisse l'utiliser.

### 21.1 La chaîne de traitement

| Étape | Fonction | Rôle |
|---|---|---|
| 1 | `construireCorpus()` | Découpe le catalogue, les FAQ et les guides en fragments |
| 2 | `normaliser()` | Retire accents, ponctuation et mots vides |
| 3 | `SYNONYMES` | Rapproche le vocabulaire courant du vocabulaire administratif |
| 4 | `recuperer()` | Score chaque fragment, garde les 4 meilleurs |
| 5 | `genererReponseLLM()` | Fait rédiger la réponse à partir de ces seuls fragments |
| 6 | `genererReponse()` | Repli hors-ligne, par modèles de phrases |

Le **repli** est important : si la clé d'API est absente ou le service
indisponible, l'assistant répond quand même, en moins bon français mais avec les
mêmes informations. Un service public ne peut pas dépendre entièrement d'un
prestataire externe.

### 21.2 Le modèle de langage

| Paramètre | Valeur | Justification |
|---|---|---|
| Fournisseur | Groq | Temps de réponse très court |
| Modèle | `llama-3.3-70b-versatile` | Modèle ouvert, bon niveau en français |
| Température | 0,2 | Basse volontairement : on veut de l'exactitude, pas de la créativité |
| Longueur maximale | 400 jetons | Réponses courtes, adaptées à une fenêtre de discussion |

### 21.3 Trois raffinements issus des tests

**L'assistant est conscient du rôle.** Agents et citoyens ne posent pas les
mêmes questions. Un citoyen demande « quels papiers pour un passeport ? », un
agent « comment rejeter un dossier incomplet ? ». Le contexte injecté diffère
selon le rôle.

**Il a une mémoire conversationnelle.** L'historique est transmis au modèle. Sans
cela, il resaluait l'utilisateur à chaque message et ne comprenait pas un simple
« oui » en réponse à sa propre question.

**Il décrit le parcours *sur la plateforme*.** Il expliquait au départ la
démarche physique — se rendre à la mairie, faire la queue. J'injecte désormais
explicitement le parcours numérique dans le contexte.

## 22. Le serveur MCP

Le **Model Context Protocol** est un standard ouvert qui permet à un assistant
IA d'appeler des outils déclarés, en JSON-RPC. Là où le RAG **lit des
documents**, le MCP **interroge les données vivantes**.

Mon serveur expose **six outils en lecture seule**, via le transport `stdio` :

| Outil | Ce qu'il fait |
|---|---|
| `rechercher_citoyen` | Recherche dans le RNPP par nom, prénom ou UIN |
| `verifier_identite` | Confirme l'existence d'un UIN et son statut de vérification |
| `statistiques_registre` | Compteurs : citoyens, vérifiés, demandes, pré-inscriptions |
| `lister_services` | Catalogue des services actifs |
| `consulter_service` | Détail d'un service : pièces, coût, délai, validité |
| `suivre_demande` | État d'un dossier à partir de son numéro de suivi |

**Le choix de la lecture seule est délibéré.** Techniquement, rien n'empêchait
d'exposer la validation de dossiers. Mais confier à un assistant IA le pouvoir
de **modifier** l'état civil d'un citoyen serait irresponsable au stade d'un
prototype. La décision administrative reste humaine ; l'IA aide à la préparer.

---

# PARTIE VIII — LE FRONTEND

## 23. La migration vers React

La première version était en HTML, CSS et JavaScript natif. Elle fonctionnait,
mais atteignait ses limites : duplication du balisage, état applicatif dispersé
dans le DOM, aucune réutilisation.

J'ai migré vers **React 18 + Vite**. Le gain concret est la disparition des
états incohérents : l'interface **découle** des données au lieu d'être
synchronisée à la main.

## 24. La structure

| Élément | Contenu |
|---|---|
| Contextes | `AuthContext` (session, rôle), `CitoyenContext` (données), `ToastContext` (messages) |
| Pages publiques | Accueil, connexion, retour e-Signet |
| Espace citoyen | Tableau de bord, détail d'un service, formulaire de demande, portefeuille |
| Espace agent | Dossiers, détail, pré-inscriptions, gestion des agents, **vérification d'identité** |
| Composants | Barre de navigation, cloche de notifications, assistant, modale, badge, icônes |

Le routage utilise **HashRouter**, ce qui permet de servir l'application comme
un simple ensemble de fichiers statiques, sans configuration serveur. Cela a une
conséquence sur e-Signet : les paramètres de retour arrivent **après le `#`** et
doivent être lus dans `window.location.hash`.

## 25. Le système visuel

Une refonte a remplacé **tous les emojis par des icônes SVG** dessinées dans un
composant unique — une cinquantaine de tracés au style uniforme. Un emoji se
rend différemment selon le système d'exploitation et jure dans une interface
gouvernementale.

La palette est restée inchangée — bleu institutionnel `#1F4E79` — mais
l'ensemble a été modernisé : ombres douces en profondeur, dégradés, transitions.
Un logo dédié a été créé, reprenant l'édifice public et le bandeau tricolore
guinéen ; il sert d'icône d'onglet **et** de logo affiché sur la page de
connexion e-Signet.

---

# PARTIE IX — DÉPLOIEMENT

## 26. Docker Compose

Six conteneurs : PostgreSQL, Redis, les quatre microservices. Chaque service a
son `Dockerfile`, ses variables d'environnement et son contrôle de santé.

Deux conflits de ports ont dû être arbitrés, et méritent d'être connus :

| Conflit | Résolution |
|---|---|
| PostgreSQL natif occupait déjà 5432 | Le conteneur est exposé sur **5433** |
| e-Signet UI voulait le port 3000, pris par le gateway | UI exposée sur **3010** |
| Le Redis d'e-Signet voulait 6379 | Exposé sur **6380** |

Sur ce dernier point, une subtilité Docker Compose : une liste `ports:` déclarée
dans un fichier de surcharge est **fusionnée**, pas remplacée. Il faut la
directive **`!override`** pour réellement substituer la redirection.

## 27. Kubernetes

J'ai écrit les manifestes complets — ce n'est pas de la théorie :

| Répertoire | Contenu |
|---|---|
| `namespace.yaml` | Isolation logique de la plateforme |
| `configmaps/` | Configuration non sensible |
| `secrets/` | Mots de passe et clés |
| `deployments/` | Six déploiements, avec sondes de vivacité et de disponibilité |
| `services/` | Exposition interne des microservices |
| `ingress.yaml` | Point d'entrée HTTP externe |

L'intérêt pour un déploiement national est net : **mise à l'échelle
horizontale** du service le plus sollicité sans toucher aux autres,
**redémarrage automatique** d'une instance défaillante, **mise à jour
progressive** sans interruption.

## 28. Le démarrage

La démonstration repose sur **trois briques lancées séparément** : la pile du
guichet, la pile e-Signet et le serveur du frontend. J'en ai fait les frais : un
frontend éteint fait échouer l'authentification e-Signet **au moment de l'OTP**,
alors que la panne est en aval, sur la redirection.

J'ai donc écrit `demarrer-tout.py`, qui démarre les trois dans le bon ordre, ne
relance que ce qui manque, et vérifie que chaque service répond.

Un point technique découvert à cette occasion : **les images MOSIP ne supportent
pas un simple redémarrage**. Leurs scripts d'entrée rejouent un dézippage qui
échoue sur les fichiers du lancement précédent. Il faut recréer les conteneurs
— mais recréer efface le **keystore PKCS12** des clés maîtres, alors que la base
en garde les références, et l'application réclame alors un alias absent. Les
deux opérations sont donc indissociables : recréer **et** purger les références
de clés, pour qu'elles soient régénérées ensemble.

---

# PARTIE X — SÉCURITÉ

## 29. Synthèse des mesures

| Domaine | Mesure |
|---|---|
| Mots de passe | bcrypt — jamais stockés en clair |
| Sessions | JWT signé, durée limitée, rôle embarqué |
| Autorisation | Middleware par rôle sur chaque route protégée |
| Surface d'exposition | Un seul port public ; les microservices sont internes |
| Débit | Limitation sur les points d'entrée publics |
| Injection SQL | Requêtes paramétrées systématiques |
| Validation | `express-validator` sur toutes les entrées |
| Documents | URL signée HMAC-SHA256 — le QR ne divulgue plus l'UIN |
| Authentification fédérée | `private_key_jwt` RS256, `state` anti-CSRF, `nonce` anti-rejeu |
| Credentials | Signature EdDSA vérifiable par un tiers |
| Consentement | Contrôlé avant tout traitement, granularité par champ |
| Traçabilité | Journal en insertion seule |
| Secrets | Clé privée OIDC montée en lecture seule, exclue du dépôt |

## 30. La défense en profondeur, concrètement

Le parcours e-Signet illustre l'empilement volontaire des protections :

1. le `state` garantit que la réponse correspond bien à ma demande ;
2. le `nonce` empêche qu'un jeton obtenu ailleurs soit rejoué ;
3. l'assertion client est signée, expire en 5 minutes et porte un identifiant
   unique `jti` ;
4. le code d'autorisation est à usage unique ;
5. le consentement du citoyen est explicite ;
6. le nom est un claim essentiel, verrouillé côté fournisseur ;
7. et le backend refuse encore la session si le nom manque malgré tout.

Chaque niveau protège d'une défaillance du précédent.

---

# PARTIE XI — RÉSULTATS ET LIMITES

## 31. Ce qui fonctionne et a été vérifié

| Fonctionnalité | État |
|---|---|
| Quatre parcours d'authentification | vérifiés de bout en bout |
| e-Signet réel : OTP → consentement → session | vérifié |
| DID `did:key` et `did:web`, credentials signés EdDSA | vérifiés |
| Vérification d'un credential par un agent | vérifiée |
| **Vérification par Inji Verify, l'outil officiel MOSIP** | **vérifiée — `allChecksSuccessful: true`** |
| Export de l'attestation par le citoyen : fichier et QR PixelPass | vérifié |
| Consentement par service et par champ, bloquant | vérifié |
| Cycle complet d'une demande jusqu'au PDF signé | vérifié |
| Assistant RAG, adapté au rôle, avec repli hors-ligne | vérifié |
| Serveur MCP, six outils | vérifié |
| Manifestes Kubernetes | écrits |

## 32. Les limites que j'assume

Les énoncer soi-même vaut mieux que se les voir opposer.

**Le registre d'identité reste simulé** — mais par le composant *de MOSIP*, pas
par moi. Un registre national réel n'est pas accessible publiquement, ce qui est
normal.

**Aucune notification n'est réellement envoyée.** Ni SMS ni email. L'interface
annonce un envoi qui n'a pas lieu ; l'UIN attribué s'affiche seulement à l'écran
de l'agent. Il faudrait un fournisseur — Twilio, Orange API, un serveur SMTP.

**La signature du jeton UserInfo n'est pas vérifiée.** Je décode le JWT sans
contrôler sa signature contre le JWKS d'e-Signet. Acceptable sur un réseau local
en HTTP, mais c'est le premier point à corriger avant toute mise en production.

**La biométrie est simulée.** L'interface reproduit un scanner d'empreinte, mais
aucun capteur n'est branché. e-Signet sait pourtant gérer la biométrie réelle
via SBI.

**Le déploiement de la plateforme reste local**, sur une seule machine, en HTTP.
Un déploiement réel exigerait HTTPS de bout en bout et un module matériel de
sécurité pour les clés privées. Le domaine `gudustech.com` sert en revanche
réellement, en HTTPS, le document DID et le vocabulaire du credential — c'est ce
qui rend la vérification par un tiers possible.

**Les clés du citoyen restent conservées par l'État.** Elles sont dérivées d'une
graine serveur : le modèle est *custodial*, cohérent avec une identité
nationale, mais une souveraineté complète placerait la clé privée sur l'appareil
du citoyen. C'est précisément ce qu'apporterait un portefeuille comme Inji
Wallet.

**L'UIN est généré aléatoirement** à la validation d'une pré-inscription. Dans
la réalité MOSIP, il est attribué par le registre national après enrôlement
biométrique en centre.

## 33. Perspectives

- Vérifier la signature du jeton UserInfo contre `/.well-known/jwks.json`.
- Activer l'authentification biométrique réelle d'e-Signet via SBI.
- Brancher un fournisseur SMS et un serveur SMTP.
- Passer en HTTPS et déplacer les clés dans un gestionnaire de secrets.
- Proposer au citoyen, à sa première connexion e-Signet, de **lier** son compte
  existant plutôt que d'en créer un nouveau.
- Déployer effectivement sur un cluster Kubernetes.

### La suite naturelle : le portefeuille du citoyen

Avoir intégré e-Signet puis Inji Verify désigne d'elle-même la brique suivante :
**Inji Wallet**, le portefeuille mobile de l'écosystème MOSIP.

Aujourd'hui, le citoyen exporte son attestation en fichier ou en QR Code. C'est
suffisant pour prouver l'interopérabilité, mais son portefeuille reste **une
page de mon site** : les clés sont dérivées par mon serveur, et c'est encore
l'État qui les détient. Un portefeuille mobile déplacerait la clé privée sur
**l'appareil du citoyen** — ce serait la souveraineté complète.

Mon e-Signet est d'ailleurs déjà prêt pour cela : il annonce le facteur
d'authentification `mosip:idp:acr:linked-wallet` et le lien profond d'Inji. Il
ne manque que le portefeuille en face.

Le chemin complet supposerait **Inji Certify** comme émetteur — son greffon
PostgreSQL lirait directement mon registre — un serveur Keycloak pour son
autorisation, et l'application mobile. C'est un second travail, que je décris
ici pour montrer où s'arrête le mien et où commencerait le suivant.

---

# PARTIE XII — CONCLUSION

La plateforme démontre qu'un guichet unique administratif peut être **à la fois
centralisé dans son ancrage et décentralisé dans son usage**.

Centralisé, parce que seul l'État peut décider qui est citoyen : l'identité est
ancrée dans un registre national, et l'authentification passe par le **logiciel
MOSIP officiel** selon un protocole standard.

Décentralisé, parce que le citoyen **emporte** ensuite des preuves
cryptographiques qu'il présente à qui il veut, et qu'il garde la main sur ce qui
est partagé, avec qui, et avec la trace de chaque accès.

Cette seconde affirmation n'est pas restée théorique. Elle a été **démontrée** :
une attestation exportée depuis le portefeuille d'un citoyen a été validée par
**Inji Verify**, le vérificateur officiel de MOSIP — un logiciel que je n'ai pas
écrit, qui n'a consulté ni ma base ni mes services, mais seulement deux fichiers
statiques publiés sur mon domaine.

La chaîne complète met donc en jeu **deux composants MOSIP officiels** à ses
deux extrémités : e-Signet authentifie le citoyen à l'entrée, Inji Verify
contrôle la preuve à la sortie. Entre les deux, ma plateforme émet, et le
citoyen détient.

Le travail le plus instructif n'a pas été d'écrire les fonctionnalités, mais de
**confronter le prototype à des logiciels que je ne contrôlais pas**. Chaque
obstacle a révélé une contrainte que mon service simulé ignorait, parce qu'il
était complaisant : la validation stricte de l'audience, le refus de divulguer
l'identifiant national, la séparation des registres, puis — côté vérification —
la forme de l'émetteur et la représentation de la clé publique.

Ces obstacles convergent vers un même enseignement, qui est sans doute le
principal de ce mémoire : **la conformité à un standard ne garantit pas
l'interopérabilité**. Le standard laisse des choix, et deux implémentations
également conformes peuvent ne pas se comprendre. Un système qui n'a jamais
dialogué qu'avec lui-même ne sait pas encore s'il est interopérable — il sait
seulement qu'il est cohérent.

C'est cette confrontation, plus que le code lui-même, qui donne au prototype sa
valeur de démonstration.

---

*Document rédigé dans le cadre du mémoire « Guichet Unique et Identité
Souveraine avec MOSIP » — République de Guinée.*
