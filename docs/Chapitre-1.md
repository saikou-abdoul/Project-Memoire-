# CHAPITRE 1 — CONTEXTE ET PROBLÉMATIQUE

> **Note de rédaction — à retirer avant impression.**
> Les références bibliographiques sont appelées par leur numéro entre crochets
> et détaillées dans la bibliographie. Deux passages restent sans données
> chiffrées, signalés par *[à sourcer]* ; les sources à privilégier sont l'Institut
> National de la Statistique, les rapports des ministères concernés, la Banque
> mondiale (indicateurs *Identification for Development*) et les publications de
> l'Union Africaine sur l'identité numérique. Les affirmations relatives aux
> expériences étrangères doivent également être appuyées par une référence.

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
d'enrôlement. C'est ce qui rend son étude accessible dans un cadre académique —
et ce mémoire en fournit une vérification, puisqu'il substitue au registre de
référence un registre écrit pour l'occasion, sans toucher au service
d'authentification (§ 1.5.2 et chapitre 4).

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
