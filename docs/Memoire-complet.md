# Guichet unique administratif et identité numérique souveraine

## Conception, réalisation et confrontation à l'écosystème MOSIP

**Mémoire de fin d'études**

Présenté et soutenu publiquement par

**Bahsaikou Abdoul Goudoussy**

en vue de l'obtention du diplôme de *[intitulé exact du diplôme]*

*[Établissement — université ou école]*

*[Faculté / département]*

*[Filière — génie logiciel, systèmes d'information, …]*

**Sous la direction de** *[Nom et titre de l'encadreur]*

**Membres du jury**

| Rôle | Nom et titre |
|---|---|
| Président | *[à compléter]* |
| Encadreur | *[à compléter]* |
| Examinateur | *[à compléter]* |

**Année académique** *[à compléter]*

<!--PAGEBREAK-->

# REMERCIEMENTS

*[Section à rédiger par l'auteur. Il est d'usage de remercier, dans cet ordre :
l'encadreur, les enseignants de la filière, l'établissement, la famille et les
proches. Une page suffit ; deux paragraphes sincères valent mieux qu'une page de
formules.]*

<!--PAGEBREAK-->

# RÉSUMÉ

Obtenir un acte de naissance, une carte d'identité ou un passeport impose
aujourd'hui au citoyen guinéen des déplacements répétés dans des administrations
qui ne communiquent pas entre elles, et la production de justificatifs que l'État
détient déjà. Deux causes structurelles expliquent cette situation : la
**fragmentation** des fichiers, chaque ministère détenant un morceau de
l'identité sans référentiel partagé, et l'**absence de preuve numérique
vérifiable**, l'identité ne se prouvant que par des documents papier invérifiables
à distance.

Ce mémoire présente la conception et la réalisation d'une plateforme de guichet
unique administratif fondée sur une identité numérique **hybride** : centralisée
dans son ancrage, l'État demeurant seul habilité à attester qui est citoyen, mais
décentralisée dans son usage, le citoyen détenant des preuves cryptographiques
qu'il présente à qui il veut sans repasser par l'administration.

La démarche a procédé en trois temps : construire à partir d'un service
d'identité simulé, puis **confronter** la plateforme aux logiciels réels de
l'écosystème MOSIP, enfin **valider** par des tests d'interfaces de programmation
éprouvant les échecs autant que les succès.

La plateforme réunit cinq services administratifs, quatre parcours
d'authentification, un consentement à trois niveaux de granularité et une
traçabilité consultable par le citoyen. Trois composants MOSIP officiels y sont
intégrés : e-Signet authentifie, Inji Verify vérifie, Inji Web détient.

Cette confrontation a révélé neuf incompatibilités entre systèmes pourtant
conformes aux mêmes normes, ainsi qu'une faille de sécurité invisible à deux
vérificateurs indépendants. Elle conduit à l'enseignement principal de ce
travail : **la conformité à un standard ne garantit pas l'interopérabilité**.

**Mots-clés :** identité numérique souveraine · MOSIP · guichet unique
administratif · Verifiable Credentials · OpenID Connect · interopérabilité ·
consentement

---

# ABSTRACT

Obtaining a birth certificate, an identity card or a passport currently requires
Guinean citizens to travel repeatedly between administrations that do not
communicate with one another, and to supply documents the State already holds.
Two structural causes underlie this: the **fragmentation** of records, each
ministry holding a fragment of a citizen's identity with no shared reference, and
the **absence of verifiable digital proof**, identity being established only
through paper documents that cannot be checked remotely.

This dissertation presents the design and implementation of a one-stop government
service platform built on a **hybrid** digital identity: centralised in its
anchoring, since only the State may attest who is a citizen, yet decentralised in
its use, as citizens hold cryptographic proofs they may present to any party
without returning to the administration.

The work proceeded in three stages: building against a simulated identity
service, then **confronting** the platform with the actual software of the MOSIP
ecosystem, and finally **validating** it through programming-interface tests that
exercise failures as much as successes.

The platform brings together five administrative services, four authentication
paths, consent at three levels of granularity, and an access log available to the
citizen. Three official MOSIP components are integrated: e-Signet authenticates,
Inji Verify verifies, Inji Web holds.

This confrontation revealed nine incompatibilities between systems that all
comply with the same standards, together with a security flaw invisible to two
independent verifiers. It leads to the central finding of this work: **compliance
with a standard does not guarantee interoperability**.

**Keywords:** self-sovereign digital identity · MOSIP · one-stop government
portal · verifiable credentials · OpenID Connect · interoperability · consent

---

<!--PAGEBREAK-->

# TABLE DES MATIÈRES

<!--TOC-->

*Sous Word : sélectionner tout le document (Ctrl+A ou Cmd+A) puis appuyer sur F9 pour calculer la pagination.*

<!--PAGEBREAK-->

# LISTE DES FIGURES

- Figure 3.1 — Diagramme de cas d'utilisation
- Figure 3.2 — Diagramme de séquence de l'authentification nationale
- Figure 3.3 — Architecture logicielle en couches
- Figure 3.4 — Modèle conceptuel de données
- Figure 4.1 — Le registre national, substitué au simulateur de MOSIP
- Figure 5.1 — Comparaison avec l'architecture de référence MOSIP
- Figure 5.2 — Les trois rôles du modèle W3C, tels que réalisés

<!--PAGEBREAK-->

# LISTE DES TABLEAUX

- Tableau 1.1 — Modèles d'identité numérique
- Tableau 1.2 — Objectifs spécifiques
- Tableau 2.1 — Les composants d'Inji
- Tableau 2.2 — Versions déployées au cours de ce travail
- Tableau 2.3 — Méthodes de DID utilisées
- Tableau 2.4 — Formats d'attestation
- Tableau 2.5 — Comparaison des solutions
- Tableau 3.1 — Acteurs du système
- Tableau 3.2 — Besoins fonctionnels
- Tableau 3.3 — Besoins non fonctionnels
- Tableau 3.4 — Identifiants et portée
- Tableau 3.5 — Granularités du consentement
- Tableau 3.6 — Responsabilités
- Tableau 3.7 — Composants externes et rôle
- Tableau 3.8 — Entités du modèle
- Tableau 4.1 — Pile technique
- Tableau 4.2 — Les services réalisés
- Tableau 4.3 — Les moyens d'authentification
- Tableau 4.4 — Ce que la plateforme apprend, selon le parcours
- Tableau 4.5 — Les six étapes de l'enrôlement
- Tableau 4.6 — Volume de code produit
- Tableau 5.1 — Le parcours OpenID Connect, éprouvé par API
- Tableau 5.2 — Granularité du pseudonyme
- Tableau 5.3 — Les trois rôles du modèle W3C
- Tableau 5.4 — Couverture de la signature, avant correction
- Tableau 5.5 — Incompatibilités rencontrées et leur nature
- Tableau 5.6 — Synthèse de la validation
- Tableau B.1 — Où chaque référence est appelée
- Tableau A.1 — Conteneurs en service

<!--PAGEBREAK-->

# INTRODUCTION GÉNÉRALE

Obtenir un acte de naissance, puis une carte d'identité, puis un passeport
suppose aujourd'hui, pour un citoyen guinéen, de se rendre dans trois
administrations distinctes, de refaire trois fois la preuve de qui il est, et de
produire à chaque guichet des documents que l'État détient déjà. Chaque
administration conserve un fragment de son identité ; aucune ne peut interroger
les autres.

La réponse habituelle à cette situation porte un nom : le **guichet unique**. Un
point d'entrée unique, des démarches en ligne, des dossiers qui circulent entre
services au lieu d'être portés par l'usager. L'idée est ancienne et plusieurs
États l'ont mise en œuvre.

Elle suppose pourtant un préalable que l'on mentionne rarement. Pour qu'une
administration accepte un dossier déposé auprès d'une autre, il faut qu'un
identifiant soit **partagé**, et que l'identité de la personne soit
**prouvable** à distance. Sans identité numérique, le guichet unique reste une
façade : un portail élégant devant des files d'attente inchangées.

Or établir cette identité numérique fait apparaître une difficulté qui est le
point de départ de ce travail.

---

## Le problème

Rassembler les services publics revient mécaniquement à créer un endroit où la
vie administrative d'une personne devient lisible **d'un seul regard**. Ce qui
était dispersé — donc, de fait, protégé par sa dispersion — se trouve réuni. La
commodité pour l'usager et la concentration du pouvoir sur ses données
progressent ensemble.

Deux modèles s'offrent, et la littérature les oppose le plus souvent.

Le modèle **centralisé** confie à l'État l'autorité d'attester qui est qui. Il
produit une identité opposable, mais concentre l'information.

Le modèle **auto-souverain**, promu par le W3C, rend au citoyen la maîtrise de
ses preuves et permet à un tiers de les vérifier sans interroger l'émetteur. Il
souffre d'une faiblesse symétrique : rien n'y fonde l'autorité. Une attestation
mathématiquement valide peut n'engager personne.

Choisir l'un revient à accepter le défaut de l'autre. D'où la question à laquelle
ce mémoire s'attache :

> **Comment rassembler les services publics d'un État sans rassembler, du même
> mouvement, le pouvoir sur les citoyens qui les utilisent ?**

---

## La proposition

La réponse défendue ici tient en une formule : **ancrer l'identité de façon
centralisée, et permettre qu'elle soit utilisée de façon décentralisée**.

L'État conserve ce qui fonde son rôle — l'autorité d'établir l'identité. Ce qui
en découle est une **attestation vérifiable** que le citoyen détient et présente
à qui il veut, sans repasser par l'administration. L'État y perd exactement ce
qu'il fallait qu'il perde : la connaissance des usages.

Cette proposition n'est pas restée théorique. Elle a été réalisée sous la forme
d'une plateforme réunissant cinq services administratifs, quatre parcours
d'authentification, une identité souveraine reposant sur une cryptographie
réelle, un consentement à trois niveaux de granularité et un journal d'accès
consultable par le citoyen.

Elle a surtout été **confrontée**. Les composants officiels de l'écosystème
MOSIP ont été déployés localement, et la plateforme mise en dialogue avec eux :
un service d'authentification national, un vérificateur d'attestations et un
portefeuille tiers — trois logiciels que je n'avais pas écrits.

C'est cette confrontation, plus que l'écriture de la plateforme, qui donne à ce
travail sa portée. Elle a révélé des incompatibilités entre systèmes pourtant
conformes aux mêmes normes, et une faille de sécurité qu'aucune démonstration
n'aurait montrée — invisible à l'usage, et acceptée par deux vérificateurs
indépendants.

Elle conduit à l'enseignement principal de ce mémoire : **la conformité à un
standard ne garantit pas l'interopérabilité**.

---

## L'organisation du mémoire

Le **chapitre 1** expose le contexte et la problématique : le parcours
administratif actuel, le principe du guichet unique, le rôle préalable de
l'identité numérique et le cas guinéen. Il énonce la question de recherche, les
objectifs et la démarche suivie.

Le **chapitre 2** dresse l'état de l'art : modèles d'identité nationale,
architecture de MOSIP et de sa suite Inji, principes de l'identité
auto-souveraine, protocoles de délivrance et de présentation, et comparaison des
solutions candidates.

Le **chapitre 3** présente l'analyse et la conception : besoins, cas
d'utilisation, modèle d'identité retenu, conception du consentement, architecture
logicielle et modèle de données. Chaque décision y est donnée avec l'alternative
écartée.

Le **chapitre 4** décrit la réalisation, décision par décision — y compris les
erreurs commises et ce qu'elles ont appris à la conception.

Le **chapitre 5** rend compte de la validation, de la confrontation à
l'écosystème MOSIP et des défauts que cette confrontation a révélés.

La **conclusion générale** dresse le bilan, énonce les contributions et les
limites, et trace les perspectives.

<!--PAGEBREAK-->

# CHAPITRE 1 — CONTEXTE ET PROBLÉMATIQUE

---

Ce chapitre établit le terrain du travail. Il décrit d'abord la situation
administrative qui lui donne son objet (§ 1.1), précise la notion de guichet
unique et le risque qui lui est propre (§ 1.2), montre pourquoi l'identité
numérique en constitue le préalable (§ 1.3), formule la problématique (§ 1.4),
puis énonce les objectifs et le périmètre retenus (§ 1.5).

---

## 1.1 Le parcours administratif du citoyen

### 1.1.1 Une expérience faite de déplacements et de répétitions

Un citoyen guinéen qui souhaite obtenir un acte de naissance, une carte nationale
d'identité, un passeport ou un permis de conduire entreprend une démarche dont la
forme est invariable : il se déplace, il attend, il fournit des pièces
justificatives, il revient.

Ce parcours présente quatre caractéristiques que l'on retrouve d'une démarche à
l'autre.

Il impose des **déplacements physiques** vers des administrations distinctes,
chacune disposant de ses horaires, de ses files et de ses procédures. *[à sourcer :
délai moyen, nombre de déplacements, coût pour l'usager]*

Il exige la **production répétée des mêmes justificatifs**. Un extrait d'acte de
naissance présenté au ministère de l'Intérieur devra l'être à nouveau au
ministère des Affaires étrangères, quand bien même l'État a lui-même délivré ce
document.

Il repose sur des **preuves papier**, falsifiables et invérifiables à distance.
Un employeur, une banque ou une administration étrangère ne dispose d'aucun
moyen simple de contrôler l'authenticité d'un document présenté.

Il se déroule enfin **sans visibilité** : le demandeur ignore où en est son
dossier, qui le traite, et quand il aboutira.

### 1.1.2 Deux causes structurelles

Ces symptômes ne relèvent ni de la mauvaise volonté des agents ni d'un défaut
d'organisation locale. Ils procèdent de deux causes structurelles.

**La fragmentation des référentiels.** Chaque ministère détient un fragment de
l'identité du citoyen dans un fichier qui lui est propre. Aucun référentiel
partagé ne permet à une administration d'interroger ce qu'une autre sait déjà.
L'État, pris comme un tout, ignore donc ce qu'il détient — et reporte sur le
citoyen la charge de faire circuler l'information entre ses propres services.

**L'absence de preuve numérique vérifiable.** L'identité ne se prouve que par des
documents matériels. Rien ne permet à un tiers d'établir, à distance et de façon
autonome, qu'un document a bien été délivré par l'autorité qu'il invoque et qu'il
n'a pas été modifié depuis.

Ces deux causes s'alimentent l'une l'autre : parce qu'il n'existe pas de preuve
vérifiable, chaque administration exige les documents originaux ; et parce que
chaque administration conserve ses propres pièces, aucun référentiel commun
n'émerge.

### 1.1.3 Ce que la numérisation seule ne résout pas

Une réponse spontanée consiste à mettre les formulaires en ligne. Elle est
insuffisante, et il importe de comprendre pourquoi.

Placer un formulaire devant un fichier cloisonné ne supprime pas le cloisonnement :
cela déplace la file d'attente sans supprimer la répétition des justificatifs.
Numériser un document sans le rendre vérifiable ne fait que produire une image
d'un papier — aussi falsifiable que lui, et plus facile à reproduire.

La condition préalable est ailleurs. Pour qu'un service public en ligne ait un
sens, il faut d'abord que l'État sache **identifier** un citoyen de manière
fiable, et que le citoyen puisse **prouver** son identité de façon vérifiable par
un tiers. C'est l'objet de l'identité numérique, examinée au § 1.3.

---

## 1.2 Le guichet unique administratif

### 1.2.1 Définition et principe

Un **guichet unique** est un dispositif par lequel l'usager s'adresse à un point
d'entrée unique pour des services relevant d'administrations différentes. La
coordination entre services cesse d'incomber à l'usager pour devenir une
responsabilité de l'administration.

Le déplacement est d'abord organisationnel. Ce n'est pas la technique qui fait le
guichet unique, mais l'acceptation, par des administrations distinctes, d'un
point d'entrée commun et de règles de circulation de l'information.

### 1.2.2 Le principe « une seule fois »

Le corollaire est ce que la littérature administrative européenne désigne comme
le principe *once-only* : **une donnée déjà détenue par l'administration ne doit
pas être redemandée à l'usager**. L'Union européenne en a fait une obligation
juridique par le règlement établissant le portail numérique unique [21].

Ce principe est exigeant. Il suppose que les administrations puissent échanger
des données, donc qu'elles disposent d'un identifiant commun ; et il suppose
qu'elles puissent le faire sans constituer un fichier unique de la population,
qui poserait un problème de nature différente.

### 1.2.3 Expériences comparables

Plusieurs États ont conduit des programmes dont ce travail peut s'inspirer.

L'**Estonie** a bâti son administration numérique autour d'une infrastructure
d'échange de données entre registres — la couche X-Road [24] —, chaque service restant maître de ses
propres données tout en pouvant interroger les autres. Le modèle est
particulièrement instructif : il réalise le principe *once-only* **sans** fichier
central de la population.

L'**Inde** a déployé, sous l'autorité de l'UIDAI [25] et dans le cadre fixé par
l'*Aadhaar Act* de 2016 [22], un système d'identité biométrique de très grande
échelle,
qui a permis de rattacher des services publics à un identifiant unique. Ce
programme a également suscité un débat nourri sur la surveillance et la
protection des données, dont ce mémoire tire un enseignement : l'ampleur d'un
système d'identité rend la question du consentement d'autant plus centrale.

Plusieurs pays africains ont engagé des programmes d'identité fondés sur des
solutions ouvertes, dont **MOSIP**, présenté au § 1.3.3.

### 1.2.4 Le risque propre au guichet unique

Un point est rarement énoncé, alors qu'il commande une part importante de la
conception : **le guichet unique crée le risque qu'il prétend résoudre**.

En réunissant sur une même plateforme les services de plusieurs ministères, on
crée mécaniquement un point où la vie administrative entière d'un citoyen devient
lisible d'un seul regard. La commodité pour l'usager et la concentration des
données progressent ensemble.

Le danger n'est donc pas d'abord le vol de données — risque commun à tout système
d'information — mais la **concentration** elle-même, et le pouvoir qu'elle confère
à qui dispose de la plateforme.

Il en découle une exigence de conception : rassembler les **services** sans
rassembler les **pouvoirs**. C'est cette exigence qui conduit, au chapitre 3, à
faire du consentement un mécanisme contraignant plutôt qu'une formalité, et de la
traçabilité une garantie offerte au citoyen.

---

## 1.3 L'identité numérique, préalable du guichet unique

### 1.3.1 Identifier et prouver : deux fonctions distinctes

Deux fonctions sont souvent confondues alors qu'elles se distinguent nettement.

**Identifier**, c'est établir qu'une personne est bien celle qu'elle prétend
être. Cette fonction relève de l'autorité qui tient le registre — l'État.

**Prouver**, c'est présenter à un tiers un élément attestant d'un fait relatif à
son identité, de telle sorte que ce tiers puisse le vérifier.

Un système qui n'assure que la première fonction oblige le tiers à interroger
l'État à chaque vérification, ce qui est à la fois lourd et intrusif — l'État
apprend alors chaque usage que le citoyen fait de son identité. Un système qui
assure les deux permet au citoyen de prouver sans que l'État soit informé.

### 1.3.2 Trois modèles d'identité

**Tableau 1.1 — Modèles d'identité numérique**

| Modèle | Détenteur des données | Vérification par un tiers |
|---|---|---|
| Centralisé | l'autorité | interrogation de l'autorité |
| Fédéré | l'autorité, un intermédiaire authentifie | via le fournisseur d'identité |
| Auto-souverain | le citoyen | cryptographique, sans l'autorité |

Le modèle **centralisé** est celui des registres classiques : fiable et faisant
autorité, mais plaçant l'autorité au centre de chaque usage.

Le modèle **fédéré** introduit un fournisseur d'identité auprès duquel l'usager
s'authentifie, et qui atteste auprès des services. Il réduit la dispersion des
mots de passe, mais le fournisseur voit passer les connexions.

Le modèle **auto-souverain** confie au citoyen des identifiants décentralisés et
des attestations vérifiables signées cryptographiquement, qu'il présente à qui il
veut. Le vérificateur contrôle la signature sans interroger l'émetteur.

Ces modèles sont souvent présentés comme exclusifs. Le présent travail soutient
qu'ils ne le sont pas — c'est l'objet de la problématique.

### 1.3.3 MOSIP comme bien public numérique

**MOSIP** — *Modular Open Source Identity Platform* — est une plateforme
d'identité conçue comme bien public numérique et distribuée en source ouverte.
Initiée en 2018, elle est hébergée par l'International Institute of Information
Technology de Bangalore [26], et sa documentation est publique [15].

Deux propriétés la rendent pertinente pour ce travail.

Sa **modularité** permet d'en retenir une brique sans déployer l'ensemble : le
service d'authentification peut être mis en œuvre indépendamment du registre
d'enrôlement. C'est ce qui rend son étude accessible dans un cadre académique.

Son **ouverture** autorise l'examen du code et le déploiement local, condition
nécessaire à la démarche de confrontation décrite au § 1.5.3.

### 1.3.4 Le cas guinéen

La République de Guinée dispose depuis 2016 d'un **cadre juridique** : la loi
L/2016/037/AN relative à la cybersécurité et à la protection des données à
caractère personnel [19]. L'existence de ce texte importe pour ce mémoire, car
elle signifie que les exigences de consentement et de minimisation discutées au
chapitre 2 ne sont pas seulement des bonnes pratiques importées : elles ont un
fondement en droit interne.

Sur le plan opérationnel, le **Programme National de Recensement Administratif à
Vocation d'État Civil (PN-RAVEC)** [23], lancé en 2024 et dont les opérations de
recensement biométrique ont débuté le 15 avril 2025, vise à doter chaque citoyen
d'une identité juridique et numérique.

Ce programme change la portée du présent travail. Il ne s'agit plus de supposer
un registre national hypothétique : un dispositif d'enrôlement est en cours de
constitution, et la question devient celle des **services** que ce registre
permettra — c'est-à-dire précisément l'objet de ce mémoire. *[à compléter : état
d'avancement du PN-RAVEC à la date de rédaction, et articulation prévue avec les
téléprocédures administratives.]*

Il importe de préciser que ce mémoire ne se substitue pas à un état des lieux
institutionnel. Il propose une **architecture de référence** et en démontre la
faisabilité technique ; sa transposition supposerait une étude préalable des
dispositifs existants et du cadre juridique.

---

## 1.4 Problématique

### 1.4.1 La tension à résoudre

Les sections précédentes ont fait apparaître deux exigences contradictoires.

L'identité doit être **centralisée dans son fondement** : seul l'État peut
décider qui est citoyen. Aucun mécanisme décentralisé ne saurait attribuer cette
qualité — c'est un acte de souveraineté.

Mais l'usage de cette identité doit être **décentralisé** : si chaque vérification
passe par l'État, celui-ci observe l'ensemble des interactions du citoyen, et le
guichet unique devient l'instrument de surveillance que l'on voulait éviter.

Cette tension traverse la littérature sur l'identité numérique, où les deux
modèles sont généralement opposés.

### 1.4.2 Question centrale

De cette tension découle la question à laquelle ce mémoire entend répondre :

> **Comment concevoir un guichet unique administratif reposant sur une identité
> vérifiée par l'État, tout en laissant au citoyen la maîtrise de ses données et
> la capacité de prouver son identité sans dépendre de l'administration ?**

### 1.4.3 Questions dérivées

Trois questions plus techniques en découlent, qui structurent les chapitres
suivants :

1. Comment **articuler** un ancrage d'identité centralisé avec un usage
   décentralisé des preuves ? *(chapitres 3 et 4)*
2. Comment rendre le **consentement effectif**, c'est-à-dire réellement bloquant,
   et non simplement affiché ? *(chapitres 3 et 4)*
3. Une plateforme conforme aux standards ouverts est-elle pour autant
   **interopérable** avec les logiciels d'un écosystème existant ?
   *(chapitre 5)*

La troisième question n'était pas prévue au début du travail. Elle s'est imposée
lors de la confrontation aux logiciels réels, et s'est révélée la plus
instructive.

### 1.4.4 Hypothèse de travail

L'hypothèse que ce mémoire met à l'épreuve est qu'un **modèle hybride** lève la
contradiction : une identité **centralisée dans son ancrage** et **décentralisée
dans son usage**.

Autrement dit : l'État atteste, mais le citoyen détient la preuve de cette
attestation et la présente lui-même. Le modèle n'est pas nouveau dans son
principe — c'est celui de la carte d'identité physique, que l'État délivre et que
le porteur présente sans que l'administration en soit informée. Sa transposition
numérique suppose toutefois que la vérification devienne **cryptographique** au
lieu d'être visuelle.

---

## 1.5 Objectifs, périmètre et démarche

### 1.5.1 Objectifs

L'objectif général est de concevoir et de réaliser une plateforme de guichet
unique administratif adossée à une identité numérique souveraine, puis d'en
éprouver la validité et l'interopérabilité.

**Tableau 1.2 — Objectifs spécifiques**

| # | Objectif | Traduction technique |
|---|---|---|
| 1 | Point d'entrée unique | une plateforme donnant accès aux services de plusieurs ministères |
| 2 | Identité vérifiée | authentification adossée à un registre national via MOSIP |
| 3 | Preuves détenues par le citoyen | identifiants décentralisés et attestations vérifiables |
| 4 | Consentement effectif | autorisation par service et par champ, contraignante |
| 5 | Traçabilité | journalisation de tout accès, consultable par le citoyen |

### 1.5.2 Périmètre

Le travail porte sur **cinq services administratifs** relevant de cinq ministères
distincts, choisis pour représenter des cas d'usage variés : acte de naissance,
carte nationale d'identité, passeport, permis de conduire et attestation de
résidence.

Trois profils d'utilisateurs sont pris en compte : le **citoyen**, l'**agent**
rattaché à un ministère, et l'**administrateur** de la plateforme.

Trois limites de périmètre sont posées d'emblée. Le travail ne traite pas de
l'**enrôlement biométrique**, qui relève d'un centre physique. Il ne traite pas
non plus du **cadre juridique** de la protection des données, qui appellerait une
étude de droit. Enfin, il ne constitue pas un **audit de sécurité**.

### 1.5.3 Démarche

La démarche a procédé en trois temps, chacun corrigeant les insuffisances du
précédent.

**Construire** d'abord, à partir d'un service d'identité que j'ai écrit
moi-même, imitant les interfaces réelles. Cette étape a permis d'élaborer la
plateforme sans dépendre d'un déploiement lourd.

**Confronter** ensuite au logiciel réel. Un service simulé est complaisant : il
accepte ce que son auteur a prévu. Les composants officiels de l'écosystème MOSIP
ont donc été déployés, et la plateforme mise en dialogue avec eux.

**Valider** enfin par des tests d'interfaces de programmation éprouvant les cas
d'échec autant que les cas de succès — démarche dont le chapitre 5 montre qu'elle
a mis au jour ce qu'aucune démonstration n'aurait révélé.

<!--PAGEBREAK-->

# CHAPITRE 2 — ÉTAT DE L'ART

---

Ce chapitre examine l'état des connaissances et des technologies sur lesquelles
s'appuie le travail. Il parcourt les systèmes d'identité nationale (§ 2.1), la
plateforme MOSIP (§ 2.2), le modèle de l'identité auto-souveraine (§ 2.3), les
protocoles qui le mettent en œuvre (§ 2.4), les bibliothèques candidates
(§ 2.5) et le consentement (§ 2.6), avant de situer ce mémoire (§ 2.7).

Le parcours n'est pas seulement descriptif : chaque section relève les **points
que la littérature laisse ouverts**, et que les chapitres suivants auront à
trancher.

---

## 2.1 Les systèmes d'identité nationale

### 2.1.1 Trois approches contrastées

**L'Estonie** a construit son administration numérique autour d'une
infrastructure d'échange entre registres, X-Road [24]. Chaque administration reste maîtresse
de ses données mais peut interroger les autres selon des règles explicites.
L'enseignement majeur est qu'un service public intégré ne requiert **pas** de
fichier central de la population : la circulation contrôlée de l'information
suffit.

**L'Inde** a déployé un système d'identité biométrique de très grande échelle
[22], [25],
qui a permis de rattacher de nombreux services publics à un identifiant unique.
Ce programme a aussi nourri un débat considérable sur la surveillance et
l'exclusion — un identifiant obligatoire pouvant devenir une condition d'accès
aux droits. L'enseignement est ici inverse du précédent : **l'ampleur d'un
système d'identité rend la question du consentement et des recours d'autant plus
centrale**.

Plusieurs **États africains** ont engagé des programmes d'identité fondés sur des
solutions ouvertes, dont MOSIP. Cette orientation répond à une préoccupation de
souveraineté : éviter la dépendance à un fournisseur propriétaire pour une
infrastructure aussi structurante qu'un registre national.

### 2.1.2 Enseignements retenus

Trois enseignements orientent ce mémoire.

L'intégration des services **n'exige pas** la centralisation des données ; elle
exige un identifiant partagé et des règles de circulation.

La **protection contre le recoupement** entre administrations est un objectif de
conception à part entière, non une conséquence heureuse.

Enfin, l'**ouverture du code** conditionne la possibilité même d'un examen
critique — et, dans le cadre de ce travail, celle d'un déploiement local.

---

## 2.2 MOSIP

### 2.2.1 Une plateforme modulaire

**MOSIP** — *Modular Open Source Identity Platform* — est une plateforme
d'identité distribuée en source ouverte et conçue comme bien public numérique.
Initiée en 2018, elle est hébergée par l'International Institute of Information
Technology de Bangalore [26] ; sa documentation est publique [15], [16].

Sa caractéristique déterminante pour ce travail est la **modularité**. MOSIP
n'est pas un logiciel unique mais un ensemble de composants qui peuvent être
déployés séparément : enrôlement, registre d'identité, authentification,
délivrance d'attestations, vérification.

Cette propriété a rendu possible une démarche qui, autrement, aurait dépassé le
cadre d'un mémoire : déployer **le composant qui compte** — l'authentification —
sans installer l'ensemble.

### 2.2.2 e-Signet, le service d'authentification

**e-Signet** est le composant qui relie un service public en ligne au registre
national. Il expose une interface **OpenID Connect** standard : le service tiers
n'a pas à connaître le fonctionnement interne du registre, il dialogue avec un
fournisseur d'identité conforme.

Deux propriétés méritent d'être relevées, car elles orientent la conception.

**L'authentification du client se fait par signature asymétrique.** La version
déployée n'accepte que la méthode `private_key_jwt` [11] : le service tiers signe ses
requêtes avec une clé privée dont le fournisseur détient la clé publique. Aucun
secret partagé ne circule.

**L'identifiant national n'est jamais transmis.** Le service renvoie un
pseudonyme, et déclare `subject_types_supported: ["pairwise"]`. Le chapitre 5
montre que ce pseudonyme est calculé par **partenaire**, ce qui empêche deux
administrations distinctes de recouper leurs fichiers à partir de cet
identifiant.

### 2.2.3 La suite Inji

Au service d'authentification s'ajoute **Inji** [17], ensemble de composants
dédiés aux attestations vérifiables (tableau 2.1).

**Tableau 2.1 — Les composants d'Inji**

| Composant | Rôle W3C | Fonction |
|---|---|---|
| Inji Certify | émetteur | fabrique et signe des attestations à partir d'un registre |
| Inji Wallet (mobile) | détenteur | application où le citoyen conserve ses attestations |
| Inji Web | détenteur | portefeuille en navigateur |
| Inji Verify | vérificateur | contrôle une attestation présentée |

Ces composants s'appuient sur les protocoles décrits au § 2.4 et sur les
formats du § 2.3. **Inji Certify** dispose de greffons de données, dont un
greffon PostgreSQL permettant de fabriquer des attestations à partir d'un
registre existant.

Une caractéristique d'**Inji Web** mérite d'être signalée dès l'état de l'art,
car elle soulève une question de souveraineté : la conservation durable des
attestations y est conditionnée à une authentification par compte **Google**. Un
mode invité existe, mais ne conserve rien. Le point est discuté au chapitre 5.

### 2.2.4 Ce que la modularité autorise

La modularité de MOSIP permet une stratégie d'adoption progressive : un État peut
commencer par l'authentification, puis ajouter la délivrance d'attestations, puis
le portefeuille. C'est précisément la trajectoire suivie dans ce travail.

**Tableau 2.2 — Versions déployées au cours de ce travail**

| Composant | Version |
|---|---|
| e-Signet (service) | 1.8.0 |
| e-Signet (interface) | 1.8.0 |
| Inji Verify | 0.18.2 |
| Inji Web | 0.16.0 |
| Mimoto (backend de portefeuille) | 0.21.0 |
| Inji Certify | 0.14.0 |

Ces numéros importent : les observations rapportées au chapitre 5 valent pour ces
versions, et plusieurs des écarts constatés pourraient être corrigés dans des
versions ultérieures.

---

## 2.3 L'identité auto-souveraine

### 2.3.1 Le modèle à trois rôles

Le modèle promu par le **W3C** [2] distingue trois rôles. Ses principes ont été
formulés dès 2016 par Christopher Allen [27].

L'**émetteur** délivre une attestation signée. Le **détenteur** la conserve et la
présente. Le **vérificateur** en contrôle l'authenticité.

La propriété essentielle est que le vérificateur peut agir **sans interroger
l'émetteur**. Il lui suffit de disposer de la clé publique de celui-ci, obtenue
par la résolution de son identifiant. L'émetteur n'apprend donc pas quels usages
le détenteur fait de son attestation.

C'est cette propriété — et non la technologie employée — qui fonde la
« souveraineté » du modèle.

### 2.3.2 Les identifiants décentralisés

Un **identifiant décentralisé** (*DID*) est un identifiant qui se résout en un
document décrivant, entre autres, les clés publiques associées. La spécification
*DID Core* [1] définit un cadre commun, décliné en **méthodes** dont le tableau 2.3
donne les principales rencontrées dans ce travail.

**Tableau 2.3 — Méthodes de DID utilisées**

| Méthode | Résolution | Fondement de la confiance |
|---|---|---|
| `did:key` | aucune : la clé est contenue dans l'identifiant | la clé se prouve elle-même |
| `did:web` | requête HTTPS sur un nom de domaine | le contrôle du domaine |
| `did:jwk` | la clé est encodée dans l'identifiant | la clé se prouve elle-même |

La distinction entre `did:key` et `did:web` n'est pas technique mais **politique**.
Avec `did:key`, la clé est mathématiquement valide mais **ne dit pas qui elle
représente**. Avec `did:web`, la confiance découle du contrôle d'un nom de
domaine — sémantique appropriée lorsque l'émetteur est un État.

### 2.3.3 Les attestations vérifiables et leurs formats

Une **attestation vérifiable** (*Verifiable Credential*) associe un émetteur, un
sujet, des attributs et une preuve cryptographique. Le modèle de données du W3C [2]
en définit la structure ; plusieurs formats la matérialisent (tableau 2.4).

**Tableau 2.4 — Formats d'attestation**

| Format | Nature de la preuve | Remarque |
|---|---|---|
| JWT [10] | jeton signé compact | simple, largement outillé |
| JSON-LD | preuve sur un graphe canonicalisé | interopérable, sensible au vocabulaire |
| SD-JWT | divulgation sélective | permet de ne révéler que certains attributs |
| mDoc / mDL | ISO/IEC 18013-5 [14] | permis de conduire mobile |

Le choix du format n'est pas neutre. Le chapitre 5 montre que l'écosystème MOSIP
n'accepte pas le format JWT pour la vérification, ce qui a imposé une migration
vers JSON-LD.

### 2.3.4 Un point que la littérature souligne peu

Le format JSON-LD [3] repose sur une **canonicalisation** [4] : le document est normalisé
avant d'être signé, et cette normalisation dépend entièrement du **vocabulaire**
déclaré dans le document.

La conséquence est rarement mise en avant : **les termes qui ne sont pas définis
dans ce vocabulaire sont silencieusement écartés** de la normalisation, donc du
graphe signé. Un attribut mal déclaré n'est pas rejeté — il n'est simplement pas
protégé.

Ce point, dont la littérature technique traite comme d'un détail de mise en
œuvre, s'est révélé la source d'une faille de sécurité rapportée au chapitre 5.

---

## 2.4 Les protocoles

### 2.4.1 OpenID Connect

**OpenID Connect** [5] est une couche d'identité au-dessus d'OAuth 2.0 [9]. Dans le flux
retenu ici — *authorization code* —, l'utilisateur est redirigé vers un
fournisseur d'identité, s'y authentifie, et revient au service muni d'un code que
celui-ci échange contre des jetons.

Le protocole comporte plusieurs mécanismes de protection qu'il convient de
nommer, car le chapitre 5 les éprouve un à un : le paramètre `state` protège
contre la falsification de requête, le `nonce` contre le rejeu de jeton, le code
d'autorisation est à usage unique, et l'assertion cliente comporte une audience,
une durée de vie et un identifiant unique.

Le protocole prévoit en outre l'échange de code avec preuve de clé, ou PKCE [12],
destiné aux clients publics incapables de garder un secret. Le déploiement
retenu ici ne l'exige pas : le client y est confidentiel et s'authentifie par
signature asymétrique.

### 2.4.2 OpenID4VCI

**OpenID for Verifiable Credential Issuance** [7] définit comment un portefeuille
obtient une attestation auprès d'un émetteur. Deux éléments sont requis de
l'émetteur : la publication de **métadonnées** décrivant les attestations
offertes, et un **point de délivrance** qui vérifie un jeton d'accès et une
**preuve de possession de clé** avant d'émettre.

Cette preuve de possession est le mécanisme par lequel l'attestation se trouve
liée à **un** portefeuille : celui-ci signe un jeton avec sa propre clé, dont
l'émetteur dérive l'identifiant du sujet.

### 2.4.3 OpenID4VP

**OpenID for Verifiable Presentations** [8] définit le mouvement inverse : comment un
vérificateur demande, et un portefeuille présente. Le protocole prévoit des flux
« même appareil » et « appareils distincts », ce dernier reposant sur la lecture
d'un code QR.

Ce protocole étend le consentement jusqu'à la présentation : le détenteur choisit
ce qu'il divulgue.

### 2.4.4 Deux familles de spécifications voisines

Un point mérite d'être relevé dès l'état de l'art car il a des conséquences
pratiques importantes.

La description d'un serveur d'autorisation fait l'objet de **deux
spécifications** : *OpenID Connect Discovery* [6], qui publie ses métadonnées sous
`/.well-known/openid-configuration`, et la **RFC 8414** de l'IETF [13], qui les publie
sous `/.well-known/oauth-authorization-server`. Les deux documents décrivent des
objets très proches, avec des champs partiellement différents et des exigences
qui ne coïncident pas.

Un composant appliquant l'une et un composant appliquant l'autre peuvent être
tous deux conformes et néanmoins incapables de se découvrir mutuellement. Le
chapitre 5 rapporte précisément ce cas.

---

## 2.5 Les solutions candidates

Trois solutions ont été examinées avant les choix de conception.

### 2.5.1 Keycloak

**Keycloak** est un gestionnaire d'identité et d'accès en source ouverte,
largement déployé, qui implémente OpenID Connect, OAuth 2.0 et SAML.

**Ses forces** sont la maturité, l'étendue de la communauté, une interface
d'administration complète et la gestion des rôles et des fédérations.

**Sa limite**, au regard de ce travail, est qu'il traite de l'**authentification
et de l'autorisation**, non de la délivrance d'attestations vérifiables. Il
répond à la question « cette personne peut-elle accéder à ce service ? », non à
« comment le citoyen prouve-t-il son identité à un tiers sans passer par
l'État ? ».

### 2.5.2 Veramo

**Veramo** [18] est un cadre logiciel en TypeScript dédié aux identifiants
décentralisés et aux attestations vérifiables, conforme aux spécifications du
W3C.

**Ses forces** sont la conformité au modèle, la gestion des paires de clés, la
signature et la vérification, et la possibilité de s'intégrer directement dans un
service Node.js.

**Ses limites** tiennent à sa nature de bibliothèque : il ne fournit ni interface
d'administration, ni protocole de délivrance. Sa version 7 n'est en outre
distribuée qu'au format module ECMAScript, ce qui impose des précautions
d'intégration.

### 2.5.3 Inji Certify

**Inji Certify** [17] est l'émetteur de l'écosystème MOSIP. Il implémente nativement
OpenID4VCI et sait fabriquer des attestations à partir d'un registre existant par
greffon.

**Sa force** est de dispenser d'écrire le protocole. **Sa limite**, dans le cadre
d'un mémoire portant sur l'identité souveraine, est qu'il **remplacerait** le
travail d'émission plutôt que de le compléter.

### 2.5.4 Comparaison et choix

**Tableau 2.5 — Comparaison des solutions**

| Critère | Keycloak | Veramo | Inji Certify |
|---|---|---|---|
| Authentification | oui | non | non |
| Émission d'attestations W3C | non | **oui** | oui |
| Protocole de délivrance | non | non | **oui** |
| Intégration Node.js | via API | **native** | via API |
| Code à écrire | faible | moyen | nul |
| Maîtrise de la cryptographie | faible | **forte** | faible |

Le choix retenu est **Veramo pour l'émission**, associé à **e-Signet pour
l'authentification**. Keycloak est écarté non pour ses qualités mais pour son
objet, qui ne recouvre pas la question centrale du mémoire. Inji Certify est
écarté parce qu'il rendrait accessoire ce que ce travail cherche précisément à
démontrer.

Ce choix a une conséquence assumée : le protocole de délivrance a dû être écrit,
ce que décrit le chapitre 4.

---

## 2.6 Le consentement

### 2.6.1 Principes

Deux textes encadrent la matière pour ce travail : la loi guinéenne
L/2016/037/AN relative à la cybersécurité et à la protection des données à
caractère personnel [19], et, à titre de référence internationale, le règlement
général sur la protection des données [20].

La littérature juridique s'accorde sur plusieurs exigences : le consentement doit
être **libre**, **spécifique**, **éclairé** et **révocable**. S'y ajoute le
principe de **minimisation** : ne collecter que les données nécessaires à la
finalité poursuivie.

### 2.6.2 Traductions techniques

Ces exigences se traduisent inégalement dans les systèmes existants.

Le caractère **spécifique** suppose une granularité : un consentement global à
« l'administration » ne satisfait pas l'exigence. Il faut pouvoir consentir
service par service, voire donnée par donnée.

Le caractère **révocable** suppose que le retrait ait un effet réel sur les
traitements ultérieurs — donc que le consentement soit consulté **avant** chaque
traitement, et non enregistré une fois pour toutes.

La **minimisation** trouve une traduction remarquable dans la pseudonymisation
par partenaire décrite au § 2.2.2 : le service tiers apprend que l'identité est
certifiée sans obtenir l'identifiant national.

### 2.6.3 Les limites du consentement

Un point est peu discuté dans la littérature technique : **le consentement ne
peut pas être absolu**.

Un service administratif délivrant un acte d'état civil ne peut pas travailler
sans le nom du demandeur. Un consentement qui permettrait de refuser cette donnée
produirait non pas une protection mais une impasse.

Les protocoles examinés au § 2.4 prévoient cette situation en distinguant les
attributs **essentiels** des attributs **facultatifs**. L'intérêt de ce mécanisme
est de rendre la frontière explicite **avant** que l'usager décide, plutôt que de
la laisser apparaître sous forme d'échec.

---

## 2.7 Synthèse et positionnement

### 2.7.1 Ce que l'état de l'art établit

L'intégration des services publics ne requiert pas la centralisation des données,
mais un identifiant partagé et des règles de circulation.

Le modèle auto-souverain apporte la propriété décisive : une vérification par un
tiers **sans interrogation de l'émetteur**.

Des composants ouverts et déployables existent pour chacun des trois rôles du
modèle, au sein de l'écosystème MOSIP.

Les protocoles nécessaires sont normalisés, et plusieurs implémentations
conformes coexistent.

### 2.7.2 Ce que l'état de l'art laisse ouvert

Trois questions demeurent, que ce mémoire prend en charge.

**L'articulation des modèles.** La littérature présente le plus souvent les
modèles centralisé et auto-souverain comme exclusifs. Leur combinaison — ancrage
centralisé, usage décentralisé — est peu documentée dans un contexte de guichet
unique administratif.

**L'effectivité du consentement.** Les exigences juridiques sont établies, leur
traduction technique l'est moins, en particulier la question du consentement
contraignant et celle de ses limites nécessaires.

**L'écart entre conformité et interopérabilité.** La littérature décrit
abondamment les normes, très peu ce qui se produit lorsque deux implémentations
conformes doivent dialoguer. C'est précisément l'objet du chapitre 5, et le point
sur lequel ce travail apporte sa contribution la plus originale.

### 2.7.3 Positionnement de ce mémoire

Ce travail ne propose pas une nouvelle technologie d'identité : il en assemble
d'existantes. Sa contribution est ailleurs.

Elle consiste à **éprouver un modèle hybride** dans un cas d'usage complet, à
**confronter** une implémentation conforme aux logiciels réels d'un écosystème
établi, et à **documenter les écarts** que cette confrontation révèle.

C'est, en somme, un travail d'intégration — et l'expérience rapportée aux
chapitres 4 et 5 suggère que l'intégration constitue une difficulté sous-estimée
des projets d'identité numérique.

<!--PAGEBREAK-->

# CHAPITRE 3 — ANALYSE ET CONCEPTION

---

Le chapitre précédent a établi ce que l'état de l'art permet et ce qu'il laisse
ouvert. Celui-ci passe de l'analyse à la conception : recensement des besoins
(§ 3.1), cas d'utilisation (§ 3.2), modèle d'identité retenu (§ 3.3), conception
du consentement (§ 3.4), architecture logicielle (§ 3.5), modèle de données
(§ 3.6) et principes de sécurité (§ 3.7).

Chaque décision est présentée avec l'alternative écartée et la raison de
l'écarter. Une conception qui ne montre que la solution retenue ne se donne pas
les moyens d'être discutée.

---

## 3.1 Analyse des besoins

### 3.1.1 Méthode suivie, et sa limite

Les besoins exposés ici ont été établis par **analyse documentaire** — étude des
démarches administratives existantes, des textes régissant l'état civil, et des
plateformes de guichet unique déployées ailleurs — et non par une enquête de
terrain auprès d'usagers et d'agents.

Il faut l'énoncer clairement : **c'est une limite de ce travail**. Un recueil de
besoins conduit auprès d'agents des ministères concernés aurait fait apparaître
des contraintes de procédure que l'analyse documentaire ne révèle pas. Le
prototype réalisé vaut donc comme **démonstration de faisabilité technique**, non
comme spécification d'un système prêt à l'emploi.

Cette limite est reprise dans la conclusion générale, où elle ouvre la première
perspective de travail.

### 3.1.2 Les acteurs

**Tableau 3.1 — Acteurs du système**

| Acteur | Nature | Rôle |
|---|---|---|
| Citoyen | humain | dépose des demandes, gère ses consentements, détient ses attestations |
| Agent | humain | instruit les demandes d'un ministère |
| Administrateur | humain | supervise la plateforme et les comptes |
| Registre national | système | détient l'identité de référence, authentifie |
| Vérificateur tiers | système/humain | contrôle une attestation présentée |

Le **vérificateur tiers** mérite d'être distingué : il n'est pas un utilisateur de
la plateforme. Il peut être une banque, un employeur, une administration
étrangère — quiconque doit contrôler une attestation **sans avoir de compte** ni
interroger l'État émetteur. Sa présence dans le recensement des acteurs est ce
qui distingue ce système d'un portail administratif classique.

### 3.1.3 Besoins fonctionnels

**Tableau 3.2 — Besoins fonctionnels**

| N° | Besoin | Acteur |
|---|---|---|
| BF1 | S'authentifier auprès de la plateforme | Citoyen |
| BF2 | S'authentifier via le registre national | Citoyen |
| BF3 | Consulter et modifier ses consentements | Citoyen |
| BF4 | Déposer une demande auprès d'un ministère | Citoyen |
| BF5 | Suivre l'avancement d'une demande | Citoyen |
| BF6 | Consulter le journal des accès à ses données | Citoyen |
| BF7 | Détenir et exporter une attestation vérifiable | Citoyen |
| BF8 | Instruire une demande de son ministère | Agent |
| BF9 | Produire un document officiel vérifiable | Agent |
| BF10 | Vérifier une attestation sans contacter l'émetteur | Vérificateur |

Les besoins **BF3**, **BF6** et **BF10** sont ceux qui différencient ce système :
ils n'existent pas dans un portail administratif ordinaire.

### 3.1.4 Besoins non fonctionnels

**Tableau 3.3 — Besoins non fonctionnels**

| N° | Besoin | Exigence retenue |
|---|---|---|
| BNF1 | Sécurité | aucun secret partagé, signature asymétrique |
| BNF2 | Confidentialité | l'identifiant national ne circule pas vers les tiers |
| BNF3 | Interopérabilité | conformité aux normes W3C et OpenID |
| BNF4 | Traçabilité | journal en insertion seule, consultable par le citoyen |
| BNF5 | Disponibilité | panne d'un module sans arrêt de l'ensemble |
| BNF6 | Souveraineté | composants ouverts, déployables localement |
| BNF7 | Reproductibilité | environnement reconstructible à l'identique |

**BNF6** n'est pas une exigence technique mais politique, et elle a orienté des
choix concrets : elle exclut toute dépendance à un service propriétaire pour une
fonction essentielle, et elle est la raison pour laquelle le chapitre 5 relève
comme un défaut la dépendance d'un composant tiers à un compte Google.

---

## 3.2 Les cas d'utilisation

![Figure 3.1 — Diagramme de cas d'utilisation](figures/figure-3-1-cas-utilisation.png)

### 3.2.1 Un cas transversal

Un cas mérite d'être isolé car il est **inclus** par presque tous les autres :
**vérifier le consentement**. Dès qu'un traitement touche une donnée du citoyen,
ce contrôle s'interpose.

Ce n'est pas un détail de représentation. Faire du contrôle de consentement une
relation d'inclusion dans le diagramme, plutôt qu'un cas parmi d'autres, revient
à décider qu'il ne peut pas être contourné. Le chapitre 4 montre ce qu'il en
coûte lorsque cette décision est correctement conçue mais mal placée dans la
chaîne d'exécution.

### 3.2.2 Trois scénarios structurants

**S'authentifier auprès du registre national.** Le citoyen choisit
l'authentification nationale, il est redirigé vers le fournisseur d'identité, s'y
authentifie, consent au partage de certains attributs, et revient à la plateforme.
Celle-ci reçoit un pseudonyme et les attributs consentis — **jamais**
l'identifiant national.

![Figure 3.2 — Diagramme de séquence de l'authentification nationale](figures/figure-3-2-sequence-authentification.png)

**Déposer une demande.** Le citoyen choisit un service, la plateforme vérifie
qu'il a consenti au partage des champs requis, la demande est enregistrée,
l'agent l'instruit, un document vérifiable est produit et le citoyen notifié.

Le contrôle de consentement intervient **deux fois** : au dépôt et à
l'instruction. Cette redondance est délibérée — un consentement peut être retiré
entre les deux, et un retrait qui n'aurait pas d'effet sur les traitements en
cours ne serait pas un droit mais un affichage.

**Présenter une attestation.** Le citoyen exporte son attestation vers un
portefeuille, la présente à un tiers, qui en contrôle la signature auprès du
document d'identifiant de l'émetteur — **sans interroger l'administration**.

C'est ce scénario qui réalise le besoin BF10, et c'est lui qui justifie
l'ensemble du dispositif d'identité auto-souveraine.

---

## 3.3 Le modèle d'identité retenu

### 3.3.1 Le dilemme

Le chapitre 2 a présenté deux modèles que la littérature oppose le plus souvent.

Le modèle **centralisé** offre une identité opposable : une autorité atteste, et
l'attestation vaut. Il concentre en contrepartie l'information et le pouvoir.

Le modèle **auto-souverain** rend au citoyen la maîtrise de ses preuves et permet
une vérification sans l'émetteur. Il souffre d'une faiblesse symétrique :
**rien n'y fonde l'autorité**. Une attestation cryptographiquement valide peut
n'engager personne.

Choisir l'un revient à accepter le défaut de l'autre.

### 3.3.2 L'hybridation retenue

Le modèle retenu **ne choisit pas** : il place les deux à des étages différents.

> **L'identité est ancrée de façon centralisée, et utilisée de façon
> décentralisée.**

Concrètement : le **registre national** reste l'autorité qui établit l'identité —
c'est lui qui authentifie, et sa décision fait foi. Mais ce qui en découle est
une **attestation vérifiable** que le citoyen détient et présente sans repasser
par l'État.

Le registre gagne ce qui manque au modèle auto-souverain — une autorité réelle.
Le citoyen gagne ce qui manque au modèle centralisé — la maîtrise de l'usage.

Ce que l'État perd est exactement ce qu'il fallait qu'il perde : **la
connaissance des usages**. Une fois l'attestation délivrée, il n'apprend plus à
qui elle est montrée.

### 3.3.3 Qui détient les clés ?

Une question demeure, et je la pose ici plutôt que de la laisser au lecteur.

Les identifiants décentralisés des citoyens sont produits par **dérivation
déterministe** à partir d'une graine détenue par le serveur et de l'identifiant du
citoyen. Le même citoyen retrouve donc toujours le même identifiant, sans qu'il
faille conserver une clé privée par personne.

L'avantage est opérationnel : aucun magasin de clés citoyennes à protéger, aucune
procédure de récupération à concevoir pour un citoyen qui perdrait son téléphone.

L'inconvénient est doctrinal, et il est sérieux : **l'État peut recalculer la clé
de n'importe quel citoyen**. Une identité auto-souveraine au sens strict
supposerait que la clé naisse chez le citoyen et n'en sorte jamais.

Je retiens néanmoins ce choix, pour trois raisons.

D'abord, il est **cohérent avec la nature du système** : une identité *nationale*
est adossée à un État, et prétendre le contraire serait un artifice.

Ensuite, il correspond au **niveau de maturité** d'un déploiement initial, où la
perte d'accès par un usager est un risque bien plus probable que l'abus par
l'autorité.

Enfin, il est **réversible** : le protocole de délivrance réalisé au chapitre 4
lie déjà l'attestation à une clé apportée par le portefeuille du citoyen. La
migration vers un modèle où le citoyen détient sa clé ne demanderait pas de
refondre l'architecture.

Cette réserve figure parmi les limites énoncées en conclusion générale.

### 3.3.4 Les trois identifiants d'un citoyen

**Tableau 3.4 — Identifiants et portée**

| Identifiant | Qui le connaît | Portée |
|---|---|---|
| Identifiant national (UIN) | l'État seul | unique et permanent |
| Pseudonyme sectoriel | l'État et le service concerné | propre à chaque service |
| Identifiant décentralisé (DID) | public | porte les attestations |

La ligne centrale porte la protection contre le recoupement : **deux services
distincts reçoivent deux pseudonymes différents pour le même citoyen**. Ils ne
peuvent donc pas rapprocher leurs fichiers à partir de cet identifiant.

C'est la traduction technique de l'exigence énoncée au chapitre 1 : *rassembler
les services sans rassembler les pouvoirs*.

Ce tableau décrit le parcours **fédéré**, celui où un service interroge le
registre par l'intermédiaire du fournisseur d'identité. Un citoyen qui saisit
lui-même son identifiant sur le portail le lui communique évidemment : la
protection porte sur ce que le service **apprend sans que le citoyen le donne**,
non sur ce qu'il choisit de confier. Le § 4.3.2 revient sur cette distinction.

---

## 3.4 La conception du consentement

### 3.4.1 Un principe

> **Un consentement qui ne bloque rien n'est pas un consentement.**

La formule paraît évidente ; elle est pourtant rarement respectée. Beaucoup de
systèmes enregistrent un accord au moment de l'inscription et n'y reviennent
jamais. Le consentement y est une **archive**, non un **contrôle**.

La décision de conception est donc la suivante : le consentement est consulté
**avant chaque traitement**, et son absence interrompt le traitement.

### 3.4.2 Trois granularités

**Tableau 3.5 — Granularités du consentement**

| Niveau | Portée | Exemple |
|---|---|---|
| Service | un ministère | « je refuse le ministère de la Santé » |
| Champ | une donnée dans un service | « je partage mon nom, pas ma photographie » |
| Attribut d'authentification | une donnée lors d'une connexion | écran de consentement du registre |

La granularité par **champ** est celle qui distingue ce dispositif d'un simple
interrupteur. Elle impose que le consentement soit modélisé comme une
**association entre un citoyen, un service et une liste de champs** — donc comme
une entité à part entière, décision reprise au § 3.6.

### 3.4.3 La contrepartie assumée : les attributs essentiels

Le § 2.6.3 a posé que le consentement ne peut pas être absolu. La conception en
tire la conséquence.

Certains attributs sont déclarés **essentiels** : sans eux, le service ne peut
pas rendre son office. Un service d'état civil ne peut pas délivrer un acte sans
le nom du demandeur.

Le choix de conception n'est pas de forcer le partage en silence, mais de rendre
la contrainte **visible avant la décision**. Le citoyen sait, au moment où il
consent, quelles données conditionnent le service — et quelles autres il peut
refuser sans conséquence.

L'alternative — laisser refuser puis échouer — produirait un compte inexploitable
et un usager sans explication. Le chapitre 4 rapporte que cette situation s'est
effectivement produite avant correction.

### 3.4.4 La traçabilité comme droit

Le consentement porte sur l'autorisation ; la traçabilité porte sur le **contrôle
de son respect**. Sans la seconde, la première est invérifiable.

Deux exigences de conception en découlent : le journal est **en insertion seule**
— un registre modifiable ne prouve rien — et il est **consultable par le
citoyen**, non seulement par l'administration. Un journal qui ne sert qu'à
l'exploitant est un outil de supervision ; un journal ouvert à la personne
concernée est une garantie.

---

## 3.5 L'architecture logicielle

### 3.5.1 Le découpage retenu

![Figure 3.3 — Architecture logicielle en couches](figures/figure-3-3-architecture.png)

Le système est découpé en **services autonomes**, selon une règle unique :
*chaque service correspond à une responsabilité qui évolue à son propre rythme et
qui, dans un déploiement réel, relèverait d'une autorité distincte.*

**Tableau 3.6 — Responsabilités**

| Service | Responsabilité |
|---|---|
| Passerelle | point d'entrée unique, routage, limitation de débit |
| Identité | authentification, consentements, attestations |
| Demandes | dossiers, documents, assistance |
| Notification | messages au citoyen |

L'alternative — une application unique — aurait été plus simple à écrire. Elle a
été écartée pour une raison qui s'est vérifiée à l'usage : l'intégration des
composants externes a exigé de reconstruire le service d'identité des dizaines de
fois, et le découpage a permis de le faire **sans interrompre** les autres.

### 3.5.2 La passerelle unique

Un seul point d'entrée est exposé ; les services ne sont jamais joignables
directement. Ce choix réduit la surface d'attaque et centralise les politiques
transversales — partage des ressources, limitation de débit — au lieu de les
dupliquer.

### 3.5.3 Le positionnement des composants externes

Les composants de l'écosystème MOSIP ne sont **pas intégrés dans** la plateforme :
ils lui sont **externes**, et le dialogue passe par des protocoles normalisés.

**Tableau 3.7 — Composants externes et rôle**

| Composant | Rôle dans la conception |
|---|---|
| Registre d'identité | source d'autorité |
| Service d'authentification | fournisseur d'identité OpenID Connect |
| Portefeuille | détenteur des attestations |
| Vérificateur | contrôle des attestations |

Cette externalité est une décision et non une contrainte. Elle garantit que la
plateforme reste **remplaçable de part et d'autre** : un autre fournisseur
d'identité conforme pourrait se substituer, et un autre portefeuille conforme
pourrait recevoir les attestations. C'est la traduction concrète du besoin BNF3.

---

## 3.6 Le modèle de données

![Figure 3.4 — Modèle conceptuel de données](figures/figure-3-4-modele-donnees.png)

### 3.6.1 Vue d'ensemble

**Tableau 3.8 — Entités du modèle**

| Entité | Rôle |
|---|---|
| Citoyen | identité de l'usager |
| Utilisateur | agent ou administrateur |
| Type de service | catalogue des démarches |
| Demande | dossier déposé |
| Historique de demande | changements d'état |
| Document final | pièce produite |
| Pré-inscription | enrôlement avant identité complète |
| Attestation vérifiable | preuve détenue par le citoyen |
| Consentement | autorisation par service et par champ |
| Historique d'accès | journal des consultations |

### 3.6.2 Trois décisions structurantes

**Le consentement est une entité, non un attribut.** Un indicateur booléen sur la
fiche du citoyen n'aurait pas permis d'exprimer « j'autorise ce ministère à voir
mon nom mais pas ma date de naissance ». L'entité associe un citoyen, un service
et une **liste de champs autorisés**. C'est cette structure qui rend possible la
granularité du § 3.4.2 — la conception du consentement et celle des données sont
ici une seule et même décision.

**Le journal d'accès est en insertion seule.** Aucune opération de modification
n'est prévue sur cette entité. La contrainte est portée par le modèle, non par la
discipline du programmeur.

**Les attestations sont dissociées de l'identité.** Un citoyen possède une
identité mais peut détenir **plusieurs** attestations, de formats différents et
de durées de vie différentes. Confondre les deux aurait interdit d'émettre une
nouvelle attestation sans toucher à l'identité — et aurait trahi le modèle W3C,
où la preuve et ce qu'elle prouve sont distincts.

Le schéma est construit par **migrations successives**, de sorte que
l'environnement soit reconstructible à l'identique — exigence BNF7.

---

## 3.7 Sécurité par conception

Cinq principes ont guidé les décisions, énoncés ici parce qu'ils se retrouvent
dans plusieurs choix apparemment indépendants.

**Aucun secret partagé.** L'authentification entre systèmes repose sur la
signature asymétrique : la clé privée ne circule jamais.

**Moindre divulgation.** Un service reçoit ce dont il a besoin, et rien de plus —
d'où le pseudonyme sectoriel plutôt que l'identifiant national.

**Vérifiable n'est pas lisible.** Un document doit pouvoir être authentifié sans
que son contenu soit exposé. Ce principe, énoncé ici, corrige une confusion
courante dont le chapitre 4 rapporte qu'elle avait d'abord été commise.

**Contrôle avant traitement.** Une vérification qui s'exécute après coup ne
protège rien.

**Le journal est une preuve.** Il n'est donc ni modifiable, ni réservé à
l'exploitant.

---

## 3.8 Synthèse

La conception se résume à quatre décisions.

**Un modèle d'identité hybride** — ancrage centralisé, usage décentralisé — qui
donne à l'État l'autorité et au citoyen la maîtrise de l'usage, avec une réserve
explicite sur la détention des clés.

**Un consentement contraignant**, à trois granularités, tempéré par des attributs
essentiels rendus visibles avant la décision, et contrôlé par un journal ouvert
au citoyen.

**Une architecture en services autonomes** derrière une passerelle unique, où les
composants de l'écosystème d'identité restent externes et donc remplaçables.

**Un modèle de données** où le consentement et la traçabilité sont des entités de
plein droit, parce qu'un droit qui n'a pas de structure propre n'a pas
d'existence.

Le chapitre suivant expose la réalisation de cette conception — et, aussi
souvent, ce que la réalisation a appris à la conception.

<!--PAGEBREAK-->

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

<!--PAGEBREAK-->

# CHAPITRE 5 — VALIDATION, CONFRONTATION ET RÉSULTATS

Les chapitres précédents ont décrit une plateforme : son architecture, ses choix
de conception, sa réalisation. Ce chapitre pose une question différente, et plus
exigeante : **comment savoir qu'elle fonctionne réellement ?**

La réponse n'allait pas de soi. Une plateforme d'identité manipule des preuves
cryptographiques dont la validité ne se constate pas à l'œil. Un credential
s'affiche à l'écran qu'il soit authentique ou falsifié ; une signature invalide
ne se voit pas ; un contrôle de sécurité désactivé se remarque d'autant moins
qu'il laisse tout passer. Il fallait donc une démarche de validation capable de
distinguer ce qui fonctionne de ce qui **paraît** fonctionner.

Ce chapitre rend compte de cette démarche et de ses résultats. Il expose la
stratégie retenue (§ 5.1), la validation du parcours d'authentification
(§ 5.2) puis du service d'identité souveraine (§ 5.3), la confrontation aux
logiciels de l'écosystème MOSIP (§ 5.4), les défauts que ces travaux ont mis au
jour (§ 5.5), la discussion qu'ils appellent (§ 5.6), et enfin le bilan
(§ 5.7).

---

## 5.1 La stratégie de validation

### 5.1.1 Pourquoi la démonstration ne suffit pas

La forme la plus répandue de validation, dans un travail de ce type, est la
démonstration commentée : on parcourt l'application, on capture les écrans, on
montre que le résultat attendu apparaît. Cette approche a un mérite — elle
atteste que le parcours nominal aboutit — et deux faiblesses que j'ai éprouvées.

La première est qu'elle **ne dit rien des mécanismes**. Voir une session s'ouvrir
ne renseigne ni sur les échanges qui l'ont produite, ni sur les vérifications
effectuées, ni sur ce qui a été transmis. Or c'est précisément là que se joue la
valeur d'un système d'identité.

La seconde, plus grave, est qu'elle **n'éprouve que le succès**. Elle ne dit rien
de ce qui se produit lorsqu'un document est falsifié, lorsqu'un jeton est expiré,
lorsqu'un identifiant ne correspond pas. Un système peut réussir tous ses cas
nominaux et échouer à sa fonction : je le montrerai au § 5.5.1.

### 5.1.2 Trois niveaux de validation

J'ai donc articulé la validation à trois niveaux, du plus interne au plus
externe.

**Le niveau protocolaire** rejoue les échanges par appels d'interfaces de
programmation, sans navigateur, en affichant requêtes et réponses réelles. Il
répond à la question : *les mécanismes annoncés sont-ils bien ceux qui
s'exécutent ?*

**Le niveau cryptographique** éprouve le service d'identité souveraine sur ses
propriétés attendues — stabilité des identifiants, validité des signatures — et
surtout sur sa capacité à **rejeter** ce qui doit l'être.

**Le niveau interopérable** confronte la production de ma plateforme à des
logiciels tiers que je n'ai pas écrits. C'est le seul niveau qui échappe à ma
propre interprétation des normes.

Ce dernier niveau mérite d'être souligné. Aux deux premiers, je suis à la fois
l'auteur du système et celui de son contrôle : si je me trompe sur
l'interprétation d'une spécification, mon vérificateur reproduira mon erreur. La
confrontation à un tiers est le seul moyen de sortir de cette circularité.

### 5.1.3 Les bancs de test

Trois programmes rejouables ont été écrits à cet effet, réunis dans le
répertoire `tests/` du projet.

| Banc | Objet | Nature |
|---|---|---|
| `flux-esignet.py` | parcours OpenID Connect complet, huit appels | protocolaire |
| `tests-veramo.js` | identifiants, émission, vérification, falsification | cryptographique |
| `diagnostic.js` | couverture de la signature, champ par champ | cryptographique |

Leur caractère **rejouable** n'est pas accessoire : il permet de vérifier une
correction, de constater une régression, et de refaire la démonstration devant un
tiers sans dépendre d'un enchaînement manuel.

---

## 5.2 Validation du parcours d'authentification

### 5.2.1 Le protocole éprouvé par appels d'interfaces

Le premier banc conduit un citoyen de l'ouverture de transaction jusqu'à
l'identité vérifiée, auprès du service MOSIP e-Signet, **sans navigateur**. Huit
appels successifs suffisent (tableau 5.1).

**Tableau 5.1 — Le parcours OpenID Connect, éprouvé par API**

| # | Point d'entrée | Objet | Résultat |
|---|---|---|---|
| 1 | `/actuator/health` | disponibilité | `UP` |
| 2 | `/.well-known/openid-configuration` | découverte | 200 |
| 3 | `/authorization/v2/oauth-details` | ouverture de transaction | 200 |
| 4 | `/authorization/send-otp` | envoi du code | 200 |
| 5 | `/authorization/v2/authenticate` | validation du code | 200 |
| 6 | `/authorization/auth-code` | consentement et code | 200 |
| 7 | `/oauth/v2/token` | échange contre un jeton | 200 |
| 8 | `/oidc/userinfo` | identité vérifiée | 200 |

### 5.2.2 Ce que chaque étape révèle

L'exercice a une vertu pédagogique que la démonstration à l'écran n'a pas : il
oblige à comprendre chaque mécanisme, puisqu'il faut le reproduire.

**L'ouverture de transaction** révèle que le service reconnaît mon guichet par
son nom et son logo, qu'il affichera au citoyen. Ce n'est pas une coquetterie :
c'est la première défense contre l'hameçonnage, un site frauduleux ne pouvant
être enregistré comme client auprès de l'État.

**La liaison des appels** se fait par une empreinte SHA-256 de la réponse
précédente, transmise en en-tête. Omettre cette empreinte fait échouer l'appel
suivant sur un laconique `invalid_request`. Il s'agit d'une protection contre la
substitution de transaction : on ne peut pas poursuivre un parcours avec les
paramètres d'un autre.

**L'assertion cliente** authentifie ma plateforme par signature asymétrique —
`private_key_jwt`, seule méthode que ce service accepte. Chaque champ y a une
fonction : l'audience empêche de présenter l'assertion ailleurs, la durée de vie
de cinq minutes limite la fenêtre d'exploitation d'une interception, et
l'identifiant unique `jti` interdit le rejeu.

**Le `state` et le `nonce`** reviennent inchangés, protégeant respectivement
contre la falsification de requête et contre le rejeu de jeton.

### 5.2.3 Ce que la validation révèle du modèle d'identité

La dernière étape a produit le résultat le plus important de cette section.
L'identité vérifiée revient ainsi :

```json
{
  "name": "Amadou Oury BAH",
  "phone_number": "+224622670472",
  "email": "amadou.bah@guichet.gn",
  "sub": "2v6yfkNHPgZFYUQpUKVeL3koZn8e9-En8OLx0PK52Qg"
}
```

**L'UIN `96944662741625` n'y figure pas.** Le service ne communique jamais
l'identifiant national au client : il renvoie un pseudonyme.

J'ai d'abord supposé ce pseudonyme propre à chaque application. Une expérience
ultérieure, conduite en enregistrant un second puis un troisième client, a
montré qu'il n'en est rien (tableau 5.2).

**Tableau 5.2 — Granularité du pseudonyme**

| Client | Partenaire déclaré | Pseudonyme obtenu |
|---|---|---|
| `guichet-unique-gn` | `mock-relying-party-id` | `2v6yfkNHPgZF…` |
| `mimoto-guichet-gn` | `mock-relying-party-id` | `2v6yfkNHPgZF…` — identique |
| `test-autre-partenaire` | `un-autre-partenaire` | `7cY2_coIFoyy…` — différent |

Le pseudonyme est donc calculé par **partenaire**, non par application — ce que
confirme la découverte du service, qui annonce `subject_types_supported:
["pairwise"]`.

Cette granularité est la bonne. Ce qu'il s'agit d'empêcher est le recoupement
des fichiers **entre administrations**, non entre deux services d'une même
administration, qui partagent de toute façon leurs données. C'est l'application
concrète du principe de minimisation, et une propriété que mon service simulé ne
pouvait pas faire apparaître, puisqu'il divulguait l'UIN sans réserve.

> Je consigne cette correction plutôt que de la masquer : mon affirmation
> initiale reposait sur une déduction, non sur une mesure.

---

## 5.3 Validation de l'identité souveraine

### 5.3.1 Stabilité et unicité des identifiants

Deux propriétés conditionnent l'usage d'un identifiant décentralisé : un citoyen
doit **retrouver le même** à chaque connexion, et deux citoyens doivent en avoir
de **différents**. Le banc les vérifie explicitement — appel répété pour un même
UIN, puis comparaison avec un autre citoyen. Les deux propriétés sont établies.

Cette stabilité provient d'une dérivation déterministe à partir d'une graine
serveur et de l'UIN. Elle évite de conserver une clé privée par citoyen, au prix
d'un modèle où l'État détient les clés — choix cohérent avec une identité
nationale, et que je discute au chapitre 3.

### 5.3.2 Un émetteur, deux noms

L'autorité émettrice dispose de deux identifiants pour une seule et même clé :
un `did:key`, auto-contenu, et un `did:web` adossé au domaine de l'État. Le banc
vérifie que la clé publiée sur le domaine correspond bien à celle de l'émetteur.

Le passage de l'un à l'autre est un choix de gouvernance plus que de technique.
Avec `did:key`, la clé se prouve elle-même mais ne dit pas **qui** elle
représente. Avec `did:web`, la confiance découle du contrôle d'un nom de
domaine — sémantique juste pour un État, dont le domaine gouvernemental
matérialise l'autorité.

### 5.3.3 Émission et vérification

Les credentials sont émis dans deux formats — JWT pour l'usage interne, JSON-LD
pour l'interopérabilité — portant la signature de la même clé Ed25519. Les deux
sont vérifiés positivement.

Cette vérification est **purement cryptographique** : elle contrôle une signature
contre une clé publique, sans consulter la base de données. C'est ce qui
distingue une preuve d'une simple affirmation, et ce qui rend la vérification
possible par un tiers.

---

## 5.4 La confrontation à l'écosystème MOSIP

### 5.4.1 Le principe

Les deux sections précédentes valident le système **par lui-même**. Elles ne
peuvent pas détecter une erreur d'interprétation des normes, puisque l'émetteur
et le vérificateur partagent alors la même erreur.

J'ai donc déployé deux logiciels officiels de MOSIP et confronté ma production à
la leur.

![Figure 5.1 — Comparaison avec l'architecture de référence MOSIP](figures/figure-5-1-comparaison-mosip.png)

### 5.4.2 Vérification par Inji Verify

**Inji Verify** est l'outil de vérification de credentials de l'écosystème MOSIP.
Un credential émis par ma plateforme, exporté par le citoyen depuis son
portefeuille, lui a été soumis :

```json
{
  "allChecksSuccessful": true,
  "schemaAndSignatureCheck": { "valid": true, "error": null },
  "expiryCheck": { "valid": true },
  "claims": { "familyName": "BAH", "givenName": "Amadou Oury",
              "nationality": "Guinéenne", "uin": "96944662741625" }
}
```

Aucune liaison n'existe entre les deux systèmes : le vérificateur n'a consulté
que le document DID et le contexte publiés sur le domaine de l'État. C'est le
modèle de confiance décentralisé dans son principe même.

Le même credential, falsifié, est **rejeté** — j'y reviens au § 5.5.1.

### 5.4.3 Délivrance au portefeuille Inji Web

La vérification établit qu'un tiers peut contrôler mes credentials. Restait le
troisième rôle du modèle W3C, celui de **détenteur**, alors tenu par un simple
fichier.

**Inji Web** est le portefeuille en navigateur de l'écosystème MOSIP. Il n'accepte
pas qu'on lui remette un fichier : il ne connaît qu'un moyen d'obtenir un
credential, le télécharger auprès d'un émetteur selon le protocole
**OpenID4VCI**. Ma plateforme a donc dû devenir un émetteur au sens de ce
protocole : publier des métadonnées, et exposer un point de délivrance vérifiant
un jeton d'accès et une preuve de possession de clé.

Le parcours complet a été validé : le citoyen choisit « Guichet Unique —
République de Guinée » dans la liste des émetteurs, s'authentifie par e-Signet,
et reçoit son attestation.

Un mécanisme mérite d'être relevé. Le portefeuille signe un jeton avec **sa
propre clé** et en transmet la partie publique ; ma plateforme en dérive un
identifiant `did:jwk` qui devient le sujet du credential. C'est cette liaison qui
attache le credential à **ce** portefeuille : sans elle, un credential intercepté
pourrait être présenté par n'importe qui.

### 5.4.4 Bilan de la confrontation

**Tableau 5.3 — Les trois rôles du modèle W3C**

| Rôle | Composant | Origine |
|---|---|---|
| Émetteur | ma plateforme (Veramo) | travail personnel |
| Détenteur | **Inji Web** | logiciel MOSIP |
| Vérificateur | **Inji Verify** | logiciel MOSIP |

À quoi s'ajoute **e-Signet** pour l'authentification. Trois composants MOSIP
officiels encadrent donc une plateforme qui, elle, reste la mienne.

La figure 5.2 donne du même dispositif la vue dynamique que le tableau ne porte
pas : les flux, et surtout ce qui les caractérise.

![Figure 5.2 — Les trois rôles du modèle W3C, tels que réalisés](figures/figure-5-2-trois-roles.png)

Deux propriétés y sont lisibles d'un regard.

**L'identifiant national ne circule pas.** À l'étape 1, le registre ne délivre
qu'un pseudonyme sectoriel. La plateforme atteste une identité qu'elle ne connaît
pas sous son numéro national.

**Le vérificateur ne contacte jamais l'émetteur.** À l'étape 4, il résout
`did:web:gudustech.com`, y récupère la clé publique et contrôle la signature. Le
trait n'existe pas entre le vérificateur et l'émetteur, et c'est précisément ce
qui fonde le modèle : l'État n'apprend pas à qui le citoyen montre son
attestation.

Cette seconde propriété est celle qui distingue le dispositif d'une simple API de
vérification. Un service qui répondrait « cette attestation est-elle valide ? »
saurait, par construction, qui interroge et à quel sujet.

---

## 5.5 Les défauts révélés

Cette section rend compte de ce que les tests ont trouvé. C'est, à mes yeux, la
partie la plus instructive de ce travail.

### 5.5.1 Une faille de couverture de signature

**Le constat.** Le banc cryptographique comporte un test qui altère un credential
authentique et vérifie qu'il est rejeté. Le résultat initial fut le suivant : un
credential dont le nom du porteur avait été remplacé par un autre était déclaré
**valide**.

Soumis à Inji Verify, le même document falsifié obtenait
`allChecksSuccessful: true`, et l'outil affichait les valeurs falsifiées comme
authentiques. **Deux implémentations indépendantes partageaient le même angle
mort.**

**Le diagnostic.** Un troisième banc altère chaque champ séparément (tableau 5.4).

**Tableau 5.4 — Couverture de la signature, avant correction**

| Champ altéré | Réaction |
|---|---|
| `credentialSubject.familyName` | **accepté** |
| `credentialSubject.uin` | **accepté** |
| `credentialSubject.id` | rejeté |
| `issuanceDate` | rejeté |
| `issuer` | rejeté |
| Signature tronquée | rejeté |

Seuls les termes définis dans **mon propre** vocabulaire passaient ; ceux du
vocabulaire W3C standard étaient protégés.

**La cause.** Elle n'est pas cryptographique. La signature était parfaitement
authentique : elle ne couvrait simplement pas ces champs.

J'avais défini mon vocabulaire dans un contexte JSON-LD attaché au **type** du
credential. Or un tel contexte ne s'applique qu'au nœud portant ce type — le
credential — et **non à son sujet**. Les attributs du citoyen étaient donc des
termes inconnus, et la canonicalisation JSON-LD **écarte silencieusement** ce
qu'elle ne sait pas interpréter. Ils ne faisaient pas partie du graphe signé.

Le mot important est *silencieusement* : aucun avertissement, ni à l'émission ni
à la vérification.

**La correction et sa validation.** Les termes ont été définis à la racine du
contexte. Les six altérations sont désormais rejetées, contre quatre auparavant,
et Inji Verify refuse le document falsifié avec
`ERR_SIGNATURE_VERIFICATION_FAILED`.

**La portée.** Ce défaut illustre qu'**un système peut être cryptographiquement
correct et fonctionnellement faux**. La clé était authentique, l'algorithme
éprouvé, la signature valide — et l'on pouvait changer le nom du porteur sans
être détecté. Aucune démonstration à l'écran n'aurait pu le révéler : elle
fonctionnait aussi bien avant qu'après la correction.

### 5.5.2 Un défaut de configuration dans e-Signet

Au cours des travaux, le parcours de connexion a cessé de fonctionner sans
qu'aucune ligne de mon code ait changé : toute demande d'autorisation renvoyait
« Forbidden ».

Le diagnostic a établi que l'interface d'e-Signet transmet la valeur d'un cookie
comme jeton anti-CSRF, tandis que son propre service en attend un autre, délivré
par un point d'entrée que l'interface n'appelle jamais. La liste des chemins
dispensés de ce contrôle omet précisément celui du parcours d'autorisation, alors
qu'elle en dispense plusieurs autres.

Le défaut relève donc du produit, non de ma configuration. Il a été contourné par
une variable d'environnement — avec la réserve que ce contournement affaiblit une
protection et ne saurait être transposé en production.

### 5.5.3 Les incompatibilités d'interopérabilité

L'intégration des composants MOSIP a fait apparaître neuf incompatibilités entre
systèmes pourtant conformes aux mêmes normes (tableau 5.5).

**Tableau 5.5 — Incompatibilités rencontrées et leur nature**

| # | Incompatibilité | Nature |
|---|---|---|
| 1 | Audience de l'assertion : adresse réseau contre adresse d'identité | ambiguïté de déploiement |
| 2 | Émetteur refusé sous forme d'objet, accepté en chaîne | choix laissé ouvert par la norme |
| 3 | Clé publiée en base58, seul le PEM étant lu pour ce type | choix laissé ouvert |
| 4 | Métadonnées cherchées à l'emplacement RFC 8414, non publié | normes concurrentes |
| 5 | Champ requis d'un côté, facultatif de l'autre | normes concurrentes |
| 6 | Point d'autorisation annoncé sur le port du service | adresse valide pour un conteneur, non pour un navigateur |
| 7 | Point de jeton annoncé sur `localhost` | l'inverse du précédent |
| 8 | Jeton de credential refusé par le point d'entrée de profil | périmètre inadapté |
| 9 | Clés publiques servies sous un chemin différent de l'annoncé | incohérence interne |

Aucune ne provient d'une erreur de programmation. Toutes proviennent d'espaces
que les normes laissent ouverts, ou de divergences entre normes voisines.

---

## 5.6 Discussion : conformité et interopérabilité

### 5.6.1 Ce que les standards laissent ouvert

Le tableau 5.5 appelle une conclusion qui dépasse le cadre de ce projet.

Mes credentials étaient conformes au modèle W3C et validés par ma propre
implémentation. Ils ont pourtant été refusés à plusieurs reprises par les outils
de MOSIP, sur des points où la norme laisse le choix : un émetteur peut être une
chaîne ou un objet, une clé publique peut être représentée de quatre manières,
des métadonnées peuvent être publiées selon deux spécifications voisines.

Chacune de ces libertés est raisonnable prise isolément. Leur accumulation crée
un espace dans lequel deux implémentations conformes peuvent ne jamais se
rencontrer.

D'où l'énoncé que je retiens de ce travail :

> **La conformité à un standard ne garantit pas l'interopérabilité.**

Ce n'est pas une critique des normes, ni des implémentations. C'est une propriété
structurelle qu'un projet d'identité numérique doit intégrer à sa conception :
prévoir du temps de confrontation, et ne jamais tenir l'interopérabilité pour
acquise sur la seule foi d'une déclaration de conformité.

### 5.6.2 Le rôle du test négatif

Un second enseignement, de méthode celui-là, traverse ce chapitre.

La faille de couverture de signature (§ 5.5.1) n'a été trouvée que par un test
qui **cherchait un échec**. Tous les cas nominaux passaient, avant comme après la
correction.

Le corollaire vaut également, et j'en ai fait les frais. Diagnostiquant un refus
d'assertion, j'ai testé quatre valeurs d'audience avec un code volontairement
invalide ; toutes semblaient acceptées, et j'en ai conclu à tort que l'audience
n'était pas en cause. Elle l'était : avec un code invalide, le service s'arrête
**avant** la vérification que je prétendais éprouver.

> Un test qui n'échoue pas ne prouve rien s'il n'atteint jamais le code qu'il
> cherche à mettre en défaut. Il faut vérifier **quelle** partie du système
> répond, non seulement **qu'elle** répond.

### 5.6.3 Portée et limites de ces enseignements

Ces conclusions valent pour ce qu'elles sont : l'observation d'un cas, sur une
version donnée de logiciels donnés, dans un déploiement local. Elles ne
constituent ni une évaluation de MOSIP, ni un audit de sécurité.

Plusieurs des difficultés rencontrées — la distinction entre adresse réseau et
adresse d'identité, notamment — sont propres à un déploiement conteneurisé sur
une machine unique et disparaîtraient dans une installation où chaque service
porte un nom de domaine.

---

## 5.7 Bilan

### 5.7.1 Les objectifs de validation atteints

**Tableau 5.6 — Synthèse de la validation**

| Élément validé | Moyen | Résultat |
|---|---|---|
| Parcours d'authentification MOSIP | 8 appels d'API | complet |
| Stabilité et unicité des identifiants | banc cryptographique | établies |
| Émission dans deux formats | banc cryptographique | conforme |
| Résistance à la falsification | 6 altérations | toutes rejetées |
| Vérification par un tiers | Inji Verify | positive |
| Rejet d'un faux par un tiers | Inji Verify | positif |
| Délivrance à un portefeuille tiers | Inji Web | aboutie |
| Traçabilité des accès | base de données | vérifiée |

### 5.7.2 Les limites de cette validation

Quatre réserves doivent être formulées.

**Le registre n'est pas à l'échelle nationale.** Il a d'abord été celui que
fournit MOSIP, puis il a été remplacé par un registre écrit pour ce travail,
décrit au § 4.11 : l'enrôlement y repose sur une biométrie réellement capturée et
comparée, et e-Signet l'interroge sans distinguer la substitution. Ce qui n'est
pas démontré demeure toutefois considérable — ni la tenue à l'échelle d'une
population, ni la précision d'un système certifié, ni les procédures d'état civil
qui entourent un enrôlement réel.

**La signature du jeton d'identité n'est pas vérifiée** dans le parcours de
connexion : le document est décodé sans contrôle de sa signature contre les clés
du service. Acceptable sur un réseau local, c'est le premier point à corriger
avant toute mise en production.

**La détection d'usurpation ne résiste pas à tout.** L'analyse d'une image
isolée arrête un tirage papier, non un écran de qualité ; la vérification par
mouvement imposé arrête une image figée, non une vidéo rejouée. Seule une capture
en profondeur ou en infrarouge répondrait sérieusement, et le matériel disponible
ne le permet pas.

**Ces travaux ne constituent pas un audit de sécurité.** Ils portent sur le
chemin nominal et sur un ensemble limité de falsifications ; ils ne comportent ni
test de charge, ni analyse des conditions de concurrence, ni revue des
dépendances.

### 5.7.3 Conclusion du chapitre

La validation conduite dépasse la vérification du bon fonctionnement. Elle a
transformé le prototype sur trois plans.

Elle a **corrigé un défaut de sécurité réel**, invisible à l'usage et invisible à
deux vérificateurs indépendants.

Elle a **établi l'interopérabilité par la preuve** : les credentials de la
plateforme sont vérifiés et téléchargés par des logiciels officiels de MOSIP, sans
liaison privilégiée entre eux.

Elle a enfin **produit un enseignement transposable**, sur l'écart entre
conformité et interopérabilité, et sur la nécessité d'éprouver les échecs autant
que les succès.

C'est cette confrontation à des systèmes que je n'avais pas écrits — bien plus
que l'écriture de la plateforme elle-même — qui donne à ce travail sa valeur de
démonstration.

<!--PAGEBREAK-->

# CONCLUSION GÉNÉRALE

Ce travail est parti d'une question simple à énoncer et difficile à traiter :
**comment rassembler les services publics d'un État sans rassembler, du même
mouvement, le pouvoir sur les citoyens qui les utilisent ?**

Le guichet unique améliore la vie administrative, mais il crée un point où
l'existence d'une personne devient lisible d'un seul regard. L'identité numérique
est la condition de cette intégration ; elle en est aussi le risque. Le mémoire a
cherché à savoir si l'on pouvait obtenir la première sans consentir au second.

---

## 1. Le travail accompli

La réponse proposée tient en une formule : **ancrer l'identité de façon
centralisée, et permettre qu'elle soit utilisée de façon décentralisée.**

L'État conserve ce qui fonde son rôle — l'autorité d'attester qui est qui. Le
citoyen reçoit ce que le modèle centralisé lui refusait — la maîtrise de l'usage
de cette attestation, et la possibilité d'en prouver la validité à un tiers sans
que l'État apprenne à qui il la montre.

Cette proposition a été **réalisée**, non seulement décrite. La plateforme
développée réunit cinq services administratifs relevant de cinq ministères,
quatre parcours d'authentification, une identité souveraine reposant sur une
cryptographie réelle, un consentement à trois niveaux de granularité, un journal
d'accès consultable par le citoyen, un portefeuille et un assistant documentaire —
soit environ **9 100 lignes** de code hors bibliothèques.

Elle a surtout été **confrontée** : les composants officiels de l'écosystème
MOSIP ont été déployés localement, et la plateforme mise en dialogue avec eux.
Trois d'entre eux ont validé le travail sans qu'aucune liaison privilégiée ne les
relie à lui — un service d'authentification national, un vérificateur
d'attestations et un portefeuille tiers.

Enfin, elle a été **éprouvée** par des tests d'interfaces portant autant sur les
échecs attendus que sur les succès.

---

## 2. Les contributions

Trois apports me paraissent devoir être retenus.

### 2.1 Un modèle hybride démontré, non postulé

La littérature présente le plus souvent les modèles centralisé et auto-souverain
comme exclusifs. Ce travail montre qu'ils peuvent occuper **deux étages distincts
d'un même système**, et que cette articulation résout la faiblesse propre à
chacun : l'absence d'autorité du premier, la concentration du pouvoir du second.

La démonstration n'est pas théorique. Le parcours complet — authentification
auprès d'un registre national, délivrance d'une attestation, vérification par un
tiers indépendant — a été exécuté de bout en bout.

### 2.2 Un consentement rendu contraignant

Le consentement est ici une **structure de données et un contrôle d'exécution**,
non une case à cocher. Il porte sur un service et sur des champs, il est consulté
avant chaque traitement, son retrait a un effet immédiat, et son respect est
vérifiable par la personne concernée dans un journal qu'elle peut consulter.

Le mémoire assume aussi la limite de ce principe. Un consentement absolu
produirait des impasses — un service d'état civil ne peut pas délivrer un acte
sans le nom du demandeur. La contrainte est donc rendue **visible avant la
décision**, plutôt que découverte sous forme d'échec.

### 2.3 Un enseignement sur l'écart entre conformité et interopérabilité

C'est, à mon sens, l'apport le plus original — et il n'était pas prévu.

La confrontation à des logiciels que je n'avais pas écrits a révélé des problèmes
qu'aucune démonstration n'aurait montrés. Le plus grave était une **faille de
couverture de signature** : un défaut de déclaration du vocabulaire faisait que
certains attributs, présents dans l'attestation et affichés à l'écran, n'étaient
en réalité **pas couverts par la signature**. Une attestation falsifiée était
acceptée — par ma plateforme comme par un vérificateur officiel indépendant.

Deux enseignements s'en dégagent.

**La conformité aux normes ne garantit pas l'interopérabilité.** Deux
implémentations peuvent être chacune conformes et néanmoins incapables de
dialoguer, lorsque les normes laissent des points ouverts ou lorsque deux
spécifications voisines décrivent le même objet différemment.

**Le test négatif révèle ce que le test positif dissimule.** Un système qui
accepte ce qu'il doit accepter n'a rien prouvé tant qu'on n'a pas vérifié qu'il
refuse ce qu'il doit refuser. La faille décrite plus haut n'a été trouvée que
parce que la validation cherchait des échecs.

---

## 3. Les limites

Un travail dont on ne connaît pas les limites n'est pas achevé. Six doivent être
énoncées.

**Les besoins n'ont pas été recueillis sur le terrain.** Ils procèdent d'une
analyse documentaire. Une enquête auprès d'agents et d'usagers ferait apparaître
des contraintes de procédure que cette méthode ne révèle pas. Le prototype vaut
comme démonstration de faisabilité technique, non comme spécification d'un
système prêt à déployer.

**Le registre d'identité demeure simulé**, un registre national réel n'étant pas
accessible publiquement. La chaîne d'authentification, elle, est réelle.

**Les clés des citoyens sont dérivées côté serveur.** L'État peut donc recalculer
la clé de n'importe quel citoyen. Ce choix est cohérent avec la nature d'une
identité nationale et adapté à un déploiement initial, mais il s'écarte de
l'identité auto-souveraine au sens strict. Il est réversible : le protocole de
délivrance réalisé lie déjà l'attestation à une clé apportée par le portefeuille.

**Certaines concessions de configuration ne doivent pas être transposées.** Pour
faire dialoguer les composants, une protection contre la falsification de requête
a dû être désactivée sur un chemin du service d'authentification. Acceptable sur
un environnement de développement, cette concession est **inacceptable en
production** et doit être levée.

**La signature du jeton d'identité n'est pas vérifiée** dans le parcours de
connexion. C'est le premier point à corriger avant toute mise en service.

**Ce travail n'est pas un audit de sécurité.** Il ne comporte ni test de charge,
ni analyse des conditions de concurrence, ni revue des dépendances, et le
déploiement s'est fait sur une seule machine.

---

## 4. Les perspectives

### 4.1 À court terme

Corriger les points énumérés au § 3 : vérification de la signature du jeton
d'identité, rétablissement de la protection désactivée, et durcissement de la
configuration.

Conduire un **recueil de besoins auprès d'agents des ministères concernés**, afin
de confronter la conception aux procédures réelles.

### 4.2 À moyen terme

**Confier la clé au citoyen.** Faire naître la clé dans le portefeuille du
citoyen plutôt que de la dériver côté serveur — avec la question, alors centrale,
des procédures de récupération.

**Adopter la divulgation sélective.** Les formats permettant de ne révéler qu'un
attribut — prouver la majorité sans révéler la date de naissance — prolongeraient
naturellement la logique du consentement défendue ici.

**Implémenter la présentation vérifiable.** Le mémoire a réalisé la délivrance
d'attestations ; le protocole symétrique de présentation reste à mettre en œuvre
pour clore le cycle complet.

### 4.3 À plus long terme

**La révocation.** Une attestation délivrée doit pouvoir être retirée — décès,
changement d'état civil, fraude. C'est une question difficile, car les mécanismes
de révocation tendent à réintroduire l'interrogation de l'émetteur que le modèle
cherchait précisément à supprimer.

**La reconnaissance transfrontalière.** Une attestation nationale n'a de valeur
au-delà des frontières que si d'autres États acceptent d'en reconnaître
l'émetteur. C'est une question juridique et diplomatique autant que technique.

**L'accessibilité réelle.** Un système d'identité numérique qui suppose un
téléphone récent et une connexion stable exclut ceux qu'il devrait d'abord
servir. Les modes dégradés — hors ligne, guichet assisté — ne sont pas un
supplément : ils conditionnent le caractère universel du dispositif.

---

## 5. Mot de la fin

Ce mémoire aura finalement moins porté sur l'écriture d'une plateforme que sur sa
**confrontation à des systèmes que je n'avais pas écrits**.

C'est cette confrontation qui a révélé la faille, mis au jour les incompatibilités
entre spécifications voisines, et transformé une démonstration en preuve. Elle
suggère une conclusion qui dépasse le cas traité : dans les projets d'identité
numérique, **l'intégration n'est pas la dernière étape du travail — elle en est la
partie difficile**, et celle que l'on sous-estime.

Reste l'essentiel, qui n'est pas technique. Un système d'identité numérique
n'échoue pas seulement lorsqu'il est vulnérable : il échoue aussi lorsqu'il
fonctionne parfaitement au service de quelques-uns et contre le plus grand nombre.
Ce qui décide de sa valeur n'est pas la solidité de sa cryptographie, mais la
réponse à une question plus ancienne — **qui garde la maîtrise, et qui doit
demander la permission**.

C'est à cette question que ce travail a tenté d'apporter, sur un cas précis, un
début de réponse vérifiable.

<!--PAGEBREAK-->

# BIBLIOGRAPHIE

Les références sont appelées dans le texte par leur numéro entre crochets,
par exemple [1]. Date de consultation des ressources en ligne : **17 août 2026**.

---

## A. Spécifications et normes

**[1]** W3C, *Decentralized Identifiers (DIDs) v1.0*, W3C Recommendation,
19 juillet 2022. Éditeurs : M. Sporny, A. Guy, M. Sabadello, D. Reed.
https://www.w3.org/TR/did-core/

**[2]** W3C, *Verifiable Credentials Data Model v2.0*, W3C Recommendation,
15 mai 2025. Éditeurs : M. Sporny, T. Thibodeau Jr, I. Herman, G. Cohen,
M. B. Jones. https://www.w3.org/TR/vc-data-model-2.0/

**[3]** W3C, *JSON-LD 1.1: A JSON-based Serialization for Linked Data*,
W3C Recommendation, 16 juillet 2020. Éditeurs : G. Kellogg, P.-A. Champin,
D. Longley. https://www.w3.org/TR/json-ld11/

**[4]** W3C, *RDF Dataset Canonicalization: A Standard RDF Dataset
Canonicalization Algorithm*, W3C Recommendation, 21 mai 2024.
Éditeurs : D. Longley, G. Kellogg, D. Yamamoto. https://www.w3.org/TR/rdf-canon/

**[5]** OpenID Foundation, *OpenID Connect Core 1.0*.
https://openid.net/specs/openid-connect-core-1_0.html

**[6]** OpenID Foundation, *OpenID Connect Discovery 1.0*.
https://openid.net/specs/openid-connect-discovery-1_0.html

**[7]** OpenID Foundation, *OpenID for Verifiable Credential Issuance 1.0*,
spécification finale, 16 septembre 2025. Auteurs : T. Lodderstedt, K. Yasuda,
T. Looker, P. Bastian.
https://openid.net/specs/openid-4-verifiable-credential-issuance-1_0.html

**[8]** OpenID Foundation, *OpenID for Verifiable Presentations 1.0*,
spécification finale, 9 juillet 2025. Auteurs : O. Terbu, T. Lodderstedt,
K. Yasuda, D. Fett, J. Heenan.
https://openid.net/specs/openid-4-verifiable-presentations-1_0.html

**[9]** D. Hardt (dir.), *The OAuth 2.0 Authorization Framework*, IETF RFC 6749,
octobre 2012. https://www.rfc-editor.org/rfc/rfc6749

**[10]** M. Jones, J. Bradley, N. Sakimura, *JSON Web Token (JWT)*,
IETF RFC 7519, mai 2015. https://www.rfc-editor.org/rfc/rfc7519

**[11]** M. Jones, B. Campbell, C. Mortimore, *JSON Web Token (JWT) Profile for
OAuth 2.0 Client Authentication and Authorization Grants*, IETF RFC 7523,
mai 2015. https://www.rfc-editor.org/rfc/rfc7523

**[12]** N. Sakimura, J. Bradley, N. Agarwal, *Proof Key for Code Exchange by
OAuth Public Clients*, IETF RFC 7636, septembre 2015.
https://www.rfc-editor.org/rfc/rfc7636

**[13]** M. Jones, N. Sakimura, J. Bradley, *OAuth 2.0 Authorization Server
Metadata*, IETF RFC 8414, juin 2018. https://www.rfc-editor.org/rfc/rfc8414

**[14]** ISO/IEC, *ISO/IEC 18013-5:2021 — Personal identification —
ISO-compliant driving licence — Part 5: Mobile driving licence (mDL)
application*, 2021.

---

## B. Documentation technique des logiciels utilisés

**[15]** MOSIP, *MOSIP Platform Documentation*. https://docs.mosip.io/

**[16]** MOSIP, *Dépôts de code source*. https://github.com/mosip

**[17]** MOSIP, *Inji — Verifiable Credentialing Stack* (Inji Certify,
Inji Wallet, Inji Web, Inji Verify). https://docs.inji.io/

**[18]** Decentralized Identity Foundation, *Veramo — Performant and modular
APIs for Verifiable Data and SSI*, version 7. https://veramo.io/ ;
https://github.com/decentralized-identity/veramo

---

## C. Textes juridiques

**[19]** République de Guinée, *Loi L/2016/037/AN relative à la cybersécurité et
à la protection des données à caractère personnel*, 2016.
https://anssi.gov.gn/nproject/loi-l037-2016-relative-a-la-cybersecurite-et-la-protection-des-donnees-a-caractere-personnel/

**[20]** Parlement européen et Conseil, *Règlement (UE) 2016/679 relatif à la
protection des personnes physiques à l'égard du traitement des données à
caractère personnel et à la libre circulation de ces données* (RGPD),
27 avril 2016, JO L 119 du 4 mai 2016.
https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX:32016R0679

**[21]** Parlement européen et Conseil, *Règlement (UE) 2018/1724 établissant un
portail numérique unique pour donner accès à des informations, à des procédures
et à des services d'assistance et de résolution de problèmes*, 2 octobre 2018.
https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX:32018R1724

**[22]** République de l'Inde, *The Aadhaar (Targeted Delivery of Financial and
Other Subsidies, Benefits and Services) Act, 2016*, loi n° 18 de 2016.
https://uidai.gov.in/en/about-uidai/legal-framework/

---

## D. Programmes nationaux et institutions

**[23]** Présidence de la République de Guinée, *Programme National de
Recensement Administratif à Vocation d'État Civil (PN-RAVEC)*, lancé en 2024,
opérations de recensement biométrique ouvertes le 15 avril 2025.
https://presidence.gov.gn/

**[24]** Nordic Institute for Interoperability Solutions (NIIS), *X-Road —
open-source data exchange layer*. https://x-road.global/ ;
documentation : https://docs.x-road.global/

**[25]** Unique Identification Authority of India (UIDAI), *About UIDAI*.
https://uidai.gov.in/

**[26]** MOSIP, *The MOSIP Project* — plateforme initiée en 2018 et hébergée par
l'International Institute of Information Technology, Bangalore (IIIT-B).
https://www.mosip.io/mosip_project

---

## E. Article

**[27]** C. ALLEN, *The Path to Self-Sovereign Identity*, 26 avril 2016.
https://www.lifewithalacrity.com/article/the-path-to-self-soverereign-identity/

---

## Annexe — correspondance avec les appels du texte

**Tableau B.1 — Où chaque référence est appelée**

| Emplacement | Objet | Références |
|---|---|---|
| § 1.2.2 | principe *once-only* | [21] |
| § 1.2.3 / § 2.1.1 | Estonie | [24] |
| § 1.2.3 / § 2.1.1 | Inde | [22], [25] |
| § 1.3.3 / § 2.2.1 | origine et gouvernance de MOSIP | [15], [26] |
| § 1.3.4 | cadre juridique guinéen | [19] |
| § 1.3.4 | PN-RAVEC | [23] |
| § 2.2.3 | suite Inji | [17] |
| § 2.3 | modèle auto-souverain | [1], [2], [27] |
| § 2.3.3 | formats d'attestation | [2], [14] |
| § 2.3.4 | canonicalisation JSON-LD | [3], [4] |
| § 2.4.1 | OpenID Connect | [5], [9], [12] |
| § 2.4.2 | OpenID4VCI | [7] |
| § 2.4.3 | OpenID4VP | [8] |
| § 2.4.4 | deux familles de métadonnées | [6], [13] |
| § 2.5.2 | Veramo | [18] |
| § 2.6.1 | consentement, cadre juridique | [19], [20] |
| § 4.3.3 | authentification par `private_key_jwt` | [10], [11] |

---

## Annexe — ce qui reste à sourcer

Deux affirmations du chapitre 1 demeurent sans référence, et je n'ai pas trouvé
de source vérifiable pour les étayer.

**§ 1.1 — le coût du parcours administratif actuel.** Le texte évoque les
déplacements, les files d'attente et les délais sans les chiffrer. Une donnée
serait à chercher auprès de l'**Institut National de la Statistique** de Guinée,
ou dans les indicateurs de gouvernance de la **Banque mondiale**. À défaut, le
passage doit rester qualitatif : mieux vaut une affirmation prudente qu'un chiffre
non sourcé.

**§ 1.2.3 — l'ampleur des programmes étrangers.** Les références [22], [24] et
[25] établissent l'existence et le cadre juridique des programmes estonien et
indien, mais non leurs résultats chiffrés ni le contenu du débat public qu'ils ont
suscité. Une littérature académique existe sur ces deux cas ; elle appelle une
recherche documentaire propre, que ce mémoire n'a pas conduite.

<!--PAGEBREAK-->

# ANNEXES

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
