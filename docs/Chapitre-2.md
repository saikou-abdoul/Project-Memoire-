# CHAPITRE 2 — ÉTUDE DES TECHNOLOGIES D'IDENTITÉ NUMÉRIQUE

> **Note de rédaction — à retirer avant impression.**
> Les numéros de version indiqués dans ce chapitre ont été relevés sur les
> composants effectivement déployés au cours de ce travail ; ils sont donc
> vérifiables. Les références sont appelées par leur numéro entre crochets et
> détaillées dans la bibliographie.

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
