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
(§ 4.7), la vérification et la révocation (§ 4.8), l'assistance (§ 4.9),
l'interface (§ 4.10), le déploiement (§ 4.11), le registre national (§ 4.12)
et la plateforme de la mairie (§ 4.13).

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
| `api-gateway` | 3000 | 104 | routage, CORS, limitation de débit |
| `auth-service` | 3001 | 4 529 | identité, MOSIP, credentials, consentements, révocation |
| `demandes-service` | 3002 | 2 105 | dossiers, documents, actes, assistant |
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

La base compte **dix tables**, construites par **onze migrations successives** —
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
| Code à usage unique | citoyen | UIN puis OTP, vérifiés par le registre national |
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

Une demande validée produit un document portant un code QR. Ce code a connu
**trois états successifs**, et leur enchaînement éclaire mieux le modèle qu'un
exposé de son état final.

La première version encodait **l'identifiant national en clair** : quiconque
scannait le document lisait l'identifiant du porteur. La correction a substitué
une adresse signée — le code ne contenait plus que le numéro de suivi et une
signature HMAC, que le serveur recalcule.

Ce défaut était instructif car il ne venait pas d'une négligence de
programmation mais d'une **confusion entre vérifiable et lisible**. Un document
doit pouvoir être authentifié sans que son contenu soit exposé.

Mais la correction laissait subsister une dépendance que le modèle prétend
justement supprimer : pour vérifier, il fallait **joindre le serveur du
guichet**. Un code qui renvoie à son émetteur reproduit exactement le régime du
fichier central — l'administration reste dans la boucle et apprend, à chaque
contrôle, qu'on vérifie ce document-là.

La troisième version lève cette dépendance : le code porte **l'attestation
elle-même**, signée, et non un lien vers elle. Compressée au format PixelPass de
l'écosystème MOSIP, l'attestation d'un acte de naissance tient en 1 482
caractères — un code dense, mais lisible sur papier. Le vérificateur n'a plus
besoin de personne : il résout la clé publique de l'État et contrôle une
signature.

### 4.6.3 Cinq documents, cinq positions

Les cinq services ne délivrent pas un accusé de traitement mais un **document
cryptographique** : ce que reçoit le citoyen porte l'attestation signée qui le
prouve. Le fichier PDF conserve la mise en page qu'un officier d'état civil
reconnaît — un acte qu'on ne reconnaît pas est un acte qu'on refuse — et
l'attestation y est jointe en pièce attachée, à côté du code imprimé.

**Tableau 4.5 — Les documents délivrés et leur validité**

| Document | Validité | Filiation requise |
|---|---|---|
| Acte de naissance | sans expiration | oui |
| Carte nationale d'identité | 10 ans | non |
| Passeport | 5 ans | non |
| Attestation de résidence | 1 an | non |
| Permis de conduire | 10 ans | non |

Les durées ne sont pas décoratives. Un acte de naissance ne périme pas : le fait
qu'il constate est définitif. Une attestation de résidence périme en un an, parce
qu'une adresse change — une attestation de résidence sans expiration ment par
construction.

Chaque document reçoit en outre sa **propre position** dans la liste d'état
(§ 3.6.2). C'est ce qui permet de retirer un permis de conduire sans emporter
l'acte de naissance du même citoyen, et c'est la traduction concrète d'une
décision de modèle prise au chapitre précédent.

L'acte de naissance fait l'objet d'un traitement particulier : il exige une
**filiation** — père et mère — demandée au registre, qui en est l'autorité. Si le
registre est injoignable ou la filiation absente, la délivrance est **refusée**
plutôt que dégradée. Émettre alors un extrait sans filiation reviendrait à
produire un document portant un titre qu'il ne mérite pas.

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

Le chapitre 5 rend compte des douze incompatibilités qu'il a fallu franchir pour y
parvenir.

---

## 4.8 La vérification et la révocation

Les sections précédentes ont fait sortir l'attestation de la plateforme. Restent
les deux gestes qui lui donnent sa valeur : la **contrôler** quand un tiers la
reçoit, et la **retirer** quand elle ne doit plus valoir.

### 4.8.1 La plateforme comme vérificateur

Un tiers — banque, employeur, autre administration — ouvre une session de
vérification et affiche un code. Le portefeuille du citoyen le lit, lui présente
la demande, attend son accord, puis transmet une présentation signée selon le
protocole **OpenID4VP**.

Le point important est ce qui se passe entre les deux, et il ne se passe pas dans
la plateforme : c'est le **portefeuille** qui recueille le consentement. C'est
précisément ce qui distingue ce parcours d'une consultation de fichier — personne
ne peut interroger l'identité d'un citoyen sans qu'il le voie et l'accepte.

Deux réserves méritent d'être énoncées ici plutôt que dissimulées.

La première porte sur **ce qui part**. Nommer les champs demandés permet au
portefeuille de les afficher, non de les restreindre : le format employé
transmet l'attestation entière, quels que soient les champs réclamés.
Restreindre réellement ce qui voyage suppose un format à divulgation
sélective — SD-JWT — que les attestations n'emploient pas encore.

La seconde porte sur **qui demande**, et elle est apparue à l'essai, avec le
portefeuille mobile Empe. La demande transmise nomme le demandeur — « ministère
de justice », par exemple — mais ce nom n'est prouvé par rien : c'est ce qu'a
saisi la personne qui a ouvert la session. La demande, elle, est signée par la
clé de l'État, la même pour tous les vérificateurs, puisque la plateforme
vérifie pour le compte de chacun. Empe n'affiche pas ce nom, et il a raison :
un nom déclaré qu'un portefeuille présenterait comme une identité serait un
instrument d'hameçonnage.

Ce que voit réellement le citoyen se résume donc ainsi : **quel document** lui
est demandé, et la possibilité d'accepter ou de refuser. Il ne voit ni **qui**
le demande, ni **quels champs** partiront. Le consentement reste réel — rien ne
part sans son accord — mais il porte sur le document, non sur le destinataire.
Rendre ce dernier visible suppose que chaque vérificateur dispose de sa propre
identité, établie et signant ses propres demandes ; la conclusion générale en
fait une perspective.

À la réception, cinq conditions sont contrôlées, et chacune écarte une attaque
distincte :

1. la **signature** de l'attestation — contre un document fabriqué ;
2. l'**émetteur**, présent dans une liste de confiance — contre un document
   authentiquement signé, mais par n'importe qui ;
3. la **non-révocation**, lue dans la liste d'état — contre un document retiré
   mais toujours présentable ;
4. le **nonce**, propre à cette demande — contre le rejeu d'une présentation
   captée ailleurs ;
5. l'**appartenance** : le signataire de la présentation doit être le sujet de
   l'attestation — contre l'usage d'une attestation volée à autrui.

La deuxième condition est celle qu'on oublie le plus volontiers. Vérifier une
signature prouve qu'une clé a signé, non **à qui** cette clé appartient : sans
liste de confiance, une attestation signée par un émetteur quelconque passerait
le contrôle.

### 4.8.2 La liste d'état publiée

La révocation repose sur la **Bitstring Status List** décrite au § 2.4.4 : un
tableau de 131 072 bits, compressé, signé par l'État et servi publiquement.
Chaque attestation porte sa position ; un bit à 1 signifie « révoquée ».

Deux détails de réalisation méritent d'être relevés, parce qu'ils ne s'imposent
qu'à l'écriture du code.

La position doit être **réservée avant la signature**, puisqu'elle entre dans le
contenu signé. Un défaut a été trouvé et corrigé sur ce point : l'attestation
d'identité était émise sans bloc de statut, et se trouvait donc être la seule du
système irrévocable *en pratique* — sa révocation s'inscrivait en base sans
qu'aucun vérificateur tiers ait moyen de s'en apercevoir.

L'**adresse** de la liste se fige elle aussi dans l'attestation. Elle doit donc
être celle qu'un vérificateur sur Internet peut joindre, et non celle de
l'appelant : une attestation valable dix ans porte une adresse qui doit le rester
autant.

### 4.8.3 Le geste administratif

Un écran réservé à l'administrateur présente les attestations d'un citoyen en
deux ensembles — actives et révoquées — et impose trois contraintes, chacune
répondant à une manière précise de mal faire.

**Lister avant d'agir**, car révoquer sans regarder revient à retirer des
documents qu'on n'a pas examinés. **Viser une attestation**, le geste portant par
défaut sur une seule : la révocation en bloc subsiste, une identité usurpée
devant pouvoir être neutralisée d'un coup, mais elle est un choix séparé et
nommé. **Inscrire un motif**, sans quoi la requête est refusée — une révocation
sans raison consignée ne se distingue pas d'une fausse manœuvre, et nul ne saura
six mois plus tard laquelle des deux c'était.

Le ciblage n'est pas un raffinement. Son absence a produit un incident réel :
corriger une date de naissance erronée sur un acte a emporté du même mouvement
l'attestation d'identité du citoyen, qui n'avait rien de fautif — et celle-ci ne
pouvait alors plus être remplacée, l'émission refusant d'en créer une nouvelle au
motif qu'il en existait déjà une, sans regarder si elle était révoquée.

Les attestations révoquées **restent affichées**, avec leur motif et leur auteur.
Les faire disparaître laisserait croire qu'elles ont été détruites, alors
qu'elles sont toujours chez leur détenteur : l'interface mentirait sur ce que le
système fait.

---

## 4.9 L'assistance : recherche augmentée et protocole d'outils

### 4.9.1 L'assistant documentaire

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

### 4.9.2 Le serveur d'outils

Là où l'assistant lit des documents, un second composant expose **six outils en
lecture seule** sur les données vivantes — recherche d'un citoyen, vérification
d'une identité, statistiques, catalogue, détail d'un service, suivi d'une demande
— selon un protocole normalisé d'appel d'outils par un assistant.

**La lecture seule est délibérée.** Rien n'empêchait techniquement d'exposer la
validation de dossiers ; mais confier à un système automatique le pouvoir de
modifier l'état civil d'un citoyen serait irresponsable. La décision
administrative reste humaine ; l'outil aide à la préparer.

---

## 4.10 L'interface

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

## 4.11 Déploiement et exploitation

### 4.11.1 Conteneurisation

Six conteneurs composent la plateforme, chacun avec son fichier de construction,
ses variables d'environnement et son contrôle de santé.

Trois conflits de ports ont dû être arbitrés, la machine hébergeant en parallèle
un service de base de données natif et deux piles MOSIP. Un point technique
mérite d'être noté : une liste de ports déclarée dans un fichier de surcharge est
**fusionnée** et non remplacée ; il faut une directive explicite pour substituer
une redirection.

### 4.11.2 Orchestration

Les manifestes Kubernetes ont été écrits : espace de noms, configurations,
secrets, six déploiements avec sondes de vivacité et de disponibilité, exposition
interne et point d'entrée externe. L'intérêt pour un déploiement national est la
mise à l'échelle du service le plus sollicité sans toucher aux autres, le
redémarrage automatique d'une instance défaillante et la mise à jour progressive.

### 4.11.3 Une leçon d'exploitation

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

## 4.12 Le registre national

### 4.12.1 Pourquoi l'écrire

Jusqu'ici, les identités vivaient dans le simulateur fourni par MOSIP. La chaîne
d'authentification était réelle, son objet ne l'était pas.

Déployer MOSIP au complet n'était pas envisageable : la documentation situe un
déploiement pilote autour de 600 Go de mémoire et 2 To de stockage, contre 18 Go
et 30 Go disponibles. L'écart est matériel, non une affaire d'effort.

Restait une troisième voie, que la modularité de MOSIP rend possible : **écrire
le registre**. e-Signet ne parle pas à un registre mais à un greffon, lequel se
contente d'appeler une interface HTTP. Une seule variable d'environnement suffit
à le rediriger.

### 4.12.2 L'enrôlement biométrique

Le registre est un service distinct, écrit en Python avec sa propre base — un
registre national relève, dans un déploiement réel, d'une autre autorité que le
guichet.

**Tableau 4.6 — Les six étapes de l'enrôlement**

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

### 4.12.3 La substitution au simulateur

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

### 4.12.4 Ce que la substitution démontre

Le mémoire montrait déjà une substitution à un composant MOSIP — celle de
l'émetteur, à la place d'Inji Certify. Celle-ci est la seconde, et sur un
composant plus central encore.

Deux substitutions ne sont plus un cas isolé : elles établissent que
l'architecture modulaire de MOSIP autorise réellement le remplacement de ses
composants un à un, et qu'un État peut n'en adopter que ce dont il a besoin.

---

## 4.13 La plateforme de la mairie

### 4.13.1 Sept lots, et un test à chaque lot

La plateforme conçue au § 3.8 a été construite en sept lots, chacun livré avec
ses tests avant que le suivant ne commence (tableau 4.7). L'ordre n'est pas
indifférent : les échanges entre les deux autorités (lot 2) existaient avant
qu'il y ait quoi que ce soit à échanger, et la signature (lot 4) avant que le
guichet sache la recevoir (lot 5). Chaque couche a ainsi été éprouvée seule avant
d'être assemblée.

**Tableau 4.7 — Les lots de réalisation de la plateforme de la mairie**

| Lot | Contenu | Éprouvé par |
|---|---|---|
| 1 | Service, base, comptes et sessions de la mairie | refus en base : séparation des tâches, journal inaltérable |
| 2 | Dépôt idempotent, messages signés, file d'événements | 9 attaques de signature, 5 dépôts simultanés, guichet coupé |
| 3 | Instruction : lecture du registre, contrôle de l'art. 209 | 12 cas simulés, 38 contrôles réels |
| 4 | Signature : clé déplacée, vocabulaire v3, liste de la mairie | 45 contrôles, Inji Verify |
| 5 | Guichet : transmission, réception et vérification de l'acte | 33 contrôles, dont 4 faux actes |
| 6 | Espace de la mairie dans l'interface | parcours complet dans le navigateur |
| 7 | Tests d'acceptation, registre en consultation seule, documents | 11 tests d'acceptation |

![Figure 4.2 — Le modèle de données de la mairie : aucune classe ne décrit une personne](figures/figure-4-2-classes-mairie.png)

### 4.13.2 Déplacer une clé

Le lot 4 portait l'opération la plus délicate : retirer au guichet la clé de la
mairie sans rendre invérifiable ce qui avait déjà été signé avec elle.

**La même clé, donc le même DID.** La clé déplacée est celle que publiait déjà le
document `did:web:…:mairie-conakry`. Rien n'a été republié, et les actes antérieurs
restent vérifiables. Au démarrage, la mairie recalcule sa clé publique et la
compare au document DID publié : une clé qui ne lui correspondrait pas produirait
des actes parfaitement signés, que personne ne pourrait vérifier.

**Retirer la clé ne suffisait pas.** L'ancien code, faute de clé déclarée, en
dérivait une de secours d'une graine commune — de sorte que le guichet aurait
continué à signer « au nom de » la mairie, sous une clé que nul ne pouvait
vérifier. Ce repli a été supprimé pour la mairie, et les quatre chemins par
lesquels le guichet signait sont désormais fermés. La variable elle-même est
vidée pour les quatre services du guichet qui reçoivent le fichier de
configuration en entier : elle y était présente sans que personne l'ait voulu.

**Les actes déjà délivrés ont été repris.** Quatre actes avaient été signés par
le guichet sous le DID de la mairie. Ils désignent la liste de révocation de la
mairie, que la mairie seule signe désormais. Ignorés, leurs révocations se
seraient effacées le jour du changement — la même famille de défaut que celle
corrigée au § 5.5 pour la liste de l'État. La mairie en a repris la position et
l'état, et rien de leur contenu ; la passerelle relaie vers elle l'ancienne
adresse de la liste comme la nouvelle.

**Le vocabulaire v3 est dérivé du v2.** La mairie ne le rédige pas : elle lit la
copie exacte du vocabulaire v2 publié, et y ajoute un terme. Les termes communs
ne peuvent donc pas diverger — un terme redéfini autrement changerait le sens de
tous les actes qui l'emploient. Le fichier publié est produit à partir de l'objet
qui sert à signer.

### 4.13.3 Transmettre, puis vérifier ce qu'on reçoit

Côté guichet, la demande elle-même tient lieu de file : une demande d'acte « en
attente » est une demande à transmettre. Un transmetteur la reprend à intervalle
régulier tant que la mairie ne l'a pas reçue ; le dépôt étant idempotent, le
relancer ne crée jamais un second dossier. Rien n'est transmis sans le
consentement actif du citoyen au partage avec la mairie.

À la réception, l'acte est vérifié par le service d'authentification, qui détient
le vérificateur et les vocabulaires, **avant** toute écriture. Refusé, il ne
modifie rien et laisse une trace au journal de la demande.

Un compromis a dû être assumé pour le portefeuille. Les documents de l'État y sont
remis re-signés et liés à la clé du téléphone du citoyen. Un acte de la mairie ne
peut pas l'être : re-signé par l'État, à une position de la liste de l'État, il
échapperait à la révocation par la mairie. Il est donc remis tel qu'elle l'a
signé. On perd le lien au téléphone ; on garde ce qui importe davantage —
l'autorité qui a signé est celle qui révoque.

### 4.13.4 Ce que la réalisation a appris

**Les pièces vivaient dans un conteneur.** En rendant les pièces lisibles par la
mairie, j'ai constaté qu'elles étaient stockées dans le conteneur du service des
demandes, sans volume : chaque reconstruction les effaçait. Vingt-sept demandes
anciennes désignent des fichiers disparus. Les pièces ont désormais leur volume ;
la mairie ne les rend à l'agent que si leur empreinte est celle transmise au
dépôt.

**Une file sans fin masque les problèmes.** Un événement que le guichet refuse
pour ce qu'il est — un acte jugé invalide — ne passera pas davantage au centième
essai. Il est désormais abandonné, avec sa dernière erreur, et bloque la suite de
son dossier jusqu'à ce que l'administrateur de la mairie le relance.

**Le registre ne distinguait pas les postes.** Tout poste authentifié pouvait tout
faire, y compris lister les individus ou poser une filiation. Tolérable entre
postes d'enrôlement, ce ne l'était plus pour une autre autorité. Les postes ont
désormais des droits : celui de la mairie ne peut que lire une identité dont il
connaît l'UIN.

### 4.13.5 L'espace de la mairie

L'interface de la mairie partage le code de celle du guichet, et rien d'autre :
sa session, son API et ses couleurs sont les siennes, pour qu'un officier qui
signe sache qu'il signe au nom de la commune. L'état civil y est lu au registre à
l'ouverture de chaque dossier. Les boutons proposés dépendent de l'état du
dossier, du rôle, et de qui l'a instruit : l'officier qui a instruit un dossier ne
voit pas de bouton « Signer », il voit pourquoi. Avant de signer, il voit ce qu'il
engage : les mentions, l'agent qui a établi l'acte, et son propre nom.

---

## 4.14 Volumétrie et bilan

**Tableau 4.8 — Volume de code produit**

| Composant | Lignes |
|---|---|
| Interface — React | 8 326 |
| Interface — feuilles de style | 6 050 |
| Service d'authentification | 4 529 |
| Registre national — service (Python) | 2 473 |
| Poste d'enrôlement servi par le registre | 2 417 |
| Service des demandes | 2 105 |
| Schéma — migrations SQL | 983 |
| Serveur d'outils | 159 |
| Bancs de test | 120 |
| Passerelle | 104 |
| Service de notification | 91 |
| Plateforme de la mairie — service et migrations | 2 188 |
| Plateforme de la mairie — interface | 1 243 |
| Partenariat, côté guichet | 625 |
| Tests d'acceptation et scripts de la mairie | 380 |
| **Total** | **≈ 31 800** |

Ce volume, hors bibliothèques, correspond à une plateforme réunissant un registre
national à enrôlement biométrique, cinq services administratifs délivrant des
documents cryptographiques, quatre parcours d'authentification, une identité
souveraine avec émission, vérification et révocation, un consentement à trois
niveaux de granularité, un assistant documentaire et l'intégration de trois
composants MOSIP officiels —
et, depuis, une seconde autorité : la mairie, qui instruit et signe l'état civil.

Le chiffre a plus que doublé depuis la première rédaction de ce chapitre, et
l'essentiel de cet écart ne vient pas de fonctions nouvelles : il vient du
**registre national**, qui n'existait pas, et de ce qu'a coûté l'interopérabilité
réelle — chacune des douze incompatibilités du chapitre suivant s'est payée en
code.

Le chapitre suivant rend compte de la validation de cet ensemble — et de ce que
cette validation a révélé.
