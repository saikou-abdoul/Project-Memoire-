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

La démarche a procédé en cinq temps : construire à partir d'un service
d'identité simulé, **remplacer** ce simulateur par un registre national à
enrôlement biométrique réel — contrôle de qualité à la capture, déduplication
avec arbitrage humain, filiation —, **confronter** la plateforme aux logiciels
réels de l'écosystème MOSIP, **ouvrir** le guichet à une seconde autorité, la
mairie, enfin **valider** par des tests éprouvant les échecs autant que les
succès.

La plateforme réunit cinq services administratifs dont chacun délivre un
**document cryptographique** : le document que reçoit le citoyen porte
l'attestation signée qui le prouve, et chacun dispose de sa propre position de
révocation, de sorte qu'un permis retiré n'emporte pas un acte de naissance. La
révocation s'appuie sur une liste d'état publiée et signée au format W3C ; elle
est réversible, puisqu'elle ne détruit rien mais publie qu'un document ne vaut
plus. Trois composants MOSIP officiels sont intégrés — e-Signet authentifie, Inji
Web détient, Inji Verify vérifie — auxquels s'ajoute un portefeuille mobile tiers.
La vérification par un tiers contrôle cinq conditions indépendantes : signature,
émetteur reconnu, non-révocation, absence de rejeu, et appartenance de
l'attestation à qui la présente.

L'état civil relevant de la commune et non de l'État, l'acte de naissance est
délivré par une **plateforme distincte, celle de la Mairie de Conakry**, avec sa
base, ses comptes, sa clé de signature et sa propre liste de révocation. Sa base
ne contient aucune personne : l'identité et la filiation sont lues au registre
national, puis n'existent plus que dans l'acte signé. Un agent de l'état civil
instruit, un officier signe, et celui qui a instruit ne peut pas signer. Le
Code civil y est appliqué jusqu'au contrôle de qui peut obtenir l'acte d'autrui
(art. 209), confronté à la filiation inscrite au registre. Le guichet transmet
la demande et vérifie l'acte qu'il reçoit ; il ne signe plus au nom de la
mairie. Les échanges entre les deux autorités sont signés, une clé par sens, et
onze tests d'acceptation, dont la vérification et la révocation par Inji Verify,
valident l'ensemble.

Cette confrontation a révélé douze incompatibilités entre systèmes pourtant
conformes aux mêmes normes, ainsi que **quatre défauts de sécurité réels, dont
trois corrigés** : une signature qui ne couvrait pas les champs qu'elle paraissait
couvrir, invisible à deux vérificateurs indépendants ; une clé privée de l'État
qui se recalculait depuis une graine publiée, ce qui fut établi en la
reconstruisant, puis corrigé par une rotation complète et la réémission des
attestations concernées ; une liste de révocation vérifiée sur sa signature mais
non sur son signataire, défaut apparu en déployant une seconde autorité
émettrice. Le quatrième, laissé ouvert, tient à une connexion biométrique simulée
qui délivre une session sur le seul identifiant national. La seconde autorité en
a révélé d'autres, corrigés à mesure : une copie de portefeuille qui échappait à
la révocation communale, un registre qui ne distinguait pas les droits de ses
postes. Cette confrontation conduit à l'enseignement principal de ce travail : **la conformité à un standard
ne garantit pas l'interopérabilité**.

**Mots-clés :** identité numérique souveraine · MOSIP · guichet unique
administratif · Verifiable Credentials · enrôlement biométrique · état civil ·
OpenID Connect · révocation · interopérabilité · consentement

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

The work proceeded in five stages: building against a simulated identity service;
**replacing** that simulator with a national registry performing real biometric
enrolment — quality control at capture, deduplication with human arbitration,
parentage; **confronting** the platform with the actual software of the MOSIP
ecosystem; **opening** the one-stop portal to a second authority, the town hall;
and finally **validating** it through tests that exercise failures as much as
successes.

The platform brings together five administrative services, each of which issues a
**cryptographic document**: what the citizen receives carries the signed
credential that proves it, and each holds its own revocation position, so that a
withdrawn driving licence does not invalidate a birth certificate. Revocation
relies on a published, signed status list in the W3C format; it is reversible,
since it destroys nothing but publishes that a document no longer holds. Three
official MOSIP components are integrated — e-Signet authenticates, Inji Web
holds, Inji Verify verifies — alongside a third-party mobile wallet. Verification
by a relying party checks five independent conditions: signature, recognised
issuer, non-revocation, absence of replay, and that the credential belongs to
whoever presents it.

Since civil registration falls to the municipality rather than the State, birth
certificates are issued by a **separate platform, that of the Conakry town
hall**, with its own database, accounts, signing key and revocation list. Its
database holds no persons: identity and parentage are read from the national
registry and thereafter exist only in the signed certificate. A civil-registry
clerk examines the file, a registrar signs it, and whoever examined a file may
not sign it. The Civil Code is applied down to the rule on who may obtain another
person's certificate (art. 209), checked against the parentage recorded in the
registry. The one-stop portal forwards the request and verifies the certificate
it receives; it no longer signs on the town hall's behalf. Exchanges between the
two authorities are signed, with one key per direction, and eleven acceptance
tests, including verification and revocation by Inji Verify, validate the whole.

This confrontation revealed twelve incompatibilities between systems that all
comply with the same standards, together with **four genuine security defects,
three of them corrected**: a signature that did not cover the fields it appeared
to cover, invisible to two independent verifiers; the State's private key, which
could be recomputed from a published seed — established by reconstructing it,
then corrected through a full key rotation and the reissuance of the affected
credentials; and a revocation list checked for its signature but not for its
signer, a defect that surfaced only once a second issuing authority was deployed.
The fourth, left open, is a simulated biometric login that grants a session on
the strength of the national identifier alone. The second authority exposed
further defects, corrected along the way: a wallet copy that escaped municipal
revocation, and a registry that did not distinguish the rights of its client
stations. This confrontation leads to the
central finding of this work: **compliance with a standard does not guarantee
interoperability**.

**Keywords:** self-sovereign digital identity · MOSIP · one-stop government
portal · verifiable credentials · biometric enrolment · civil registration ·
OpenID Connect · revocation · interoperability · consent

---

<!--PAGEBREAK-->

# TABLE DES MATIÈRES

<!--TOC-->

*Sous Word : sélectionner tout le document (Ctrl+A ou Cmd+A) puis appuyer sur F9 pour calculer la pagination.*

<!--PAGEBREAK-->

# LISTE DES FIGURES

<!--TOC-FIGURES-->

<!--PAGEBREAK-->

# LISTE DES TABLEAUX

<!--TOC-TABLEAUX-->

<!--PAGEBREAK-->

# LISTE DES ABRÉVIATIONS ET ACRONYMES

| Sigle | Développement | Signification |
|---|---|---|
| API | *Application Programming Interface* | Interface de programmation : l'ensemble des points d'entrée par lesquels deux logiciels échangent |
| CORS | *Cross-Origin Resource Sharing* | Mécanisme par lequel un serveur autorise un navigateur à l'appeler depuis un autre domaine |
| DID | *Decentralized Identifier* | Identifiant décentralisé : une adresse dont le titulaire détient la clé, sans autorité d'enregistrement |
| Ed25519 | — | Algorithme de signature sur la courbe elliptique Edwards 25519, employé pour toutes les signatures de la plateforme |
| HMAC | *Hash-based Message Authentication Code* | Code d'authentification de message fondé sur une fonction de hachage et une clé partagée ; signe les échanges entre le guichet et ses plateformes partenaires (mairie, transport) |
| HTTP / HTTPS | *HyperText Transfer Protocol (Secure)* | Protocole de transfert du Web, dans sa version chiffrée pour le second |
| IEC | *International Electrotechnical Commission* | Commission électrotechnique internationale, coauteur des normes biométriques citées |
| IETF | *Internet Engineering Task Force* | Organisme de normalisation de l'Internet, auteur des RFC |
| ISO | *International Organization for Standardization* | Organisation internationale de normalisation |
| JSON | *JavaScript Object Notation* | Format d'échange de données en texte structuré |
| JSON-LD | *JSON for Linked Data* | Extension de JSON donnant un sens partagé à chaque terme, employée pour les attestations interopérables |
| JWT | *JSON Web Token* | Jeton signé portant des affirmations vérifiables, format de la plupart des attestations émises ici |
| MOSIP | *Modular Open Source Identity Platform* | Plateforme d'identité numérique libre développée par l'IIIT de Bangalore |
| OIDC | *OpenID Connect* | Surcouche d'authentification bâtie sur OAuth 2.0, par laquelle e-Signet authentifie le citoyen |
| OpenID4VCI | *OpenID for Verifiable Credential Issuance* | Protocole d'émission d'une attestation vers le portefeuille du citoyen |
| OpenID4VP | *OpenID for Verifiable Presentations* | Protocole de présentation d'une attestation à un vérificateur tiers |
| OTP | *One-Time Password* | Code à usage unique, transmis au citoyen pour confirmer son identité |
| PKCE | *Proof Key for Code Exchange* | Extension d'OAuth 2.0 empêchant l'interception d'un code d'autorisation |
| PN-RAVEC | Programme National de Recensement Administratif à Vocation d'État Civil | Programme guinéen de recensement biométrique lancé en 2024 |
| QR | *Quick Response* | Code à deux dimensions ; il porte ici l'attestation elle-même, non un lien vers elle |
| RFC | *Request for Comments* | Série de documents normatifs de l'IETF |
| RSA | *Rivest–Shamir–Adleman* | Algorithme de signature à clé publique, employé par e-Signet pour ses jetons |
| SD-JWT | *Selective Disclosure JWT* | Format d'attestation à divulgation partielle, identifié comme perspective et non employé dans ce travail |
| SSI | *Self-Sovereign Identity* | Identité auto-souveraine : modèle où l'individu détient lui-même ses attestations |
| UIDAI | *Unique Identification Authority of India* | Autorité indienne de l'identification, opératrice du système Aadhaar |
| UIN | *Unique Identification Number* | Numéro d'identification unique attribué par le registre national, à quatorze chiffres |
| VC | *Verifiable Credential* | Attestation vérifiable : affirmation signée par un émetteur au sujet d'un détenteur |
| VP | *Verifiable Presentation* | Présentation vérifiable : une ou plusieurs attestations, signées par le détenteur à l'intention d'un vérificateur précis |
| W3C | *World Wide Web Consortium* | Organisme de normalisation du Web, auteur des modèles d'attestation et d'identifiant employés ici |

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
central de la population. Le portail national qui l'expose au citoyen,
*eesti.ee* (figure 1.1) [34], sépare les services par profil — personne physique,
entreprise — plutôt que par ministère, un classement que ce mémoire retient pour
son propre portail (§ 3.5).

![Figure 1.1 — Le portail national estonien eesti.ee](figures/figure-1-1-portail-eesti-ee.jpg)

L'**Inde** a déployé, sous l'autorité de l'UIDAI [25] et dans le cadre fixé par
l'*Aadhaar Act* de 2016 [22], un système d'identité biométrique de très grande
échelle,
qui a permis de rattacher des services publics à un identifiant unique. Ce
programme a également suscité un débat nourri sur la surveillance et la
protection des données, dont ce mémoire tire un enseignement : l'ampleur d'un
système d'identité rend la question du consentement d'autant plus centrale.

Ces deux cas renseignent un modèle d'identité ; ils ne disent rien de ce que
devient, concrètement, un portail de services une fois mis en exploitation. Deux
expériences récentes, consultées en octobre 2026 pour ce mémoire, l'éclairent par
contraste.

Le **Rwanda** a construit **Irembo** [32], lancé en 2015, dont le catalogue
dépasse aujourd'hui largement l'état civil qui l'a fait connaître : filiation et
successions, immigration, foncier, santé, éducation, justice et casier
judiciaire, commerce — jusqu'au permis de conduire et au contrôle technique des
véhicules (figure 1.2), une démarche qui trouve son équivalent dans la troisième
autorité partenaire de ce travail (§ 3.9). Chaque fiche de service affiche son
coût et son délai avant la demande, une transparence que ce mémoire retient pour
la conception du consentement (§ 3.4). La plateforme propose désormais, à côté de
la recherche classique, un assistant conversationnel (« Baza Irembo AI ») —
un rapprochement avec l'assistant documentaire présenté au § 4.9, construit ici
indépendamment et pour un autre usage.

![Figure 1.2 — Un extrait du catalogue de services d'Irembo (Rwanda)](figures/figure-1-2-catalogue-irembo.jpg)

Le **Sénégal** a engagé une démarche comparable sous le nom **e-Sénégal** [33].
Un travail comparable [29] rapporte que son tableau de bord, une fois connecté,
désigne le portail comme « Guichet Unique Sénégal » — un intitulé qui recoupe
celui de ce mémoire sans qu'aucun lien n'existe entre les deux travaux — et y
dénombrait quatre démarches effectivement disponibles, les autres figurant comme
« à venir ». La consultation menée pour ce mémoire, sans connexion et plus d'un
an plus tard, constate le même nombre de démarches disponibles : le pilote ne
s'est pas élargi dans l'intervalle.

![Figure 1.3 — Les quatre démarches disponibles sur e-Sénégal, le reste restant « à venir »](figures/figure-1-3-demarches-e-senegal.jpg)

Le contraste instruit une réserve que ce mémoire retient pour lui-même :
l'intitulé « guichet unique » et l'ambition affichée ne suffisent pas. Ce qui
sépare Irembo d'e-Sénégal n'est pas la conception, voisine sur le papier, mais
l'**exécution** — le nombre de démarches réellement sorties du pilote, et le
temps pendant lequel un pilote reste un pilote.

Plusieurs pays africains ont par ailleurs engagé des programmes d'identité
fondés sur des solutions ouvertes, dont **MOSIP**, présenté au § 1.3.3.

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
d'enrôlement. C'est ce qui rend son étude accessible dans un cadre académique —
et ce mémoire en fournit une vérification, puisqu'il substitue au registre de
référence un registre écrit pour l'occasion, sans toucher au service
d'authentification (§ 1.5.2 et chapitre 4).

Son **ouverture** autorise l'examen du code et le déploiement local, condition
nécessaire à la démarche de confrontation décrite au § 1.5.3.

### 1.3.4 Le cas guinéen

La République de Guinée dispose depuis 2016 d'un **cadre juridique** : la loi
L/2016/037/AN relative à la cybersécurité et à la protection des données à
caractère personnel [19]. Son intitulé porte les deux volets qu'elle encadre, et
qui concernent ce travail inégalement. La **protection des données** y est
traitée en détail au § 2.6, dont elle fonde les exigences de consentement et de
minimisation — des bonnes pratiques importées, mais qui ont ici un fondement en
droit interne. La **cybersécurité** y est en revanche énoncée sans être
développée par ce mémoire au même titre ; les cinq principes retenus au § 3.7
y répondent en pratique, sans s'en réclamer formellement.

Sur le plan institutionnel, le pays s'est doté en avril 2022 de l'**Agence
Nationale de Digitalisation de l'État (ANDE)** [30], établissement public chargé
de conduire la digitalisation des administrations centrales, déconcentrées et
décentralisées. Un décret d'août 2026 lui confie un rôle directement pertinent
pour ce travail : elle devient l'autorité compétente pour agréer, contrôler et
auditer les prestataires de services de certification électronique opérant en
Guinée [30] — c'est-à-dire l'instance dont relèverait, en conditions réelles,
l'agrément d'une autorité de signature comme celles décrites au chapitre 3. Ce
mémoire ne s'y substitue pas davantage qu'à un état des lieux institutionnel :
l'architecture proposée en démontre la faisabilité technique, non la conformité
à un agrément qui reste à solliciter.

L'indice de développement de l'administration en ligne des Nations unies situe
la Guinée au 160ᵉ rang sur 193 pays en 2024, avec un score de 0,4006 — en
amélioration par rapport au 162ᵉ rang (0,3608) de 2022 [31]. Ce chiffre borne
honnêtement le point de départ : les comparaisons du § 1.2.3 portent sur des
programmes plus avancés, non sur un pays au même stade.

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

Quatre questions plus techniques en découlent, qui structurent les chapitres
suivants :

1. Comment **articuler** un ancrage d'identité centralisé avec un usage
   décentralisé des preuves ? *(chapitres 3 et 4)*
2. Comment rendre le **consentement effectif**, c'est-à-dire réellement bloquant,
   et non simplement affiché ? *(chapitres 3 et 4)*
3. Comment **retirer** sa valeur à un document que l'État a délivré et ne peut
   plus reprendre ? *(chapitre 4)*
4. Une plateforme conforme aux standards ouverts est-elle pour autant
   **interopérable** avec les logiciels d'un écosystème existant ?
   *(chapitre 5)*

Les deux dernières n'étaient pas prévues au début du travail.

La troisième est apparue dès que les documents ont commencé à quitter la
plateforme : rendre le citoyen autonome, c'est se priver du geste le plus simple
de l'administration, qui est d'effacer une ligne dans un fichier. La réponse
suppose un renversement, exposé au chapitre 4 — on ne retire pas le document, on
publie qu'il ne vaut plus.

La quatrième s'est imposée lors de la confrontation aux logiciels réels, et s'est
révélée la plus instructive de toutes.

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
| 2 | Identité vérifiée | un registre national à enrôlement biométrique, écrit pour ce travail, dont e-Signet délègue l'authentification |
| 3 | Preuves détenues par le citoyen | identifiants décentralisés et attestations vérifiables |
| 4 | Documents délivrés vérifiables | chaque document ministériel porte l'attestation signée qui le prouve |
| 5 | Retrait possible d'un document délivré | liste d'état publiée et signée, une position par document |
| 6 | Consentement effectif | autorisation par service et par champ, contraignante |
| 7 | Traçabilité | journalisation de tout accès, consultable par le citoyen |

Les objectifs 4 et 5 forment un couple, et leur ordre n'est pas indifférent. Le
quatrième donne au citoyen un document qu'un tiers peut vérifier sans interroger
l'administration ; le cinquième est la contrepartie que cette autonomie rend
nécessaire. Dès lors qu'un document circule hors d'atteinte de l'État, celui-ci
ne peut plus le reprendre : il ne lui reste qu'à **publier qu'il ne vaut plus**.

### 1.5.2 Périmètre

Le travail porte sur **cinq services administratifs** relevant de cinq ministères
distincts, choisis pour représenter des cas d'usage variés : acte de naissance,
carte nationale d'identité, passeport, permis de conduire et attestation de
résidence.

Trois profils d'utilisateurs sont pris en compte : le **citoyen**, l'**agent**
rattaché à un ministère, et l'**administrateur** de la plateforme.

Le périmètre s'est **élargi en cours de travail**, et il importe de le dire
plutôt que de le masquer. L'enrôlement biométrique en avait d'abord été exclu,
au motif qu'il relève d'un centre physique ; mais s'appuyer sur le simulateur
d'identité de MOSIP revenait à démontrer une chaîne de confiance dont le premier
maillon était fictif. Un registre national a donc été écrit et substitué à ce
simulateur : contrôle de qualité à la capture, déduplication faciale avec
arbitrage humain, attribution de l'identifiant national et filiation. Le
chapitre 4 en rend compte.

Une précision s'impose ici, car la confusion serait dommageable. **Ce registre
n'est pas un composant de MOSIP** : il a été écrit pour ce travail, dans un autre
langage et sur une base de données distincte. Ce qu'il emprunte à MOSIP n'est pas
du code mais une **interface** — celle qu'e-Signet attend de tout système
d'identité, avec ses points d'envoi de code, d'authentification et d'échange
d'attributs. C'est cette conformité d'interface, et elle seule, qui a permis de
substituer le registre au simulateur **sans modifier e-Signet**. La contribution
de MOSIP à ce travail est donc l'authentification ; le registre est celle de
l'auteur.

Quatre limites subsistent, et elles sont posées d'emblée.

Le registre est **monomodal** : il ne traite que le visage. Un registre d'État
réel combine plusieurs modalités — empreintes digitales, iris —, dont l'absence
ici élève le risque de confusion entre deux personnes ressemblantes. C'est
précisément pourquoi la déduplication ne tranche pas seule et défère les cas
douteux à un agent.

La **détection d'usurpation** reste limitée à ce qu'une caméra ordinaire permet :
elle arrête un tirage papier, non un écran de bonne qualité.

Le **cadre juridique** de la protection des données n'est pas traité : il
appellerait une étude de droit.

Enfin, ce travail ne constitue pas un **audit de sécurité**. Il porte sur le
chemin nominal et sur un ensemble borné de falsifications ; il ne comporte ni
test de charge, ni revue des dépendances.

### 1.5.3 Démarche

La démarche a procédé en quatre temps, chacun corrigeant les insuffisances du
précédent.

**Construire** d'abord, à partir d'un service d'identité que j'ai écrit
moi-même, imitant les interfaces réelles. Cette étape a permis d'élaborer la
plateforme sans dépendre d'un déploiement lourd.

**Remplacer** ensuite ce simulateur par un registre national à enrôlement
biométrique réel. Ce deuxième temps n'était pas prévu : il s'est imposé lorsqu'il
est apparu que le simulateur délivrait des identités fictives, et qu'une chaîne
de confiance dont le premier maillon est feint ne démontre rien de ce qu'elle
prétend.

**Confronter** au logiciel réel. Un service simulé est complaisant : il accepte
ce que son auteur a prévu. Les composants officiels de l'écosystème MOSIP ont
donc été déployés, et la plateforme mise en dialogue avec eux.

**Valider** enfin par des tests d'interfaces de programmation éprouvant les cas
d'échec autant que les cas de succès — démarche dont le chapitre 5 montre qu'elle
a mis au jour ce qu'aucune démonstration n'aurait révélé.

---

## 1.6 Conclusion du chapitre

Ce chapitre est parti d'une observation ordinaire — le citoyen qui refait le
même trajet pour un papier que l'État détient déjà — et en a cherché la cause
plutôt que le symptôme. Deux causes sont apparues, et elles sont de nature
différente. La **fragmentation** des fichiers est un problème d'organisation :
elle se corrige par un point d'entrée unique. L'**absence de preuve numérique
vérifiable** est un problème d'identité : aucun guichet, si bien conçu soit-il,
ne le résout.

C'est cette seconde cause qui commande tout le reste, et qui explique qu'une
numérisation des formulaires ne suffise pas. Tant que l'identité ne se prouve que
par un document papier, la dématérialisation déplace la file d'attente sans
supprimer la démarche.

Mais la réponse évidente — un registre central que chaque service interroge —
produit un effet que ce chapitre a voulu nommer sans détour : l'État qui répond à
chaque vérification apprend, du même mouvement, où le citoyen prouve son
identité. Le guichet unique devient alors l'instrument de surveillance qu'on
voulait éviter. C'est la **tension** posée au § 1.4.1, et elle n'est pas
technique : elle oppose deux exigences également légitimes.

L'hypothèse retenue pour la lever est celle d'une identité **centralisée dans son
ancrage et décentralisée dans son usage**. Elle n'a rien d'une invention : c'est
le régime de la carte d'identité physique, que l'État délivre et que le porteur
présente sans que l'administration en soit avertie. Tout l'enjeu de ce mémoire
tient dans sa transposition numérique, où la vérification cesse d'être visuelle
pour devenir **cryptographique**.

Trois conséquences en découlent, qui donnent leur objet aux chapitres suivants.
Il faut d'abord établir ce que les travaux existants permettent déjà et ce qu'ils
laissent ouvert — c'est le **chapitre 2**. Il faut ensuite concevoir puis
réaliser une plateforme qui tienne les deux bouts de l'hypothèse, jusqu'au
registre qui fonde l'identité et aux documents qu'elle délivre — **chapitres 3 et
4**. Il faut enfin l'éprouver contre des logiciels que l'on n'a pas écrits, seule
manière de distinguer ce qui fonctionne de ce que l'on a prévu — **chapitre 5**.

Une remarque pour finir, sur ce qui a été énoncé au § 1.5.2. Le périmètre de ce
travail s'est élargi en cours de route, et la question qui s'est révélée la plus
instructive — celle de l'interopérabilité — ne figurait pas dans le projet
initial. Il eût été plus commode de réécrire le point de départ à la lumière de
l'arrivée. Ce chapitre s'en est abstenu : un mémoire qui ne laisse voir que le
chemin propre laisse croire que le résultat était acquis d'avance.

<!--PAGEBREAK-->

# CHAPITRE 2 — ÉTUDE DES TECHNOLOGIES D'IDENTITÉ NUMÉRIQUE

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

Une caractéristique d'**Inji Web** mérite d'être signalée dès cette étude,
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
s'il présente une attestation. Choisir en outre **quelles mentions** il en
divulgue suppose un format à divulgation sélective, que le protocole transporte
mais ne fournit pas.

### 2.4.4 La révocation : retirer ce qu'on ne peut plus reprendre

Les deux protocoles précédents décrivent comment une attestation entre dans un
portefeuille et comment elle en sort. Aucun ne dit ce qu'il advient lorsqu'elle
ne doit plus valoir — et c'est pourtant la question qui distingue un modèle
auto-souverain d'un fichier administratif.

Dans un système centralisé, retirer un droit est trivial : on efface la ligne, et
la consultation suivante ne trouve plus rien. Le modèle à trois rôles interdit ce
geste, précisément parce qu'il a réussi : l'attestation est chez son détenteur,
éventuellement recopiée, et le vérificateur n'interroge pas l'émetteur. **Rien ne
permet de la reprendre.** La seule voie possible est un renversement : ne pas
retirer le document, mais publier qu'il ne vaut plus.

Le problème n'est pas neuf — les infrastructures à clés publiques l'affrontent
depuis longtemps, et leurs deux réponses classiques en montrent la difficulté.
Les **listes de révocation** (CRL) publient l'ensemble des certificats retirés :
elles ne trahissent rien, mais grossissent sans fin. Le protocole **OCSP**
interroge l'autorité sur un certificat précis : il est léger, mais il apprend à
l'autorité quel certificat on vérifie, et donc avec qui l'on traite. Transposé à
l'identité des personnes, ce second défaut est rédhibitoire : il rétablirait
exactement la traçabilité que le modèle prétend supprimer.

La réponse retenue par le W3C, la **Bitstring Status List** [28],
tient de la première famille avec une correction d'échelle. L'émetteur publie un
unique tableau de bits, compressé puis signé ; chaque attestation porte sa
**position** dans ce tableau, et un bit à 1 signifie « révoquée ». Deux
propriétés en découlent. Le vérificateur télécharge la liste entière, si bien que
la consultation ne révèle pas quelle attestation il contrôle. Et une fois
téléchargée, la liste se lit **hors ligne**, sans nouvel appel à l'émetteur.

Trois conséquences de conception méritent d'être relevées dès cette étude,
car elles pèsent sur la réalisation.

D'abord, la position doit être **connue avant la signature**, puisqu'elle fait
partie du contenu signé. Une attestation émise sans elle est irrévocable en
pratique, quand bien même l'émetteur inscrirait la révocation dans sa propre
base : aucun vérificateur n'aurait de raison d'aller consulter quoi que ce soit.

Ensuite, l'**adresse** de la liste se fige elle aussi dans l'attestation. Une
attestation valable dix ans porte donc une adresse qui doit le rester autant,
contrainte d'exploitation que la littérature technique mentionne rarement.

Enfin, la révocation ainsi conçue est **réversible**. Rien n'ayant été détruit,
le bit peut repasser à 0. Ce n'est pas une facilité accessoire : la révocation
est un geste humain, et un geste humain se trompe.

### 2.4.5 Deux familles de spécifications voisines

Un point mérite d'être relevé dès cette étude car il a des conséquences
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

### 2.7.1 Ce que cette étude établit

L'intégration des services publics ne requiert pas la centralisation des données,
mais un identifiant partagé et des règles de circulation.

Le modèle auto-souverain apporte la propriété décisive : une vérification par un
tiers **sans interrogation de l'émetteur**.

Des composants ouverts et déployables existent pour chacun des trois rôles du
modèle, au sein de l'écosystème MOSIP.

Les protocoles nécessaires sont normalisés, et plusieurs implémentations
conformes coexistent.

La **révocation** dispose d'une réponse normalisée qui préserve la propriété
essentielle du modèle : une liste d'état publiée se consulte sans révéler quelle
attestation on vérifie. Le problème n'est donc pas ouvert ; ce qui l'est
davantage, c'est le prix d'exploitation qu'il impose — une adresse qui doit rester
jointe aussi longtemps que vivent les attestations qui la portent.

### 2.7.2 Ce que cette étude laisse ouvert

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

**Le contrôle de l'ayant droit, dans les plateformes comparables.** Un travail de
même nature — un mémoire de licence conçu à l'EC2LT, sous la direction du même
responsable pédagogique, portant sur une plateforme e-gouvernement pour les
Comores [29] — permet de vérifier si ce constat est propre à ce projet ou plus
général. Sa plateforme municipale établit elle-même les actes d'état civil, avant
signature du maire ; elle ne comporte pas de cas d'utilisation vérifiant la
qualité de celui qui demande l'acte **d'une autre personne**, et rien n'empêche
techniquement que le même rôle établisse et signe un acte — la séparation tient à
l'organigramme, non à une contrainte du système (tableau 2.6).

**Tableau 2.6 — Deux plateformes municipales comparables**

| | Ce mémoire (Guinée) | Travail comparable [29] (Comores) |
|---|---|---|
| Origine de l'acte | dressé au registre national ; la mairie en délivre une copie | établi et signé au sein de la même plateforme municipale |
| Droit sur l'acte d'autrui | contrôlé (art. 209, filiation confrontée au registre) | non modélisé |
| Séparation instructeur / signataire | contrainte de la base de données | rôles distincts, non imposée techniquement |
| Preuve de l'acte délivré | attestation signée, position de révocation publique | validation administrative interne |
| Échange entre systèmes | requêtes signées (HMAC), acte vérifié avant acceptation | non détaillé dans les cas d'utilisation |

Le rapprochement n'invalide pas l'autre travail — son objet est plus large,
puisqu'il couvre aussi l'état civil, une prise en charge financière et le
catalogue des services d'une mairie. Il montre en revanche qu'une plateforme
municipale récente, écrite dans le même contexte académique, peut omettre le
contrôle de l'ayant droit sans que cela saute aux yeux : le défaut corrigé au
chapitre 3 (§ 3.8.1) n'était donc pas seulement une erreur locale à cette
plateforme, mais une question que la conception d'un service d'état civil doit
poser explicitement, faute de quoi elle ne se pose pas.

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

Le chapitre précédent a établi ce que l'étude des technologies d'identité
numérique permet et ce qu'elle laisse
ouvert. Celui-ci passe de l'analyse à la conception : recensement des besoins
(§ 3.1), cas d'utilisation (§ 3.2), modèle d'identité retenu (§ 3.3), conception
du consentement (§ 3.4), architecture logicielle (§ 3.5), modèle de données
(§ 3.6), principes de sécurité (§ 3.7), et les deux autorités partenaires
qu'exigent l'état civil et le permis de conduire : la mairie (§ 3.8) et le
transport (§ 3.9).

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
| BF11 | Révoquer une attestation, et pouvoir revenir sur ce geste | Administrateur |

Les besoins **BF3**, **BF6** et **BF10** sont ceux qui différencient ce système :
ils n'existent pas dans un portail administratif ordinaire.

**BF11** appelle un mot, car il paraît banal et ne l'est pas. Dans un portail
ordinaire, retirer un document consiste à effacer une ligne. Ici, l'attestation
est chez le citoyen et le vérificateur n'interroge pas l'émetteur : il n'existe
aucun moyen de la reprendre. Le besoin n'est donc pas « supprimer » mais
**publier qu'un document ne vaut plus** — et, parce qu'une révocation peut être
prononcée à tort, pouvoir publier l'inverse ensuite.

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

### 3.2.2 Quatre scénarios structurants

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

**Révoquer une attestation.** L'administrateur consulte les attestations d'un
citoyen, en désigne une, inscrit un motif, et le bit correspondant passe à 1 dans
la liste d'état publiée. Tout vérificateur la refusera dès sa prochaine
consultation de cette liste.

Ce quatrième scénario est le revers du troisième, et il n'existe que parce que
celui-ci existe. Tant que l'administration détenait les documents, les retirer
allait de soi ; dès lors que le citoyen les détient, il faut un mécanisme pour
dire qu'ils ne valent plus. Le scénario s'arrête d'ailleurs là où le précédent
commençait : l'administration ne reprend rien, elle publie.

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
| Identité | authentification, consentements, attestations, révocation |
| Demandes | dossiers, documents, assistance |
| Notification | messages au citoyen |
| Registre national | état civil, biométrie, attribution de l'identifiant |

Le **registre** figure dans ce tableau au titre du travail réalisé, mais il n'est
pas un service de la plateforme au même sens que les autres : il tient sa propre
base, il est écrit dans un autre langage, et il relèverait dans un déploiement
réel d'une autre autorité. C'est la raison pour laquelle il apparaît aussi au
tableau 3.7 — non par redondance, mais parce qu'il occupe les deux positions :
écrit ici, extérieur par nature.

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

Les composants tiers ne sont **pas intégrés dans** la plateforme : ils lui sont
**externes**, et le dialogue passe par des protocoles normalisés.

**Tableau 3.7 — Composants externes et rôle**

| Composant | Origine | Rôle dans la conception |
|---|---|---|
| Registre d'identité | écrit pour ce travail | source d'autorité de l'état civil |
| Service d'authentification | MOSIP (e-Signet) | fournisseur d'identité OpenID Connect |
| Portefeuille | MOSIP (Inji Web) et tiers | détenteur des attestations |
| Vérificateur | MOSIP (Inji Verify) et tiers | contrôle des attestations |

La colonne « origine » a son importance, et elle distingue ce tableau d'une
simple liste de dépendances. Trois de ces composants viennent de l'écosystème
MOSIP ; le **registre, lui, a été écrit pour ce travail** et n'est pas un
composant de MOSIP. S'il figure néanmoins parmi les composants externes, c'est
qu'il l'est par **conception** et non par accident : un registre national relève
d'une autre autorité que le guichet, et la conception le traite comme tel —
service séparé, base séparée, dialogue par interface.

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
| Document final | pièce produite, rattachée à l'attestation qui la prouve |
| Pré-inscription | enrôlement avant identité complète |
| Attestation vérifiable | preuve détenue par le citoyen, avec sa position de révocation |
| Consentement | autorisation par service et par champ |
| Historique d'accès | journal des consultations |

### 3.6.2 Quatre décisions structurantes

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

**Chaque attestation reçoit sa propre position de révocation, attribuée à
l'émission et jamais réutilisée.** La position est un simple entier, mais deux
propriétés du système en découlent. Elle rend la révocation **granulaire** : un
permis de conduire retiré ne peut pas emporter l'acte de naissance du même
citoyen, puisque ce sont deux positions distinctes. Et parce qu'elle n'est jamais
recyclée, une attestation remplacée ne reprend pas la place de celle qu'elle
remplace : l'ancienne reste révoquée à la sienne, ce qui compte lorsqu'une copie
en circule déjà hors d'atteinte. Le § 2.4.4 en a posé le principe ; le
chapitre 4 en décrit la mise en œuvre.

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

## 3.8 Une seconde autorité : la mairie

### 3.8.1 Le constat

L'acte de naissance était, jusqu'ici, un document comme les autres : le guichet
le composait, un de ses agents le validait, et le service d'authentification le
signait — avec la clé de la mairie, qu'il détenait. La distinction entre l'État
et la commune n'existait que dans le nom du DID.

Trois observations ont montré que ce n'était pas tenable.

**L'autorité n'était pas la bonne.** Le Code civil de 2019 confie l'état civil aux
maires et à leurs adjoints, officiers de l'état civil (art. 181), et veut qu'une
copie d'acte soit « revêtue de la signature et du sceau de l'autorité qui l'a
délivrée » (art. 191). Un agent du guichet n'est pas cette autorité ; un serveur
qui signe « au nom de » la mairie ne l'est pas davantage.

**L'acte d'un enfant sortait au nom du parent.** L'acte était composé à partir de
l'identifiant du demandeur. Un parent qui demandait l'acte de son enfant recevait
le sien. Le défaut tenait au modèle : la demande ne distinguait pas qui demande
de sur qui porte l'acte.

**Le droit d'obtenir l'acte d'autrui n'était pas contrôlé.** L'article 209 réserve
la copie de l'acte d'autrui aux ascendants et descendants en ligne directe, au
conjoint, au tuteur ou représentant légal. Rien ne vérifiait la qualité déclarée.

### 3.8.2 Le choix d'une plateforme partenaire

Deux voies s'ouvraient : ajouter au guichet un module « mairie », ou bâtir une
plateforme distincte, partenaire du guichet. J'ai retenu la seconde, pour une
raison qui tient en une phrase : **une autorité qui partage la base, les comptes
et les clés d'une autre n'en est pas une**. Le module aurait reproduit le défaut
constaté, sous une autre forme.

La plateforme de la mairie a donc sa base, ses comptes, sa clé, son point
d'entrée et son interface (figure 3.5). Elle obéit à une règle qui se lit à ce
qui **manque** dans son schéma : il n'y a pas de table des personnes. Le
demandeur et la personne concernée y sont désignés par leur UIN ; leur identité
et leur filiation sont lues au registre national à l'instruction, et n'existent
ensuite que dans l'acte signé. Recopier l'identité à la mairie aurait créé une
troisième copie de la même personne — la fragmentation que ce travail a
précisément pour objet de réduire.

![Figure 3.5 — La mairie, autorité partenaire du guichet](figures/figure-3-5-architecture-mairie.png)

### 3.8.3 Le circuit à deux niveaux et l'article 209

La délivrance suit le circuit que décrit le Code civil : un agent de l'état civil
**établit**, un officier **signe**. La séparation des tâches est une exigence, non
une commodité : l'officier qui a instruit un dossier ne peut pas le signer. Elle
est tenue deux fois — par le serveur, qui refuse, et par la base, qui rejetterait
un acte dont l'auteur et le signataire seraient la même personne.

Le contrôle de l'article 209 confronte la qualité déclarée au registre. Il
**qualifie** le lien ; il ne décide pas (tableau 3.9).

**Tableau 3.9 — Le contrôle de la qualité du demandeur**

| Qualité déclarée | Ce qui est vérifié au registre | Résultat |
|---|---|---|
| La personne elle-même | l'UIN du demandeur est celui de la personne concernée | confirmé |
| Ascendant | l'UIN du demandeur figure parmi les parents, ou les grands-parents, de la personne concernée | confirmé, sinon à vérifier |
| Descendant | la personne concernée figure parmi les parents, ou grands-parents, du demandeur | confirmé, sinon à vérifier |
| Conjoint, tuteur | rien : le registre ne tient ni les mariages ni les tutelles | à vérifier, pièce exigée |
| *toutes* | l'une des deux personnes n'est pas enrôlée | non fondé |

« À vérifier » n'est pas un échec : la preuve du lien est dans une pièce, et c'est
à l'agent de l'examiner. Il ne transmet alors le dossier qu'en écrivant ce qu'il a
vérifié, et cette phrase entre au journal. Un dossier « non fondé » ne se
transmet pas : il se rejette.

Deux mentions entrent dans l'attestation signée : `etabli_par`, l'agent, et
`delivre_par`, l'officier, avec sa fonction. Imprimées à côté de l'acte, elles se
modifieraient sur une copie sans que la vérification s'en aperçoive ; dans
l'attestation, les changer fait échouer la signature. Le vocabulaire publié ne se
modifiant pas, elles ont exigé une troisième version, publiée à côté des deux
premières.

### 3.8.4 Les échanges entre deux autorités

Le guichet et la mairie ne partagent rien, et doivent pourtant se parler
(figure 3.6). Trois principes règlent leurs échanges.

**Chaque message est signé, et aucune clé ne voyage.** Une clé de service envoyée
en en-tête aurait authentifié l'appelant — mais quiconque l'aurait captée une fois
aurait pu tout falsifier ensuite. Chaque requête porte une signature HMAC-SHA256
de son horodatage, de sa méthode, de son chemin et de son corps, refusée au-delà
de cinq minutes. Il y a une clé par sens : la voler d'un côté ne permet pas de se
faire passer pour l'autre.

**L'authentification du message ne prouve rien de l'acte.** Le guichet vérifie la
signature de l'acte remis, son émetteur, la personne sur laquelle il porte, et la
cohérence de ses deux formats — avant de l'enregistrer. Une clé de partenariat
volée ne suffit pas à faire entrer un faux acte.

**Rien ne se perd, rien ne double.** Signer un acte et en informer le guichet
touchent deux systèmes. L'événement est écrit dans la même transaction que l'acte,
puis envoyé et renvoyé jusqu'à accusé de réception, dans l'ordre, une seule fois.
Le dépôt d'un dossier est idempotent : une relance après coupure retrouve le
dossier existant au lieu d'en créer un second.

![Figure 3.6 — La délivrance d'une copie d'acte de naissance, de bout en bout](figures/figure-3-6-sequence-delivrance-mairie.png)

---

## 3.9 Une troisième autorité : le transport

### 3.9.1 Le constat

Le permis de conduire n'est délivré ni par l'État ni par la commune : la loi
guinéenne confie cette compétence au ministère des Transports, qui l'exerce par
des centres agréés (le réseau SIGPC). Le § 3.6.2 anticipait déjà l'exemple sans
le développer — un permis de conduire retiré ne doit pas emporter l'acte de
naissance du même citoyen ; c'est ici que cette autorité prend corps.

Le même raisonnement qu'au § 3.8.1 s'applique, sans qu'il soit besoin de le
reconstruire terme à terme : une autorité qui partage la base, les comptes ou
la clé d'une autre n'en est pas une. Le ministère des Transports devait donc
recevoir la même chose que la mairie avait reçue — sa propre plateforme — et
non un second module greffé sur la première.

### 3.9.2 Un périmètre volontairement restreint

Trois décisions ont borné cette première version, pour des raisons de délai
plutôt que de principe.

**Une seule catégorie.** Le permis de catégorie B (véhicule léger) est seul
pris en charge ; le formulaire ne propose pas d'autre choix, et le tarif est
unique. Ouvrir les autres catégories n'aurait rien changé à l'architecture —
seulement au nombre de cas à instruire.

**Un seul type de démarche.** Seul le premier permis est traité ; ni
renouvellement, ni remplacement d'un permis existant. Le dossier n'a donc pas
à porter de référence vers un titre antérieur.

**Un examen déclaratif, non simulé.** Le registre national simule déjà
l'enrôlement biométrique (§ 4.12.3) ; simuler en plus un examen médical et un
examen de conduite aurait ajouté un troisième système fictif sans rien
démontrer de plus sur l'architecture. L'agent du centre SIGPC saisit donc le
résultat de ces deux examens au moment de l'instruction, de la même façon que
l'officier de la mairie saisit la qualité du demandeur (tableau 3.9) —
**déclaré**, et non vérifié par la plateforme elle-même.

### 3.9.3 Le contrôle propre au permis

L'instruction confronte trois conditions avant de transmettre un dossier vers
la signature (tableau 3.10).

**Tableau 3.10 — Le contrôle à l'instruction d'une demande de permis**

| Condition | Ce qui est vérifié | Résultat |
|---|---|---|
| Âge légal | le registre national confirme que le demandeur a 18 ans révolus | confirmé, sinon rejeté |
| Aptitude médicale | l'agent saisit la validité du certificat médical présenté | déclaré par l'agent |
| Réussite à l'examen | l'agent saisit le résultat de l'examen et sa date | déclaré par l'agent |

Les trois conditions réunies font passer le dossier à « confirmé » ; l'absence
de l'une d'elles le fait rejeter, avec motif. Comme pour la mairie, la
séparation des tâches est tenue deux fois : l'agent qui instruit (`AGENT_SIGPC`)
ne peut pas signer, et seul le directeur national (`DIRECTEUR_DNTT`) le peut —
une contrainte portée par la base, pas seulement par l'interface.

### 3.9.4 Un vocabulaire et une liste de révocation propres

Le permis introduit un quatrième émetteur de confiance, distinct de l'État et
de la mairie. Comme le vocabulaire v3 de la mairie dérivait du v2 (§ 4.13.2), le
vocabulaire v5 du transport est construit par-dessus le v4 déjà publié : il y
ajoute le type `PermisConduire` et les termes propres à ce document
(catégorie, résultat d'examen), sans toucher aux termes déjà employés par les
autres attestations. Le centre SIGPC signe sous sa propre clé, publiée au
document `did:web:…:transport-guinee`, et publie sa propre liste de révocation
— une troisième liste, après celle de l'État et celle de la mairie.

![Figure 3.7 — Le transport, troisième autorité partenaire du guichet](figures/figure-3-7-architecture-transport.png)

![Figure 3.8 — La délivrance d'un permis de conduire, de bout en bout](figures/figure-3-8-sequence-delivrance-transport.png)

---

## 3.10 Synthèse

La conception se résume à cinq décisions.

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

**Trois autorités distinctes** pour ce qui relève de trois autorités : l'État
atteste l'identité, la commune délivre l'état civil, le ministère des Transports
délivre le permis de conduire — chacune avec sa base, sa clé et sa liste de
révocation — et un guichet qui transmet sans rien détenir de ce qu'il transmet.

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
(§ 4.7), la vérification et la révocation (§ 4.8), l'assistance (§ 4.9),
l'interface (§ 4.10), le déploiement (§ 4.11), le registre national (§ 4.12),
la plateforme de la mairie (§ 4.13) et celle du transport (§ 4.14).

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

## 4.14 La plateforme du transport

### 4.14.1 Sept étapes, un test à chaque étape

La plateforme conçue au § 3.9 a été construite dans le même ordre que celle de
la mairie, pour la même raison : chaque couche devait être éprouvée seule avant
d'être assemblée à la suivante (tableau 4.8).

**Tableau 4.8 — Les étapes de réalisation de la plateforme du transport**

| Étape | Contenu | Éprouvé par |
|---|---|---|
| 1 | Poste de lecture au registre, en consultation seule | identité lue par UIN, âge confirmé |
| 2 | Service, base, comptes du centre SIGPC | séparation des tâches refusée en base |
| 3 | Instruction : lecture du registre, contrôle déclaratif (tableau 3.10) | dossiers simulés, puis réels |
| 4 | Signature : clé propre, vocabulaire v5, liste du transport | Inji Verify |
| 5 | Guichet : transmission, réception, vérification du permis | circuit complet, de bout en bout |
| 6 | Mise en page de la carte, tableau de bord du centre | PDF et web, captures vérifiées |
| 7 | Vérification externe : portefeuille et présentation à un tiers | trois défauts révélés, corrigés (§ 5.7) |

![Figure 4.3 — Le modèle de données du transport : même absence de classe « personne » que la mairie](figures/figure-4-3-classes-transport.png)

### 4.14.2 Une hypothèse qui ne tenait qu'à une seule autorité

Chaque attestation reçoit, à l'émission, une position dans la liste de
révocation de son émetteur (§ 3.6.2). Le schéma la garantissait unique — mais
unique dans l'absolu, non par émetteur. Tant qu'une seule autorité externe
existait, la distinction ne se voyait pas : la mairie commençait sa numérotation
là où s'arrêtait celle, réservée, de l'État, et rien ne se recoupait.

L'arrivée du transport l'a fait apparaître. Sa séquence de positions démarre, par
construction, au même repère que celle de la mairie — chaque autorité partant
d'une plage haute, large, et disjointe de celle de l'État, sans se soucier des
autres autorités partenaires. La première signature d'un permis a donc tenté
d'occuper une position déjà prise par un acte de mairie antérieur, et la base l'a
refusée : la contrainte d'unicité a joué son rôle, mais contre une hypothèse
qu'elle n'aurait pas dû porter.

La correction a précisé ce que l'unicité devait réellement garantir : non pas
« cette position est libre », mais « cette position est libre **pour cet
émetteur** ». L'index a été reconstruit sur le couple émetteur-position plutôt
que sur la position seule — une migration de plus, et aucune autre depuis,
malgré une troisième autorité.

### 4.14.3 Ce que la seconde correction a confirmé

La distinction des droits par poste, introduite pour la mairie après coup
(§ 4.13.4), a servi sans modification pour le transport : son poste de lecture
a été créé avec le seul droit de consultation, et n'a jamais eu besoin d'être
restreint ensuite. Un défaut corrigé une fois pour une autorité n'a pas eu à
l'être une seconde fois pour la suivante — une confirmation plus qu'un
enseignement nouveau, mais qui valait d'être vérifiée plutôt que supposée.

### 4.14.4 Un premier document au format carte

Les documents délivrés jusqu'ici reprenaient tous la mise en page d'un
certificat administratif — un feuillet A4. Le permis de conduire est le premier
à adopter le format d'une carte biométrique au ratio ISO/IEC 7810 (85,6 × 53,98
mm), recto et verso, imprimée à l'échelle sur la même page. Le code QR y est
placé au verso, sous le sceau de l'autorité signataire plutôt que sur un pied de
page générique : la contrainte posée par le format carte — un espace d'impression
bien plus étroit qu'un feuillet A4 — a par deux fois été sous-estimée. Rendu
d'abord à une taille et avec une marge insuffisantes pour qu'un téléphone le
décode de façon fiable, il a été agrandi et sa zone de silence rétablie une fois
la confrontation du § 5.7 l'ayant révélé.

### 4.14.5 L'espace du centre SIGPC

L'interface du centre SIGPC reprend, comme celle de la mairie (§ 4.13.5), la
coquille du guichet et rien de son contenu : session, API et couleurs propres.
Les boutons proposés dépendent du rôle et de l'état du dossier — l'agent qui a
instruit un dossier ne voit pas de bouton « Signer » —, et un tableau de bord
résume, pour qui s'y connecte, les dossiers en attente de son action plutôt que
l'ensemble du centre.

---

## 4.15 Volumétrie et bilan

**Tableau 4.9 — Volume de code produit**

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
| Partenariat, côté guichet (mairie) | 625 |
| Tests d'acceptation et scripts de la mairie | 380 |
| Plateforme du transport — service et migrations | 1 783 |
| Plateforme du transport — interface | 1 238 |
| Partenariat et mise en page de la carte, côté guichet (transport) | ≈ 490 |
| **Total** | **≈ 35 300** |

Ce volume, hors bibliothèques, correspond à une plateforme réunissant un registre
national à enrôlement biométrique, six services administratifs délivrant des
documents cryptographiques, quatre parcours d'authentification, une identité
souveraine avec émission, vérification et révocation, un consentement à trois
niveaux de granularité, un assistant documentaire et l'intégration de trois
composants MOSIP officiels —
et, depuis, deux autorités partenaires : la mairie, qui instruit et signe
l'état civil, et le centre SIGPC, qui instruit et signe le permis de conduire.

Le chiffre a plus que doublé depuis la première rédaction de ce chapitre, et
l'essentiel de cet écart ne vient pas de fonctions nouvelles : il vient du
**registre national**, qui n'existait pas, et de ce qu'a coûté l'interopérabilité
réelle — chacune des douze incompatibilités du chapitre suivant s'est payée en
code.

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
(§ 5.2) puis du service d'identité souveraine — émission, vérification et
révocation (§ 5.3) —, la confrontation aux logiciels de l'écosystème MOSIP
(§ 5.4), les défauts que ces travaux ont mis au jour (§ 5.5), la discussion
qu'ils appellent (§ 5.8), et enfin le bilan (§ 5.9). Les deux autorités
partenaires sont éprouvées à part : la mairie (§ 5.6), puis le transport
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

### 5.3.4 Les cinq conditions, éprouvées séparément

Vérifier une signature ne suffit pas, et le § 4.8.1 a énoncé les cinq conditions
qu'un vérificateur doit contrôler. Chacune a été éprouvée par une attaque
correspondante, selon le principe du test négatif : construire ce qui doit être
refusé, et constater le refus.

**Tableau 5.3 — Ce que la vérification refuse**

| Attaque simulée | Condition mise en défaut | Verdict observé |
|---|---|---|
| Attestation fabriquée de toutes pièces | signature | refusée |
| Attestation signée par un émetteur inconnu | liste de confiance | refusée |
| Attestation valide mais révoquée | liste d'état | refusée |
| Présentation rejouée avec un autre `nonce` | fraîcheur | refusée |
| Attestation valide présentée par un tiers | appartenance au détenteur | refusée |

Les deux dernières méritent un mot, car elles sont les plus faciles à omettre —
et leur omission ne se voit pas, puisque le système continue d'accepter ce qui
est légitime.

La quatrième interdit qu'une présentation captée lors d'un contrôle serve à un
autre : le `nonce` lie la présentation à **cette** demande. La cinquième exige
que le signataire de la présentation soit le sujet de l'attestation, ce qui rend
inutile le vol d'un document : sans la clé privée du détenteur, une attestation
copiée ne se présente pas.

### 5.3.5 La révocation, mesurée sur la liste publiée

La révocation ne se valide pas en base — l'y constater ne prouverait que
l'écriture. Elle se valide sur la **liste d'état publiée et signée**, qui est ce
qu'un vérificateur consulte réellement.

Le cycle complet a été mesuré sur une attestation, en lisant le bit correspondant
dans la liste servie publiquement : bit à **0** au départ ; après révocation
ciblée, réponse `200` désignant **une seule** position et bit à **1** ; après
rétablissement, bit de retour à **0**. Une révocation dont le motif comptait
moins de trois caractères a été refusée par un `400`.

Deux résultats en découlent. Le premier est le **nombre : 1** — le geste ne
touche qu'une attestation, là où l'interface de programmation d'origine aurait
révoqué les douze attestations actives du même citoyen. Le second est que le bit
suit **dans les deux sens** : la révocation n'est pas une écriture privée, c'est
une publication, et elle se défait.

La même mécanique a été exercée en vraie grandeur lors de la rotation de clé
décrite au § 5.5.3 : vingt attestations révoquées, douze réémises, et la
vérification que les quatorze anciennes positions testées portaient toutes un bit
à 1 quand les onze nouvelles portaient toutes un 0.

### 5.3.6 Deux autorités émettrices, et ce que cela éprouve

Tout ce qui précède se mesure sur **un seul** émetteur. Or un État n'est pas un
serveur : l'état civil relève de la commune, et une mairie qui délivre un acte de
naissance engage sa responsabilité, non celle du ministère de l'Intérieur.
Jusqu'ici, la distinction n'existait que dans les mentions imprimées sur le
document — c'est-à-dire nulle part pour un vérificateur, puisque la même clé
signait tout.

Une **seconde autorité** a donc été déployée : la Mairie de Conakry, identifiée
par `did:web:gudustech.com:mairie-conakry`, avec sa clé privée propre, son
document DID publié et sa liste d'état distincte, servie à `/mairie/statut/1`.
L'acte de naissance est désormais signé par elle ; les quatre autres documents
restent sous la clé de l'État. Le vérificateur, lui, n'a pas changé d'une ligne :
il résout le DID annoncé et consulte la liste de confiance, qui se déclare par
configuration.

**Tableau 5.x — Ce que les deux autorités produisent**

| Mesure | Acte de naissance | Passeport |
|---|---|---|
| Émetteur du document | `did:web:gudustech.com:mairie-conakry` | `did:web:gudustech.com` |
| Liste d'état désignée | `/mairie/statut/1` | `/statut/1` |
| Signataire de cette liste | la mairie | l'État |
| Vérification par la plateforme | authentique, non révoqué | authentique, non révoqué |
| Vérification par Inji Verify | `allChecksSuccessful: true` | `allChecksSuccessful: true` |

Le **cloisonnement** a ensuite été éprouvé plutôt que supposé. L'acte de
naissance révoqué, la liste de la mairie porte un bit à 1 en position 65 ; celle
de l'État reste **inchangée**, et le passeport délivré au même citoyen continue
d'être accepté par Inji Verify à la même seconde. Après rétablissement, l'acte
redevient valide des deux côtés. Une mairie peut donc annuler ce qu'elle a
délivré sans rien pouvoir sur les titres nationaux, et réciproquement — ce qui
est la traduction technique d'une séparation des compétences.

Deux enseignements, l'un attendu, l'autre non.

Le premier est que **le modèle tient à plusieurs autorités sans modification du
vérificateur**. Inji Verify, qui ne connaît ni l'État guinéen ni la commune de
Conakry, a résolu un DID comportant un segment de chemin, vérifié une signature
produite par une clé qu'il découvrait, puis consulté une liste d'état signée par
cette même clé. Ajouter un ministère revient à publier un document DID et à
inscrire son identifiant dans la liste de confiance.

Le second est un **défaut que cette séparation a rendu visible**. Le vérificateur
contrôlait que la liste d'état était signée, mais non par **qui**. Tant qu'il
n'existait qu'une autorité, la question ne se posait pas ; dès qu'il y en a deux,
elle devient une faille : il suffisait qu'un document désigne une liste signée
par n'importe quelle clé valide — celle de son porteur, au besoin — pour que sa
révocation devienne sans effet. Le contrôle a été ajouté : la liste doit être
signée par l'autorité qui a émis le document, faute de quoi elle est ignorée.

Le même travail a révélé, au passage, une erreur de raisonnement sur
l'appartenance : en filtrant la liste de l'État sur son seul DID `did:web`, sept
révocations anciennes — prononcées sur des attestations signées sous son nom
`did:key`, le même État sous un autre nom (§ 5.3.2) — disparaissaient de la liste
publiée, et les documents correspondants redevenaient acceptables. La règle
retenue est donc l'inverse : appartient à l'État tout ce qui n'appartient pas
explicitement à une autre autorité.

La limite de cette démonstration doit être dite. Les deux autorités ont des clés
distinctes, mais **un même serveur** les héberge et un même administrateur les
exploite : ce qui est séparé, c'est le pouvoir de signer et de révoquer, non
l'infrastructure. Un déploiement réel confierait à la commune sa propre machine ;
rien dans le protocole ne s'y oppose, puisque le vérificateur ne connaît des
émetteurs que leurs DID publiés.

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

**Tableau 5.4 — Les trois rôles du modèle W3C**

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

Quatre défauts de sécurité réels y sont exposés — trois corrigés, un laissé
ouvert et signalé comme tel — auxquels s'ajoutent un défaut de configuration
rencontré dans un composant tiers et douze incompatibilités d'interopérabilité.
Aucun n'a été trouvé par une démonstration : tous l'ont été en cherchant des
échecs, ou en supprimant une hypothèse qui les rendait invisibles.

### 5.5.1 Une faille de couverture de signature

**Le constat.** Le banc cryptographique comporte un test qui altère un credential
authentique et vérifie qu'il est rejeté. Le résultat initial fut le suivant : un
credential dont le nom du porteur avait été remplacé par un autre était déclaré
**valide**.

Soumis à Inji Verify, le même document falsifié obtenait
`allChecksSuccessful: true`, et l'outil affichait les valeurs falsifiées comme
authentiques. **Deux implémentations indépendantes partageaient le même angle
mort.**

**Le diagnostic.** Un troisième banc altère chaque champ séparément (tableau 5.5).

**Tableau 5.5 — Couverture de la signature, avant correction**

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

### 5.5.3 Une clé d'État reconstructible

**Le constat.** Le défaut précédent portait sur ce que la signature couvrait.
Celui-ci porte sur la clé qui signe, et il est plus grave : la **clé privée de
l'État était recalculable** par quiconque disposait d'un fichier de configuration.

La plateforme dérive ses clés d'une graine unique, par une fonction de hachage
appliquée à une étiquette. Ce procédé est légitime pour les clés des citoyens,
dont le portefeuille interne est gardé par construction : il faut pouvoir les
régénérer. Il avait été étendu à la clé de l'État, avec l'étiquette
`emetteur:republique-de-guinee` écrite en clair dans le code. Or la graine
elle-même était un mot devinable, présent dans un fichier de configuration.

**Le diagnostic.** Il n'a pas consisté à raisonner sur la vraisemblance du
risque, mais à **reconstruire la clé** comme l'aurait fait un tiers : à partir de
la graine et de l'étiquette, appliquer la même dérivation, puis comparer la clé
publique obtenue à celle publiée sur le domaine de l'État. Les deux coïncidaient.

La démonstration importe autant que le résultat. Un défaut de gestion de clés
s'énonce volontiers au conditionnel — *un attaquant pourrait…* ; ici il est
établi, et ce qu'il permettait est explicite : **signer un acte de naissance au
nom de la République**, avec une signature que tout vérificateur aurait acceptée,
puisqu'elle aurait été authentique.

**La correction.** Elle a comporté trois gestes, dont aucun ne pouvait être omis.

La clé de l'État a d'abord reçu **son propre secret**, tiré au hasard et sans
rapport avec la graine des citoyens. Les deux se font désormais tourner
séparément : changer la graine des citoyens n'oblige plus à republier le document
d'identifiant de l'État, et réciproquement.

Le nouveau document d'identifiant a ensuite été **publié**, puis la concordance
vérifiée par une signature fraîche contrôlée avec la clé publiée — et non avec
celle que le service croyait détenir, ce qui n'aurait rien prouvé.

Les attestations signées par l'ancienne clé ont enfin été **révoquées et
réémises**. Elles ont été identifiées non par leur date d'émission, mais en
reconstruisant une seconde fois l'ancienne clé et en testant chaque signature
contre elle : vingt attestations actives la portaient. Chacune a été révoquée à
sa position, avec pour motif la rotation, et remplacée à une position neuve.

**La portée.** Trois enseignements se dégagent, dont le dernier dépasse ce
projet.

Un secret **dérivé** n'est pas un secret : il ne vaut que ce que vaut la graine
dont il dérive, et une graine mémorisable ne vaut rien. La commodité de pouvoir
régénérer une clé se paie de sa prévisibilité.

Une clé d'**usage différent** appelle un secret différent. Confondre la clé qui
protège le portefeuille d'un citoyen et celle qui engage la parole de l'État,
c'est aligner la sécurité de la seconde sur les contraintes de la première.

Enfin, la rotation n'est complète qu'avec la **révocation**. Republier une clé
neuve en laissant vivre les attestations signées par l'ancienne laisserait
subsister exactement le risque qu'on prétend écarter — un tiers pouvant toujours
en fabriquer d'indiscernables. C'est ici que le mécanisme du § 4.8 cesse d'être
une fonctionnalité pour devenir une nécessité.

### 5.5.4 Une liste d'état signée, mais par n'importe qui

**Le constat.** Le vérificateur contrôlait que la liste d'état était signée, et
refusait de s'y fier sinon. Il ne contrôlait pas **par qui**.

Tant qu'une seule autorité émettait, la question restait théorique : la seule
liste publiée était la sienne. Le déploiement d'une seconde autorité (§ 5.3.6) l'a
rendue concrète, et le défaut apparaît alors clairement. Chaque attestation porte
elle-même l'adresse de la liste où lire son état. Il suffisait donc qu'un
document désigne une liste signée par **une clé valide quelconque** — celle de
son porteur au besoin, une clé étant gratuite à fabriquer — pour que le
vérificateur la lise, y trouve un zéro, et conclue que le document n'était pas
révoqué. La révocation devenait un mécanisme que sa cible pouvait neutraliser.

**La correction.** La liste doit être signée par l'autorité qui a émis le
document ; toute autre est ignorée, et la révocation passe alors en « non
contrôlée » plutôt qu'en « valide ». La question posée n'est plus « cette liste
est-elle signée ? » mais « par celui qui a le pouvoir de révoquer ce document ? ».

**L'enseignement.** Ce défaut appartient à la même famille que celui du § 5.5.1 :
la cryptographie fonctionnait, et c'est le **lien entre deux objets** qui n'était
pas vérifié — ici entre un document et la liste qui le gouverne, là entre une
signature et les champs qu'elle couvre. Un contrôle qui ne dit pas *de qui* il
accepte la parole ne contrôle rien.

Il appartient aussi à une seconde famille, plus instructive : celle des défauts
qu'une hypothèse simplificatrice dissimule. Un émetteur unique rendait le
contrôle inutile ; il n'était pas faux, il était sans objet. C'est en supprimant
l'hypothèse qu'on découvre ce qu'elle cachait.

### 5.5.5 Une authentification biométrique qui n'examine aucune biométrie

**Le constat.** La plateforme offre au citoyen une connexion « par empreinte ».
L'écran simule la lecture du capteur, puis transmet au serveur l'identifiant
national accompagné d'une donnée biométrique **factice**. Le service, lorsqu'il
tourne en mode de développement — ce qui est le cas du déploiement étudié —
ignore cette donnée et délivre un jeton de session sur la seule foi de l'UIN.

Le contrôle a été fait sur l'instance en service : une requête portant une chaîne
arbitraire à la place de l'empreinte a renvoyé un jeton valide pour le citoyen
désigné. **Connaître un identifiant national suffit donc à ouvrir la session de
son titulaire**, sans passer ni par e-Signet, ni par un code à usage unique, ni
par le registre.

La portée est double. D'une part, l'UIN n'est pas un secret : il figure sur les
documents délivrés, et le modèle ne l'a jamais traité comme un facteur
d'authentification. D'autre part, ce chemin contourne précisément le dispositif
que ce mémoire décrit — l'authentification déléguée au registre national par
e-Signet — et le rend inopérant, non par une faiblesse de ce dispositif, mais par
l'existence d'une porte à côté.

**L'état de la correction.** Ce défaut est **connu et non corrigé à ce jour**. La
voie retenue est de refuser la route tant qu'aucun capteur réel n'est intégré, et
de faire dépendre le mode simulé d'une variable déclarée pour cela, jamais de
l'environnement d'exécution : c'est la confusion entre « développement » et
« simulation permise » qui a ouvert le passage.

**L'enseignement.** Une fonctionnalité simulée n'est pas neutre. Tant qu'elle
n'est qu'une maquette d'interface, elle ne trompe personne ; dès qu'elle est
câblée à une route qui délivre un jeton, elle devient un contournement. Le
mémoire décrit par ailleurs le simulateur d'identité de MOSIP remplacé par un
registre réel (§ 4.4) : le même raisonnement n'avait pas été tenu jusqu'au bout
sur la connexion biométrique.

### 5.5.6 Les incompatibilités d'interopérabilité

L'intégration des composants MOSIP a fait apparaître douze incompatibilités entre
systèmes pourtant conformes aux mêmes normes (tableau 5.6).

**Tableau 5.6 — Incompatibilités rencontrées et leur nature**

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
| 10 | Types proposés annoncés en liste (brouillon 11) ou en objet (brouillon 13) | versions concurrentes d'un même brouillon |
| 11 | Étiquette de format `jwt_vc_json-ld` refusée comme inconnue | vocabulaire fermé par un schéma |
| 12 | Vérificateur n'acceptant que le JSON-LD, le code portant un JWT | formats concurrents d'un même modèle |

Aucune ne provient d'une erreur de programmation. Toutes proviennent d'espaces
que les normes laissent ouverts, ou de divergences entre normes voisines.

Les trois dernières méritent un commentaire, car elles prolongent le constat
au-delà de l'émission.

La **dixième** oppose deux versions du *même* brouillon : OpenID4VCI nomme les
types proposés `credentials_supported` dans sa onzième révision et
`credential_configurations_supported` dans la treizième. Les portefeuilles ne
lisent pas tous la même, et n'annoncer qu'une seule forme en écartait
silencieusement une partie — sans message d'erreur, le portefeuille se contentant
de ne rien trouver à télécharger. La plateforme publie donc les deux.

La **onzième** illustre l'effet inverse d'une norme trop ouverte : une norme
fermée. Le langage *Presentation Exchange*, qui décrit ce qu'un vérificateur
réclame, valide sa propre requête contre un schéma n'admettant que des étiquettes
connues. Déclarer `jwt_vc_json-ld`, pourtant conforme au modèle W3C, faisait
rejeter la demande entière.

La **douzième** est la plus instructive, parce qu'elle porte sur la vérification
elle-même. Le code imprimé sur les documents délivrés contient l'attestation au
format JWT ; Inji Verify, dans la version déployée, ne valide que le format
JSON-LD. Vérifié : le même point d'entrée accepte une attestation JSON-LD de la
plateforme — *toutes vérifications réussies* — et refuse la forme JWT du même
émetteur. Ce n'est donc pas la signature qui est en cause, c'est le format. Un
document peut ainsi être parfaitement authentique et déclaré invalide par un
vérificateur officiel, ce qui est exactement le risque que ce chapitre décrit.

---

## 5.6 La plateforme de la mairie à l'épreuve

### 5.6.1 Les tests d'acceptation

L'étude de la plateforme de la mairie fixait, avant toute ligne de code, dix
tests d'acceptation. J'en ai ajouté un onzième au dernier lot, quand le registre
a reçu des droits par poste. Ils sont écrits dans un script unique, rejouable, qui
passe par les mêmes interfaces qu'un citoyen, un agent et un officier — le dépôt
par le guichet, l'instruction et la signature à la mairie — et par un vérificateur
extérieur, Inji Verify (tableau 5.7).

**Tableau 5.7 — Les tests d'acceptation de la plateforme de la mairie**

| # | Ce qui doit être vrai | Comment c'est éprouvé | Résultat |
|---|---|---|---|
| 1 | Un dossier transmis deux fois ne crée qu'un dossier | deux dépôts, puis cinq simultanés | un seul dossier |
| 2 | Un dépôt sans clé de service est refusé | sans signature, autre clé, signature rejouée | trois refus |
| 3 | Un parent inscrit dans la filiation obtient « confirmé » | père relié à l'enfant au registre | confirmé, sans nom conservé |
| 4 | Sans lien au registre, pas de signature sans décision de l'agent | filiation non reliée | « à vérifier » ; transmission refusée sans justification |
| 5 | L'officier qui a instruit ne signe pas | signature par l'instructeur, puis par un autre | refus, puis signature ; la base refuse aussi |
| 6 | L'acte porte l'agent et l'officier, infalsifiables | modification de chacun des deux noms | refusée par la mairie et par Inji Verify |
| 7 | Le guichet refuse un faux acte porté par un message authentique | acte signé par la clé de l'État ; acte modifié | deux refus, demande inchangée |
| 8 | Guichet arrêté pendant la signature : acte remis une fois | arrêt du guichet, signature, redémarrage | remis au retour, une seule fois |
| 9 | Un acte révoqué par la mairie est refusé par Inji Verify | révocation, vérification, rétablissement | refusé, puis de nouveau accepté ; liste de l'État inchangée |
| 10 | Le guichet ne peut plus signer au nom de la mairie | quatre chemins de signature ; émission interne | tous refusés |
| 11 | Le poste de la mairie ne fait que consulter | droits du poste ; journal du registre | consultation seule |

Les onze tests passent. Le tableau ne dit pas tout, et ce qui manque est
instructif : le premier passage n'en comptait que dix. Le test 8 attendait que
l'événement portant l'acte ait déjà été tenté pendant l'arrêt du guichet. Il ne
l'avait pas été, parce qu'un événement plus ancien du même dossier attendait
devant lui — et que la file, à dessein, ne laisse pas un événement en dépasser un
autre. Le système avait raison, le test avait tort. C'est l'exacte illustration du
§ 5.8.2 : il faut vérifier **quelle** partie du système répond, et non seulement
**qu'elle** répond.

### 5.6.2 Ce que la seconde autorité a révélé

Déployer une seconde autorité a mis au jour cinq défauts que la première seule ne
laissait pas voir.

**Un acte d'enfant sortait au nom du parent.** L'acte était composé à partir de
l'identifiant du demandeur. Le défaut était de modèle, non de code : il a disparu
avec la distinction entre la personne qui demande et celle sur qui l'acte porte.

**La copie du portefeuille échappait à la révocation communale.** Re-signée par
l'État, à une position de la liste de l'État, elle restait valide quand la mairie
révoquait l'acte. Elle est désormais remise telle que la mairie l'a signée.

**Le registre ne distinguait pas les postes.** Le poste d'une autre autorité
pouvait lister les individus et écrire une filiation. Il ne peut plus que lire une
identité dont il connaît l'UIN.

**Les pièces des citoyens n'étaient pas conservées.** Stockées dans le conteneur,
elles disparaissaient à chaque reconstruction ; vingt-sept demandes désignent des
fichiers perdus, dont certains l'ont été par mes propres reconstructions au cours
de ces travaux.

**Un contrôle trop strict est aussi un défaut.** La première version de la
vérification des actes, au guichet, comparait leurs deux formats champ à champ
dans l'ordre d'écriture ; elle a refusé le premier acte authentique que la mairie
lui a remis. Laissée en l'état, elle aurait refusé tous les actes — une sécurité
qui ne laisse rien passer n'en est pas une. L'événement refusé a été abandonné par
la mairie, comme prévu, puis relancé après correction : le mécanisme de reprise a
ainsi été éprouvé sur un cas réel avant de l'être par un test.

### 5.6.3 Ce qui reste à démontrer

**Le jeu de données est celui d'une démonstration.** Le registre compte deux
personnes enrôlées, dont les parents ne sont pas reliés par leur identifiant. Le
résultat « confirmé » n'a pu être démontré qu'en reliant un instant un père à son
enfant, puis en rétablissant la donnée.

**Les actes repris ne sont pas suivis par le guichet.** La mairie peut révoquer les
actes signés avant le déplacement de la clé, et la liste publiée en tient compte ;
mais ces actes n'ayant pas de dossier à la mairie, aucun événement n'en informe le
guichet, dont l'affichage reste en retard sur la liste.

**Les secrets sont ceux d'un banc d'essai.** Les clés de partenariat et la clé de
consultation du registre utilisées pour ces tests ont été tirées au hasard pour
eux ; les clés de démonstration doivent être remplacées avant toute présentation
publique.

---

## 5.7 La plateforme du transport à l'épreuve

### 5.7.1 Les tests conduits

La plateforme du transport n'a pas encore le recul de onze tests
d'acceptation écrits avant la première ligne de code, comme la mairie (§ 5.6.1) :
elle est plus récente. Ce qui suit rend compte de ce qui a été effectivement
éprouvé, ni plus ni moins (tableau 5.8).

**Tableau 5.8 — Ce qui a été éprouvé sur la plateforme du transport**

| # | Ce qui doit être vrai | Comment c'est éprouvé | Résultat |
|---|---|---|---|
| 1 | Le circuit complet aboutit, de l'identité au document signé | dépôt, instruction déclarative, signature, affichage agent | abouti, à plusieurs reprises |
| 2 | Un document authentique est accepté par un vérificateur externe | l'attestation réelle, soumise au point de vérification public | signature valide, authentique |
| 3 | Un document falsifié est rejeté par le même vérificateur | une copie modifiée (catégorie B remplacée par C) | signature invalide, rejeté |
| 4 | Le document s'emporte dans un portefeuille tiers | Altme, après correction du point de jeton (§ 5.7.2) | abouti |

Ce tableau est plus court que celui de la mairie pour une raison de méthode, non
de rigueur : il ne rapporte que des résultats observés, quand certaines
propriétés — la séparation des tâches entre l'agent et le directeur, en
particulier — reposent sur le même mécanisme de base que celui déjà éprouvé pour
la mairie (tableau 5.7, test 5), et n'ont pas été reéprouvées indépendamment ici.

### 5.7.2 Ce qu'une troisième autorité a révélé

Déployer une troisième autorité, et la confronter au bout à un portefeuille et à
un vérificateur réels, a mis au jour trois défauts qu'une simple démonstration
interne ne laissait pas voir.

**Le point de jeton annoncé ne correspondait pas à la route servie.** Les
métadonnées OpenID4VCI promettaient un jeton à une adresse que la passerelle ne
reconnaissait qu'à la condition d'un chemin plus long. Le portefeuille lisait
l'offre, affichait le compte à rebours, puis échouait en silence à l'étape
suivante — un symptôme qui pointait d'abord vers le code pré-autorisé, pas vers
l'adresse qui le recevait. Corriger l'annonce, sans toucher à la route
elle-même, a suffi.

**Le code imprimé n'était pas fait pour être lu.** Le code QR du verso portait,
compressée, l'attestation entière — photo du titulaire comprise, donc plus dense
que celle des autres documents — mais rendu à moins de la moitié du seuil déjà
documenté ailleurs dans le code pour ce niveau de densité, et sans la marge de
silence qu'exige la norme. Le défaut n'était pas cryptographique : le document
était valide, et illisible.

**Le liage du porteur n'était pas reconnu.** Le vérificateur ne savait résoudre
que les identifiants de nos propres autorités (`did:web`) — jamais celui, de
méthode différente (`did:jwk`), que le portefeuille du citoyen forge lui-même
pour signer sa présentation. La présentation échouait avant même d'examiner la
preuve, sur une méthode d'identifiant que rien, dans le code, n'avait prévu de
résoudre.

Les trois défauts partagent un trait : aucun ne touchait à la signature de
l'attestation elle-même, qui restait valide de bout en bout. Chacun portait sur
la **chaîne qui mène jusqu'à elle** — l'échange de jeton, la lisibilité du
support, la résolution de l'identifiant du porteur — et c'est bien cette chaîne
que seule une confrontation à des logiciels réellement tiers pouvait éprouver.

### 5.7.3 Ce qui reste à démontrer

**La correction du liage du porteur n'a été vérifiée qu'isolément.** La
résolution du `did:jwk` a été reconstruite et testée seule, hors du parcours de
présentation complet ; sa confirmation en conditions réelles, portefeuille contre
vérificateur, restait à rejouer au moment de la rédaction.

**Le jeu de données reste celui d'une démonstration.** Comme pour la mairie
(§ 5.6.3), les comptes, les clés de partenariat et les dossiers instruits sont
ceux d'un banc d'essai, pas d'un centre en exploitation.

---

## 5.8 Discussion : conformité et interopérabilité

### 5.8.1 Ce que les standards laissent ouvert

Le tableau 5.6 appelle une conclusion qui dépasse le cadre de ce projet.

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

### 5.8.2 Le rôle du test négatif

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

### 5.8.3 Portée et limites de ces enseignements

Ces conclusions valent pour ce qu'elles sont : l'observation d'un cas, sur une
version donnée de logiciels donnés, dans un déploiement local. Elles ne
constituent ni une évaluation de MOSIP, ni un audit de sécurité.

Plusieurs des difficultés rencontrées — la distinction entre adresse réseau et
adresse d'identité, notamment — sont propres à un déploiement conteneurisé sur
une machine unique et disparaîtraient dans une installation où chaque service
porte un nom de domaine.

---

## 5.9 Bilan

### 5.9.1 Les objectifs de validation atteints

**Tableau 5.9 — Synthèse de la validation**

| Élément validé | Moyen | Résultat |
|---|---|---|
| Parcours d'authentification MOSIP | 8 appels d'API | complet |
| Stabilité et unicité des identifiants | banc cryptographique | établies |
| Émission dans deux formats | banc cryptographique | conforme |
| Résistance à la falsification | 6 altérations | toutes rejetées |
| Vérification par un tiers | Inji Verify | positive |
| Rejet d'un faux par un tiers | Inji Verify | positif |
| Délivrance à un portefeuille tiers | Inji Web | aboutie |
| Délivrance à un portefeuille mobile | portefeuille tiers | aboutie |
| Les cinq conditions de vérification | 5 attaques simulées | toutes refusées |
| Cycle de révocation | liste d'état publiée | bit suivi dans les deux sens |
| Rotation de la clé de l'État | 20 attestations | révoquées et réémises |
| Traçabilité des accès | base de données | vérifiée |
| Plateforme de la mairie | 11 tests d'acceptation | tous réussis |
| Faux actes portés par un message authentique | 4 falsifications | toutes refusées |
| Révocation par la seconde autorité | Inji Verify | constatée, puis levée |
| Plateforme du transport | circuit complet, vérification externe | abouti (tableau 5.8) |
| Liage du porteur (`did:jwk`) depuis un portefeuille tiers | Altme, puis résolveur reconstruit | corrigé ; reconfirmation en conditions réelles non rejouée |

### 5.9.2 Les limites de cette validation

Sept réserves doivent être formulées.

**Un défaut reste ouvert.** La connexion « par empreinte » du § 5.5.5 délivre un
jeton de session sur la seule foi de l'identifiant national, et contourne ainsi
l'authentification déléguée au registre. Le dispositif décrit dans ce mémoire est
donc démontré, mais il n'est pas le seul chemin d'entrée tant que cette route
subsiste.

**Le registre n'est pas à l'échelle nationale.** Il a d'abord été celui que
fournit MOSIP, puis il a été remplacé par un registre écrit pour ce travail,
décrit au § 4.12 : l'enrôlement y repose sur une biométrie réellement capturée et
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

**Le portefeuille ne montre pas qui demande.** L'essai avec le portefeuille
mobile Empe l'a fait apparaître : le citoyen voit quel document lui est réclamé,
et consent ou refuse, mais le nom du demandeur ne s'affiche pas. Ce nom n'est
d'ailleurs que déclaré — saisi par la personne qui ouvre la session — et la
demande est signée par la clé de l'État, commune à tous les vérificateurs. Un
portefeuille qui l'afficherait comme une identité prouvée se prêterait à
l'hameçonnage ; le § 4.8.1 en détaille les causes.

**Les plateformes partenaires reposent sur un jeu de démonstration.** Deux
personnes enrôlées, des parents non reliés au registre, des clés tirées pour les
essais : les § 5.6.3 et § 5.7.3 en dressent la liste, pour la mairie comme pour
le transport. Les deux circuits sont démontrés ; leur exercice sur un état civil
ou un parc de permis réels ne l'est pas.

**Ces travaux ne constituent pas un audit de sécurité.** Ils portent sur le
chemin nominal et sur un ensemble limité de falsifications ; ils ne comportent ni
test de charge, ni analyse des conditions de concurrence, ni revue des
dépendances.

### 5.9.3 Conclusion du chapitre

La validation conduite dépasse la vérification du bon fonctionnement. Elle a
transformé le prototype sur trois plans.

Elle a **révélé quatre défauts de sécurité réels, dont trois sont corrigés**. Le
premier, invisible à l'usage comme à deux vérificateurs indépendants, tenait à ce
que la signature ne couvrait pas les champs qu'elle paraissait couvrir. Le
deuxième tenait à la clé elle-même, reconstructible depuis une graine devinable —
établi en la reconstruisant, puis corrigé par une rotation complète assortie de
la révocation des attestations concernées. Le troisième tenait à la liste d'état,
vérifiée sur sa signature mais non sur son signataire, ce qui permettait à un
document de désigner une liste complaisante ; il n'est apparu qu'en déployant une
seconde autorité émettrice. Le quatrième, **non corrigé à ce jour**, tient à une
connexion biométrique simulée qui délivre un jeton de session sur la seule foi de
l'identifiant national.

Les trois premiers ont une parenté qui mérite d'être relevée : dans chacun,
**la cryptographie fonctionnait parfaitement**. Ce qui était en défaut n'était pas
l'algorithme mais ce qu'on lui faisait couvrir, la manière dont on en gardait la
clé, et le lien qu'on négligeait de vérifier entre un document et la liste qui le
gouverne.

Le quatrième est d'une autre nature, et c'est ce qui le rend instructif : aucune
faiblesse cryptographique n'y est en cause. Un chemin simulé, laissé ouvert à
côté du dispositif éprouvé, suffit à le contourner entièrement. La sécurité d'un
système se mesure à sa porte la plus faible, et non à celle qu'on a le mieux
étudiée.

La seconde autorité en a révélé d'autres, corrigés à mesure (§ 5.6.2) : une copie
de portefeuille qui échappait à la révocation communale, un registre qui ne
distinguait pas les droits de ses postes. Ils confirment la même leçon : c'est en
ajoutant un acteur qu'on découvre ce que le système tenait pour acquis.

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
développée réunit six services administratifs relevant de deux autorités — la
Mairie de Conakry (certificat de naissance, déclarations de naissance, de
décès, de mariage et de résidence) et le ministère des Transports (permis de
conduire) —, quatre parcours d'authentification, une identité souveraine
reposant sur une
cryptographie réelle, un consentement à trois niveaux de granularité, un journal
d'accès consultable par le citoyen, un portefeuille et un assistant documentaire —
soit environ **31 800 lignes** de code hors bibliothèques.

Elle a surtout été **confrontée** : les composants officiels de l'écosystème
MOSIP ont été déployés localement, et la plateforme mise en dialogue avec eux.
Trois d'entre eux ont validé le travail sans qu'aucune liaison privilégiée ne les
relie à lui — un service d'authentification national, un vérificateur
d'attestations et un portefeuille tiers.

Elle a été **éprouvée** par des tests d'interfaces portant autant sur les
échecs attendus que sur les succès.

Elle a enfin accueilli une **seconde autorité**. L'état civil relève de la
commune, non de l'État : la Mairie de Conakry a reçu sa propre plateforme, sa
base, ses comptes et sa clé. Un agent y instruit, un officier y signe, le Code
civil y est appliqué — jusqu'au contrôle de qui peut obtenir l'acte d'autrui —, et
le guichet ne fait plus que transmettre, puis vérifier ce que la mairie lui remet.
Onze tests d'acceptation, dont un vérificateur MOSIP indépendant, l'ont validée.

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
qu'aucune démonstration n'aurait montrés — **quatre défauts de sécurité réels**,
dont trois sont corrigés. Le plus instructif était une **faille de couverture de
signature** : un défaut de déclaration du vocabulaire faisait que certains
attributs, présents dans l'attestation et affichés à l'écran, n'étaient en
réalité **pas couverts par la signature**. Une attestation falsifiée était
acceptée — par ma plateforme comme par un vérificateur officiel indépendant.

Les deux suivants tiennent à ce qui entoure la signature plutôt qu'à elle : une
clé d'État recalculable depuis une graine publiée, et une liste de révocation
dont on vérifiait la signature sans vérifier **de qui** elle émanait — ce dernier
n'étant apparu qu'en déployant une seconde autorité émettrice, la commune
signant les actes de naissance. Le quatrième, resté ouvert, ne doit rien à la
cryptographie : une connexion simulée laissée branchée à côté du dispositif
éprouvé suffit à le contourner.

Trois enseignements s'en dégagent.

**La conformité aux normes ne garantit pas l'interopérabilité.** Deux
implémentations peuvent être chacune conformes et néanmoins incapables de
dialoguer, lorsque les normes laissent des points ouverts ou lorsque deux
spécifications voisines décrivent le même objet différemment.

**Le test négatif révèle ce que le test positif dissimule.** Un système qui
accepte ce qu'il doit accepter n'a rien prouvé tant qu'on n'a pas vérifié qu'il
refuse ce qu'il doit refuser. La faille décrite plus haut n'a été trouvée que
parce que la validation cherchait des échecs.

**Une hypothèse simplificatrice cache les défauts qu'elle rend sans objet.** Tant
qu'un seul émetteur signait, contrôler l'identité du signataire d'une liste de
révocation ne servait à rien ; la question ne se posait pas, donc le contrôle
manquait sans qu'on le voie. C'est en supprimant l'hypothèse — en déployant une
seconde autorité — que le défaut est apparu. Généraliser n'est pas seulement
étendre un système : c'est aussi l'éprouver.

---

## 3. Les limites

Un travail dont on ne connaît pas les limites n'est pas achevé. Huit doivent être
énoncées.

**Un défaut de sécurité reste ouvert.** La connexion « par empreinte » simule le
capteur et délivre une session sur la seule foi de l'identifiant national, lequel
n'est pas un secret. Le dispositif d'authentification décrit dans ce mémoire est
démontré, mais il n'est pas le seul chemin d'entrée tant que cette route subsiste
— et une porte laissée ouverte à côté d'une serrure éprouvée annule le bénéfice
de la serrure.

**Les besoins n'ont pas été recueillis sur le terrain.** Ils procèdent d'une
analyse documentaire. Une enquête auprès d'agents et d'usagers ferait apparaître
des contraintes de procédure que cette méthode ne révèle pas. Le prototype vaut
comme démonstration de faisabilité technique, non comme spécification d'un
système prêt à déployer.

**Le registre n'est pas à l'échelle nationale.** Écrit pour ce travail et
substitué au simulateur de MOSIP, il enrôle sur une biométrie réellement
capturée — mais d'une seule modalité, le visage, et sans l'épreuve d'une
population entière ni celle des procédures d'état civil qui entourent un
enrôlement réel.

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

**Le citoyen ne sait pas à qui il présente.** Le portefeuille lui montre quel
document on lui réclame, et rien ne part sans son accord ; mais le nom du
demandeur n'est que déclaré, et la demande est signée par la clé de l'État,
commune à tous les vérificateurs. Le consentement porte donc sur le document,
non sur le destinataire — ce qui en retranche une part essentielle.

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

**Publier la liste de révocation à une adresse stable.** Cette adresse est
gravée dans chaque attestation au moment de la signature ; elle doit donc
rester joignable aussi longtemps que vivent les attestations qui la portent.
L'adresse provisoire employée ici suffit à la démonstration, non à un service
public.

### 4.2 À moyen terme

**Confier la clé au citoyen.** Faire naître la clé dans le portefeuille du
citoyen plutôt que de la dériver côté serveur — avec la question, alors centrale,
des procédures de récupération.

**Adopter la divulgation sélective.** Les formats permettant de ne révéler qu'un
attribut — prouver la majorité sans révéler la date de naissance — prolongeraient
naturellement la logique du consentement défendue ici.

**Donner une identité aux vérificateurs.** La présentation vérifiable a été
réalisée, mais sous une forme où la plateforme vérifie pour le compte de tous,
avec la clé de l'État : le nom du demandeur n'y est que déclaré, et le citoyen
ne peut savoir à qui il présente son document. Il faudrait que chaque
vérificateur — banque, employeur, administration — dispose de sa propre
identité, établie par une autorité, et signe lui-même ses demandes. Le
portefeuille pourrait alors afficher un nom prouvé, et refuser celui d'un
inconnu. Cette perspective soulève une question que ce mémoire n'a pas
traitée, et qui n'est pas seulement technique : **qui accrédite les
vérificateurs, et selon quels critères** — car accréditer, c'est aussi décider
qui aura le droit de demander à un citoyen de prouver son identité.

**Faire dresser l'acte par la mairie, et non seulement le copier.** La plateforme
de la mairie délivre des copies d'actes déjà inscrits au registre. L'étape
suivante est la déclaration de naissance elle-même — dans le délai que fixe le
Code civil, et, au-delà, la transcription du jugement supplétif —, qui ferait de
la mairie l'auteur de l'acte et plus seulement son copiste.

**Donner à chaque autorité sa plateforme.** Le modèle de la mairie — une base
sans copie des personnes, une clé propre, une liste de révocation propre, des
échanges signés avec le guichet — vaut pour tout ministère qui délivre un titre.
Le guichet deviendrait alors ce que son nom promet : un point d'accès, et non le
dépositaire de toutes les autorités.

### 4.3 À plus long terme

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

**[28]** W3C, *Bitstring Status List v1.0*, W3C Recommendation, 15 mai 2025.
Éditeurs : M. Sporny, D. Longley, M. Prorock, M. Alkhraishi.
https://www.w3.org/TR/vc-bitstring-status-list/

---

## F. Travail comparable

**[29]** C. HOUMADI, *Conception et développement d'une plateforme e-gouvernement
pour la digitalisation des services administratifs et l'amélioration de l'accès
des citoyens aux services publics : cas Comores*, mémoire de licence (DevOps et
Cybersécurité), École Centrale des Logiciels Libres et de Télécommunications
(EC2LT), dir. A. Nasry, 2025-2026.

---

## G. Programmes et plateformes consultés en 2026

**[30]** Guinéenews, *Décret : le colonel Mamadi Doumbouya crée l'ANDE*,
14 avril 2022, et *Décret : le colonel Doumbouya nomme les membres du CA de
l'Agence nationale de digitalisation de l'État*, 17 août 2022 — création et
gouvernance de l'ANDE ; *Guinée : Mamadi Doumbouya valide le décret sur la
signature numérique*, 19 août 2026 — rôle d'autorité compétente pour les
prestataires de certification électronique.
https://guineenews.org/2022/04/14/decret-col-mamadi-doumbouya-cree-lande/

**[31]** United Nations Department of Economic and Social Affairs, *E-Government
Development Index — Guinea Country Profile*, données 2024 (score 0,4006,
rang 160/193) et 2022 (score 0,3608, rang 162/193).
https://publicadministration.un.org/egovkb/en-us/Data/Country-Information/id/70-Guinea

**[32]** Irembo, *IremboGov — portail des services publics du Rwanda*, lancé en
2015. Consulté en octobre 2026. https://irembo.gov.rw/

**[33]** e-Sénégal, *Trouvez vos démarches administratives sans vous déplacer*,
portail Sénégal services. Consulté en octobre 2026. https://e-senegal.sn/

**[34]** Riigi Infosüsteemi Amet (RIA), *eesti.ee — Riigiportaal*, portail
national estonien exposant l'infrastructure X-Road [24] au citoyen. Consulté en
octobre 2026. https://www.eesti.ee/

---

## Annexe — correspondance avec les appels du texte

**Tableau B.1 — Où chaque référence est appelée**

| Emplacement | Objet | Références |
|---|---|---|
| § 1.2.2 | principe *once-only* | [21] |
| § 1.2.3 / § 2.1.1 | Estonie | [24], [34] |
| § 1.2.3 / § 2.1.1 | Inde | [22], [25] |
| § 1.2.3 | Rwanda (Irembo) | [32] |
| § 1.2.3 | Sénégal (e-Sénégal) | [29], [33] |
| § 1.3.3 / § 2.2.1 | origine et gouvernance de MOSIP | [15], [26] |
| § 1.3.4 | cadre juridique guinéen | [19] |
| § 1.3.4 | ANDE | [30] |
| § 1.3.4 | indice de l'administration en ligne (EGDI) | [31] |
| § 1.3.4 | PN-RAVEC | [23] |
| § 2.2.3 | suite Inji | [17] |
| § 2.3 | modèle auto-souverain | [1], [2], [27] |
| § 2.3.3 | formats d'attestation | [2], [14] |
| § 2.3.4 | canonicalisation JSON-LD | [3], [4] |
| § 2.4.1 | OpenID Connect | [5], [9], [12] |
| § 2.4.2 | OpenID4VCI | [7] |
| § 2.4.3 | OpenID4VP | [8] |
| § 2.4.4 | révocation et listes d'état | [28] |
| § 2.4.5 | deux familles de métadonnées | [6], [13] |
| § 2.5.2 | Veramo | [18] |
| § 2.6.1 | consentement, cadre juridique | [19], [20] |
| § 2.7.2 | travail comparable (plateforme municipale) | [29] |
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
recherche documentaire propre, que ce mémoire n'a pas conduite. Les
rapprochements avec le Rwanda et le Sénégal reposent, eux, sur une consultation
directe des portails en octobre 2026 [32], [33] — un constat d'usage, daté, et
non une évaluation indépendante de ces plateformes.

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
illustrent le propos du § 5.8.1 : la norme laisse ces champs libres, mais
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
MOSIP n'acceptent que la première. C'est l'une des douze incompatibilités du
tableau 5.5.

**Le test 6** est celui qui compte. Un banc qui ne vérifie que les cas nominaux
ne prouve rien : c'est en éprouvant le rejet d'une attestation falsifiée que la
faille du § 5.5.1 a été découverte — à l'époque, ce test **passait** alors qu'il
aurait dû échouer.

---

## Annexe F — Déroulement d'un enrôlement au registre national

Séquence des appels qu'un poste d'enrôlement adresse au service
`registre-national` (FastAPI/Python), depuis l'ouverture de session jusqu'à
l'attribution — ou le refus — d'un UIN. Les seuils cités sont les valeurs par
défaut du module (`config.py`, `gabarit.py`) ; chaque étape est journalisée
(`db.journaliser`) avec l'acteur, l'IP et, selon le cas, le score ou la
décision.

```
ÉTAPE 1 — Connexion du poste
  POST /session  { identifiant, cle }
  → jeton de courte durée, droits portés par le poste :
      ENROLEMENT (tout) ou, séparément, CONSULTATION / DECLARATION
      (un poste de mairie, par exemple, n'a que ces deux derniers)
  Message d'échec identique, identifiant inconnu ou clé fausse :
  distinguer les deux permettrait d'énumérer les postes.

ÉTAPE 2 — Ouverture du dossier
  POST /individus
  { nom, prenom, date_naissance, lieu_naissance, sexe, telephone, email }
  → { statut: "EN_COURS", uin: null }
  Aucun UIN n'est attribué ici — il se mérite après la déduplication.

ÉTAPE 3 — Capture du visage
  (a) simple      POST /individus/{id}/capture         (1 image)
  (b) avec vivacité :
        GET  /vivacite/defi                  → mouvement tiré au hasard
        POST /individus/{id}/capture-vivante (≥ 2 images, mouvement imposé)

  Verdict ACCEPTEE si score_qualite ≥ SEUIL_QUALITE (9.0 par défaut) ;
  sinon HTTP 422, motif renvoyé. La capture est enregistrée même en cas
  d'échec — c'est ce qui permet d'expliquer un refus et de repérer après
  coup un poste qui produit des images inexploitables.
  Anti-usurpation actif par défaut (ANTI_USURPATION=true) : seule la
  capture-vivante vérifie qu'une tête a suivi le mouvement demandé — une
  photographie ne tourne pas la tête, là où l'analyse passive ne tranche
  que les cas nets.

ÉTAPE 4 — Extraction du gabarit
  POST /individus/{id}/gabarit
  Prend la dernière capture ACCEPTEE, exige exactement un visage détecté,
  extrait un vecteur avec le modèle SFace (dimension 128), l'enregistre
  dans biometrie.gabarit. Dérive aussi le portrait (photo d'identité
  recadrée) posé sur etat_civil.individu, PUIS efface l'image brute de la
  capture (image_transitoire = NULL, image_effacee_motif = 'EXTRACTION') :
  un gabarit ne permet pas de reconstituer un visage exploitable, une
  photographie si — l'effacement fait partie de l'opération, il n'est pas
  différé.

ÉTAPE 5 — Déduplication 1:N
  POST /individus/{id}/dedupliquer
  Compare le gabarit candidat à tous les gabarits actifs du même modèle et
  de la même modalité, appartenant à des individus ENROLE, EN_COURS ou
  LITIGE (jamais REJETE). Les gabarits d'un autre modèle sont comptés,
  jamais comparés.

      distance ≤ 0.55 (SEUIL_DOUBLON)  → DOUBLON  : statut REJETE
      distance ≥ 0.72 (SEUIL_NOUVEAU)  → NOUVEAU  : UIN attribué, statut ENROLE
      entre les deux                   → LITIGE   : en attente d'un agent

ÉTAPE 6 — Adjudication d'un litige (zone intermédiaire seulement)
  GET  /litiges                        → rapprochements en LITIGE, sans
                                          décision d'agent
  POST /litiges/{dedup_id}/trancher  { decision: DOUBLON|NOUVEAU, agent }
      DOUBLON → statut REJETE
      NOUVEAU → UIN attribué, statut ENROLE
  C'est exactement ce que MOSIP appelle l'« adjudication manuelle », que
  la spécification laisse explicitement à l'implémenteur.

ÉTAPE 7 — Filiation (seulement pour un acte de naissance)
  PUT /individus/{id}/filiation
  Remplace — n'accumule pas — père, mère, déclarant et lieu de naissance
  détaillé : sans cela, le document dit plus que la donnée ne permet,
  et c'est ce qui distingue un acte de naissance d'un simple extrait
  d'identité.

ÉTAPE 8 — Consultation par UIN
  GET /identite/{uin}
  Réservé aux postes qui connaissent déjà l'UIN parce que le citoyen le
  leur a présenté (parcours de connexion directe par OTP). Un service qui
  passe par e-Signet reçoit un pseudonyme et ne doit jamais l'utiliser.
  Renvoie l'identité civile, la filiation, le portrait encodé et le
  nombre de mariages actifs ; journalise CONSULTATION_IDENTITE avec le
  demandeur — savoir qui a interrogé le registre, et sur qui, fait partie
  de la traçabilité.
```

### Transitions de statut

```
EN_COURS ──dédup NOUVEAU──────────────────────────▶ ENROLE
EN_COURS ──dédup DOUBLON───────────────────────────▶ REJETE
EN_COURS ──dédup zone intermédiaire───────────────▶ LITIGE
LITIGE   ──agent tranche NOUVEAU──────────────────▶ ENROLE
LITIGE   ──agent tranche DOUBLON──────────────────▶ REJETE
ENROLE   ──déclaration de décès (hors enrôlement)──▶ DECEDE
```

### Ce que cette séquence montre

L'UIN n'est jamais choisi par un agent ni déclaré par le citoyen : il n'existe
qu'à l'issue de la comparaison biométrique, ou de l'adjudication qui la
prolonge quand elle ne tranche pas d'elle-même. C'est cette règle — pas de
second UIN pour un visage déjà connu — qui fonde l'unicité de l'identifiant
national, et donc tout ce que la plateforme construit par-dessus.

La zone intermédiaire (0,55 à 0,72) n'est pas un compromis technique secondaire :
c'est l'aveu qu'une distance vectorielle seule ne tranche pas tous les cas, et
qu'un désaccord entre deux mesures voisines doit rester visible pour un agent
plutôt que d'être arbitré en silence par un seuil unique.
