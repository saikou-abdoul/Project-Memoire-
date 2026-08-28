# CHAPITRE 4 — RÉALISATION

Le chapitre précédent a défini une architecture et des principes. Celui-ci rend
compte de leur mise en œuvre : ce qui a été construit, avec quels outils, et
surtout **pourquoi chaque décision a été prise ainsi plutôt qu'autrement**.

J'ai choisi de ne pas dérouler le code fonction par fonction — un mémoire n'est
pas une documentation technique. Je m'attache plutôt aux décisions structurantes,
à leurs justifications, et aux difficultés qui ont contraint à les réviser. Les
détails d'implémentation figurent en annexe et dans les rapports techniques
joints.

Le chapitre suit l'ordre de construction : le socle applicatif (§ 4.2),
l'authentification (§ 4.3), l'identité souveraine (§ 4.4), le consentement
(§ 4.5), les services administratifs (§ 4.6), le portefeuille du citoyen
(§ 4.7), l'assistance (§ 4.8), l'interface (§ 4.9) et le déploiement (§ 4.10).

---

## 4.1 Environnement et choix d'outillage

### 4.1.1 Les technologies retenues

**Tableau 4.1 — Pile technique**

| Couche | Technologie | Motif du choix |
|---|---|---|
| Services | Node.js, Express | écosystème riche en bibliothèques d'identité |
| Base de données | PostgreSQL 16 | types JSON natifs, contraintes fortes |
| Cache | Redis | expiration native, adaptée aux codes à usage unique |
| Interface | React 18, Vite | état applicatif dérivé des données |
| Identité souveraine | Veramo | bibliothèque TypeScript conforme W3C |
| Conteneurisation | Docker, Docker Compose | reproductibilité de l'environnement |
| Orchestration | Kubernetes | mise à l'échelle par service |

Le choix de **Node.js** appelle une justification, le monde de l'identité
numérique étant largement dominé par Java. Il tient à un critère décisif : les
bibliothèques d'identité auto-souveraine conformes aux normes W3C — Veramo au
premier chef — sont écrites en TypeScript. Adopter Java aurait imposé soit de
renoncer à ces bibliothèques, soit de faire cohabiter deux écosystèmes.

### 4.1.2 Une contrainte technique notable

Veramo, dans sa version 7, n'est distribué qu'au format **module ECMAScript**,
tandis que le reste du projet suit la convention CommonJS. Ces deux formats ne
s'importent pas de la même manière.

La solution retenue consiste à charger la bibliothèque par **importation
dynamique**, puis à conserver l'agent en cache pour éviter de le reconstruire à
chaque appel :

```js
let _agentPromise = null;
async function getAgent() {
  if (_agentPromise) return _agentPromise;
  _agentPromise = (async () => {
    const { createAgent } = await import('@veramo/core');
    // …
  })();
  return _agentPromise;
}
```

Ce détail illustre une réalité du développement logiciel que le mémoire aurait
tort de taire : une part du travail consiste à faire cohabiter des composants qui
n'ont pas été conçus ensemble.

---

## 4.2 Le socle applicatif

### 4.2.1 Le découpage en microservices

Quatre services ont été réalisés (tableau 4.2). Le découpage suit une règle
simple : **chaque service correspond à une responsabilité qui évolue à son propre
rythme** et qui, dans un déploiement réel, relèverait d'une autorité distincte.

**Tableau 4.2 — Les services réalisés**

| Service | Port | Lignes | Responsabilité |
|---|---|---|---|
| `api-gateway` | 3000 | 65 | routage, CORS, limitation de débit |
| `auth-service` | 3001 | 2 208 | identité, MOSIP, credentials, consentements |
| `demandes-service` | 3002 | 1 583 | dossiers, documents, assistant |
| `notification-service` | 3003 | 91 | messages au citoyen |

Ce découpage a produit un bénéfice que je n'avais pas anticipé et que
l'intégration de MOSIP a rendu manifeste : j'ai reconstruit et redémarré le
service d'authentification plusieurs dizaines de fois pour éprouver les
protocoles, **sans jamais interrompre** le service des demandes ni perdre une
session en cours. Un système monolithique aurait rendu ce travail bien plus
pénible.

### 4.2.2 La passerelle

Un seul port est exposé. Les microservices ne sont **jamais joignables
directement** depuis l'extérieur : le navigateur ne connaît qu'une adresse, ce
qui réduit d'autant la surface d'attaque. La passerelle centralise en outre la
politique de partage des ressources et la limitation de débit, plutôt que de les
dupliquer dans chaque service.

### 4.2.3 Le modèle de données

La base compte **dix tables**, construites par **neuf migrations successives** —
ce qui permet de rejouer l'historique du schéma et de reconstruire
l'environnement à l'identique.

Trois choix de conception méritent d'être défendus.

**Le consentement est une table, non une colonne.** Un simple indicateur « le
citoyen accepte » n'aurait rien signifié : le consentement porte sur *un service*
et sur *un ensemble de champs*. La table associe donc un couple (citoyen,
service) à une liste de données autorisées. C'est ce qui rend possible le refus
sélectif décrit au § 4.5.

**La traçabilité est une table en insertion seule.** Un journal que l'on peut
modifier ne prouve rien.

**Les credentials sont dissociés de l'identité.** Un citoyen a une ligne
d'identité mais peut détenir plusieurs attestations. Cela reflète le modèle W3C,
où l'identité et les preuves qu'on en tire sont deux choses distinctes.

---

## 4.3 L'authentification : quatre parcours, une convergence

### 4.3.1 Les parcours réalisés

**Tableau 4.3 — Les moyens d'authentification**

| Parcours | Utilisateur | Mécanisme |
|---|---|---|
| Code à usage unique | citoyen | UIN puis OTP, via le service MOSIP simulé |
| Empreinte digitale | citoyen | capture simulée, vérifiée contre le registre |
| **MOSIP e-Signet** | citoyen | **OpenID Connect vers le logiciel MOSIP réel** |
| Courriel et mot de passe | agent, administrateur | bcrypt et jeton de session |

### 4.3.2 Deux modèles de confiance, et non un seul

Les quatre parcours n'offrent pas la même confidentialité, et il faut le dire
plutôt que le laisser découvrir.

**Tableau 4.4 — Ce que la plateforme apprend, selon le parcours**

| Parcours | La plateforme reçoit | Le citoyen a |
|---|---|---|
| Code à usage unique | l'identifiant national | saisi lui-même son identifiant |
| Empreinte digitale | l'identifiant national | présenté lui-même son identifiant |
| **MOSIP e-Signet** | **un pseudonyme sectoriel** | consenti attribut par attribut |

Dans les deux premiers, le citoyen **communique son identifiant national à la
plateforme** — il le saisit sur l'écran de connexion. La plateforme le connaît
donc, parce qu'il le lui a donné.

Dans le parcours e-Signet, elle ne le connaît pas du tout : elle reçoit un
pseudonyme propre au partenaire, et le registre demeure seul à détenir le lien.

Cette différence n'est pas un défaut de conception. Elle recouvre deux
situations distinctes. Un citoyen qui se connecte au portail de son propre État
choisit de s'y identifier ; une banque qui vérifie une attestation n'a aucune
raison d'apprendre un numéro national, et ne l'apprend pas.

Deux garanties encadrent néanmoins les parcours directs. La plateforme
**n'invente jamais une identité** : elle la demande au registre et refuse la
connexion si personne n'y est enrôlé sous cet identifiant. Et **chaque
consultation du registre est journalisée avec son demandeur**, de sorte que
l'accès à un état civil laisse une trace du côté de l'autorité qui le détient.

### 4.3.3 Une convergence assumée

Les quatre parcours aboutissent à **la même fonction**,
`_creerSessionCitoyen()`. Quel que soit le moyen d'authentification, la suite est
identique : création ou mise à jour du citoyen, génération de l'identifiant
décentralisé, émission du credential, initialisation des consentements,
journalisation de l'accès, délivrance du jeton de session.

Cette convergence est un choix d'architecture délibéré. Elle garantit qu'aucun
parcours ne peut contourner une étape — un citoyen authentifié par empreinte
reçoit exactement les mêmes garanties que par e-Signet — et elle réduit l'ajout
d'un cinquième moyen à une trentaine de lignes.

### 4.3.4 Le déploiement d'e-Signet

MOSIP étant modulaire, il n'était pas nécessaire — ni réaliste — de déployer la
plateforme entière. J'ai retenu **e-Signet**, son service d'authentification
officiel, celui qui fait précisément le lien entre un service public en ligne et
le registre national.

Cinq conteneurs ont été déployés à partir des images publiées par MOSIP. Une
distinction doit être posée nettement : **la chaîne d'authentification est
réelle** ; seule la **source des données d'identité** est simulée — par un
composant fourni par MOSIP lui-même, un registre national n'étant pas accessible
publiquement.

Ma plateforme a été enregistrée comme **client OpenID Connect**. Une paire de
clés RSA a été générée : le service conserve la clé publique, la plateforme signe
ses requêtes avec la clé privée. C'est la méthode `private_key_jwt` [11], plus robuste
qu'un secret partagé puisque aucun secret ne circule sur le réseau.

### 4.3.5 Une difficulté révélatrice

Le premier parcours complet échouait à l'échange du code contre un jeton, sur un
message trompeur : `invalid_client`. Le client était pourtant enregistré et
actif.

La cause tenait à une distinction que je n'avais pas faite. Mon conteneur joint
e-Signet par une adresse interne au réseau Docker, et je construisais l'audience
de mon assertion à partir de cette adresse. Or le service valide ce champ contre
son **adresse publique**. Les deux désignent la même machine, mais ce sont deux
chaînes différentes, et la comparaison est littérale.

La correction a consisté à séparer explicitement l'**adresse réseau** — celle que
l'on appelle — de l'**adresse d'identité** — celle que l'on déclare. Cette
distinction, apprise ici, s'est révélée déterminante à plusieurs reprises par la
suite.

---

## 4.4 L'identité souveraine

### 4.4.1 De la simulation à la cryptographie

Ma première implémentation était **simulée** : un hachage tenait lieu
d'identifiant décentralisé, un autre de signature. Le credential ne pouvait donc
pas être vérifié — un ministère devait faire confiance à ma base de données, ce
qui contredit le principe même de l'identité vérifiable.

Le passage à **Veramo** a remplacé cette simulation par de la cryptographie
véritable : identifiants conformes W3C, paires de clés Ed25519, credentials
signés et vérifiables par un tiers.

### 4.4.2 Un choix de conception : le déterminisme

Les clés sont dérivées de façon déterministe à partir d'une graine serveur et de
l'identifiant du citoyen. Deux propriétés en découlent : un citoyen retrouve **le
même** identifiant à chaque connexion, et aucune clé privée n'a besoin d'être
stockée par citoyen.

Ce choix a une contrepartie que j'assume : l'État détient les clés. C'est un
modèle *custodial*, cohérent avec une identité nationale — l'État est déjà
l'autorité qui atteste — mais qui n'est pas la souveraineté totale, laquelle
placerait la clé privée sur l'appareil du citoyen. Le § 4.7 montre comment
l'export réduit cet écart.

### 4.4.3 Le passage à `did:web`

L'interopérabilité avec l'écosystème MOSIP a imposé une seconde évolution : le
passage d'un identifiant auto-contenu à un identifiant adossé au **nom de
domaine** de l'État.

Ce n'est pas un choix technique mais de **gouvernance**. Avec un identifiant
auto-contenu, la clé se prouve elle-même mais ne dit pas qui elle représente.
Avec `did:web`, la confiance découle du **contrôle d'un nom de domaine** — pour
un État, la sémantique juste : le domaine gouvernemental matérialise l'autorité.

La mise en œuvre n'a demandé de publier que **deux fichiers statiques** sur le
domaine : le document décrivant la clé publique de l'émetteur, et le vocabulaire
des credentials. La plateforme, elle, demeure entièrement locale — point
important, car il montre qu'une identité vérifiable par des tiers n'exige pas
d'exposer le système d'information.

### 4.4.4 Le vocabulaire publié

Les attributs du credential ont été exprimés, autant que possible, dans un
vocabulaire standard : seul l'identifiant national demeure un terme propre.

Cette réduction n'est pas cosmétique. Chaque terme spécifique constitue un point
de rupture possible entre l'émetteur et le vérificateur, qui doivent en partager
la définition. Le chapitre 5 montrera qu'une erreur sur la portée de ce
vocabulaire a produit une faille de sécurité.

---

## 4.5 Le consentement, rendu contraignant

Un guichet unique crée mécaniquement un point où la vie administrative d'un
citoyen devient lisible d'un seul regard. Le consentement est le contrepoids ;
encore faut-il qu'il **bloque effectivement** un traitement.

Trois niveaux de granularité ont été réalisés : par **service**, le citoyen
activant ou désactivant chaque ministère ; par **champ**, à l'intérieur d'un
service ; et par **claim**, lors d'une authentification e-Signet, où l'écran de
consentement de MOSIP applique la même philosophie.

Un intergiciel vérifie le consentement **avant** tout traitement. Un défaut
rencontré ici mérite d'être rapporté, car il illustre une subtilité réelle : ce
contrôle s'exécutait **avant** l'intergiciel de téléversement, seul à remplir le
corps de la requête. Il lisait donc un corps vide et laissait tout passer.
L'inversion de l'ordre a suffi à le corriger.

> **Un contrôle de sécurité mal placé dans une chaîne de traitement est un
> contrôle absent.** Il s'affichait correctement dans l'interface et ne bloquait
> rien.

Le consentement n'est pourtant pas absolu. L'intégration d'e-Signet a montré
qu'un citoyen refusant tout partage produisait un compte sans nom ni contact,
inexploitable. Le nom est désormais déclaré **claim essentiel** : le service
d'authentification en verrouille le partage. Un citoyen peut refuser sa
photographie ou sa date de naissance ; un service délivrant un acte d'état civil
ne peut pas travailler sans nom. Le rôle du claim essentiel est de rendre cette
frontière explicite **avant** que le citoyen décide.

---

## 4.6 Les services administratifs

### 4.6.1 Le cycle de vie d'une demande

Cinq services relevant de cinq ministères ont été réalisés. Une demande suit un
cycle en huit étapes, du choix du service par le citoyen jusqu'à la notification
et au document officiel, en passant par le contrôle du consentement — effectué
**deux fois**, au dépôt et à l'instruction.

Chaque changement d'état est inscrit avec son auteur : le dossier porte sa propre
histoire, et un agent ne peut pas modifier un statut sans laisser de trace.

### 4.6.2 Le document et son code QR

Une demande validée produit un document portant un code QR, qui permet à un tiers
de vérifier son authenticité sans contacter l'administration émettrice.

La première version encodait **l'identifiant national en clair** : quiconque
scannait le document lisait l'identifiant du porteur. La correction repose sur une
adresse signée cryptographiquement — le code ne contient plus que le numéro de
suivi et une signature, que le serveur recalcule.

Ce défaut est instructif car il ne venait pas d'une négligence de programmation
mais d'une **confusion entre vérifiable et lisible**. Un document doit pouvoir
être authentifié sans que son contenu soit exposé.

---

## 4.7 Le portefeuille du citoyen

### 4.7.1 De l'affichage à l'emport

Jusqu'à un stade avancé du projet, le credential était **affiché** dans l'espace
du citoyen mais ne pouvait pas en sortir. La revendication d'identité souveraine
était alors fragile : le citoyen ne détenait rien.

Un export a donc été réalisé — fichier ou code QR — permettant de présenter
l'attestation à un tiers qui en vérifie l'authenticité sans consulter le guichet.
Le code QR utilise l'encodage de l'écosystème MOSIP, un credential brut dépassant
la capacité d'un code lisible.

L'export est journalisé : c'est un accès aux données du citoyen, il figure donc
dans son propre historique.

### 4.7.2 La plateforme comme émetteur OpenID4VCI

L'export rend la preuve portable, mais le citoyen n'a toujours pas de
portefeuille. **Inji Web**, le portefeuille de l'écosystème MOSIP, n'accepte pas
qu'on lui remette un fichier : il ne connaît qu'un moyen d'obtenir un credential,
le télécharger auprès d'un émetteur selon le protocole **OpenID4VCI**.

La plateforme est donc devenue un émetteur au sens de ce protocole. Deux
éléments ont été ajoutés : la **publication de métadonnées** décrivant les
credentials offerts, et un **point de délivrance** qui vérifie un jeton d'accès
et une preuve de possession de clé avant d'émettre.

Veramo demeure l'émetteur cryptographique : seule l'enveloppe protocolaire est
nouvelle, et le credential délivré est exactement celui que le citoyen peut
exporter.

Un mécanisme mérite d'être souligné. Le portefeuille signe un jeton avec **sa
propre clé** et en transmet la partie publique ; la plateforme en dérive
l'identifiant du sujet du credential. C'est cette liaison qui attache
l'attestation à **ce** portefeuille — sans elle, un credential intercepté
pourrait être présenté par n'importe qui.

Le chapitre 5 rend compte des six incompatibilités qu'il a fallu franchir pour y
parvenir.

---

## 4.8 L'assistance : recherche augmentée et protocole d'outils

### 4.8.1 L'assistant documentaire

Un assistant a été réalisé selon le principe de la **génération augmentée par la
recherche** : la question de l'utilisateur sert d'abord à retrouver les passages
pertinents d'une base documentaire, que le modèle de langage se contente ensuite
de reformuler.

L'intérêt pour une administration est décisif : le modèle ne répond **que** sur
la base des documents fournis. Il n'invente ni délai ni pièce justificative —
condition nécessaire pour qu'un service public puisse l'employer.

Trois raffinements sont issus de l'usage. L'assistant **tient compte du rôle** :
un citoyen et un agent ne posent pas les mêmes questions. Il dispose d'une
**mémoire conversationnelle**, sans laquelle il resaluait l'utilisateur à chaque
message. Enfin, il décrit le parcours **sur la plateforme**, alors qu'il
expliquait initialement la démarche physique en préfecture.

Un mécanisme de repli produit une réponse même lorsque le service externe est
indisponible : un service public ne peut dépendre entièrement d'un prestataire.

### 4.8.2 Le serveur d'outils

Là où l'assistant lit des documents, un second composant expose **six outils en
lecture seule** sur les données vivantes — recherche d'un citoyen, vérification
d'une identité, statistiques, catalogue, détail d'un service, suivi d'une demande
— selon un protocole normalisé d'appel d'outils par un assistant.

**La lecture seule est délibérée.** Rien n'empêchait techniquement d'exposer la
validation de dossiers ; mais confier à un système automatique le pouvoir de
modifier l'état civil d'un citoyen serait irresponsable. La décision
administrative reste humaine ; l'outil aide à la préparer.

---

## 4.9 L'interface

La première version reposait sur du HTML et du JavaScript natif. Elle
fonctionnait mais atteignait ses limites : balisage dupliqué, état applicatif
dispersé, aucune réutilisation.

La migration vers **React** a apporté un gain précis : la disparition des états
incohérents, l'interface découlant des données au lieu d'être synchronisée à la
main.

Trois espaces ont été réalisés — accueil public, espace citoyen, espace agent —
articulés autour de contextes applicatifs pour la session, les données et les
messages.

Une refonte visuelle a remplacé **tous les emojis par des icônes vectorielles**
dessinées dans un composant unique. Un emoji se rend différemment selon le
système d'exploitation et jure dans une interface gouvernementale. La palette
institutionnelle a été conservée ; seuls les ombrages, dégradés et transitions
ont été modernisés.

---

## 4.10 Déploiement et exploitation

### 4.10.1 Conteneurisation

Six conteneurs composent la plateforme, chacun avec son fichier de construction,
ses variables d'environnement et son contrôle de santé.

Trois conflits de ports ont dû être arbitrés, la machine hébergeant en parallèle
un service de base de données natif et deux piles MOSIP. Un point technique
mérite d'être noté : une liste de ports déclarée dans un fichier de surcharge est
**fusionnée** et non remplacée ; il faut une directive explicite pour substituer
une redirection.

### 4.10.2 Orchestration

Les manifestes Kubernetes ont été écrits : espace de noms, configurations,
secrets, six déploiements avec sondes de vivacité et de disponibilité, exposition
interne et point d'entrée externe. L'intérêt pour un déploiement national est la
mise à l'échelle du service le plus sollicité sans toucher aux autres, le
redémarrage automatique d'une instance défaillante et la mise à jour progressive.

### 4.10.3 Une leçon d'exploitation

La démonstration repose sur **trois piles lancées séparément**. J'en ai fait les
frais : un serveur d'interface arrêté faisait échouer l'authentification
apparemment **au moment de la saisie du code**, alors que la panne était en aval,
sur la redirection.

Un script de démarrage unique a donc été écrit, qui lance les trois dans le bon
ordre, ne relance que ce qui manque et vérifie que chaque service répond.

Sa réalisation a fait apparaître une contrainte propre aux images MOSIP : leurs
scripts d'entrée ne sont pas rejouables, et une simple relance échoue sur les
fichiers du lancement précédent. Il faut recréer les conteneurs — mais cette
recréation efface le magasin de clés, dont la base conserve les références, si
bien que le service réclame ensuite une clé absente. Les deux opérations sont
donc indissociables : recréer **et** purger les références, pour que les clés
soient régénérées ensemble.

---

## 4.11 Le registre national

### 4.11.1 Pourquoi l'écrire

Jusqu'ici, les identités vivaient dans le simulateur fourni par MOSIP. La chaîne
d'authentification était réelle, son objet ne l'était pas.

Déployer MOSIP au complet n'était pas envisageable : la documentation situe un
déploiement pilote autour de 600 Go de mémoire et 2 To de stockage, contre 18 Go
et 30 Go disponibles. L'écart est matériel, non une affaire d'effort.

Restait une troisième voie, que la modularité de MOSIP rend possible : **écrire
le registre**. e-Signet ne parle pas à un registre mais à un greffon, lequel se
contente d'appeler une interface HTTP. Une seule variable d'environnement suffit
à le rediriger.

### 4.11.2 L'enrôlement biométrique

Le registre est un service distinct, écrit en Python avec sa propre base — un
registre national relève, dans un déploiement réel, d'une autre autorité que le
guichet.

**Tableau 4.5 — Les six étapes de l'enrôlement**

| # | Étape | Refus possible |
|---|---|---|
| 1 | Ouverture du dossier | champs manquants |
| 2 | Capture du visage | aucun visage, ou plusieurs |
| 3 | Contrôle d'usurpation | échantillon jugé non vivant |
| 4 | Évaluation de la qualité | score ou plancher non atteint |
| 5 | Extraction du gabarit | — |
| 6 | Déduplication 1:N | **doublon détecté** |

Aucun identifiant n'est attribué avant l'étape 6 : l'identifiant ne se mérite
qu'après la déduplication, ce qui distingue une demande d'une identité.

Trois décisions méritent d'être défendues.

**Le gabarit porte le nom de son modèle.** Un vecteur produit par un modèle n'est
pas comparable à un vecteur produit par un autre ; sans cette mention, un
changement de modèle corromprait silencieusement toutes les comparaisons. Une
comparaison entre modèles distincts lève une erreur explicite plutôt que de
renvoyer un score dénué de sens — c'est la même famille de défaut que la
couverture de signature incomplète du § 5.5.1.

**L'image est effacée dans la même opération que l'extraction**, et la date
d'effacement conservée. Un gabarit ne permet pas de reconstituer un visage
exploitable ; une photographie, si.

**La déduplication a trois issues et non deux.** Au-delà du doublon et du
nouveau, une zone intermédiaire conduit à un litige que tranche un agent, dont la
décision est inscrite avec son nom. C'est ce que MOSIP nomme adjudication
manuelle et laisse explicitement à l'implémenteur.

### 4.11.3 La substitution au simulateur

Le registre expose les sept points d'entrée qu'attend le greffon d'e-Signet,
contrat établi par lecture du greffon et du code source publié par MOSIP.

Le point délicat était le **pseudonyme sectoriel**, qu'il fallait reproduire à
l'identique sous peine de rompre les correspondances déjà enregistrées. La
formule, extraite du code source, est un hachage pur de l'identifiant et du
partenaire, sans clé ni sel — ce qui explique la stabilité observée au § 5.3.1.

La vérification est directe : pour l'identifiant éprouvé, la formule reproduite
et e-Signet donnent le même pseudonyme, caractère pour caractère.

Le parcours OpenID Connect complet a ensuite été exécuté contre ce registre,
huit étapes sans navigateur, avec une image d'e-Signet non modifiée. L'identité
renvoyée provient de la base du registre, et l'identifiant national n'y figure
pas.

![Figure 4.1 — Le registre national, substitué au simulateur de MOSIP](figures/figure-4-1-registre.png)

### 4.11.4 Ce que la substitution démontre

Le mémoire montrait déjà une substitution à un composant MOSIP — celle de
l'émetteur, à la place d'Inji Certify. Celle-ci est la seconde, et sur un
composant plus central encore.

Deux substitutions ne sont plus un cas isolé : elles établissent que
l'architecture modulaire de MOSIP autorise réellement le remplacement de ses
composants un à un, et qu'un État peut n'en adopter que ce dont il a besoin.

---

## 4.12 Volumétrie et bilan

**Tableau 4.6 — Volume de code produit**

| Composant | Lignes |
|---|---|
| Interface | 4 722 |
| Service d'authentification | 2 208 |
| Service des demandes | 1 583 |
| Serveur d'outils | 159 |
| Service de notification | 91 |
| Passerelle | 65 |
| Bancs de test | 305 |
| Registre national (Python) | 1 547 |
| **Total** | **≈ 10 650** |

Ce volume, hors bibliothèques, correspond à une plateforme réunissant un
registre national à enrôlement biométrique, cinq services administratifs, quatre parcours d'authentification, une identité
souveraine cryptographique, un consentement à trois niveaux de granularité, un
assistant documentaire et l'intégration de trois composants MOSIP officiels.

Le chapitre suivant rend compte de la validation de cet ensemble — et de ce que
cette validation a révélé.
