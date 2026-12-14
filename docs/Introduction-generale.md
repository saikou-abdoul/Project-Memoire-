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

Le **chapitre 2** étudie les technologies d'identité numérique : modèles d'identité nationale,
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
