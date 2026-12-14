# CHAPITRE 3 — ANALYSE ET CONCEPTION

> **Note de rédaction — à retirer avant impression.**
> Les six figures de ce chapitre sont dans `docs/figures/` (SVG vectoriel
> et PNG). Le § 3.1.1 énonce une limite de méthode qu'il faut assumer devant
> le jury plutôt que masquer.

---

Le chapitre précédent a établi ce que l'étude des technologies d'identité
numérique permet et ce qu'elle laisse ouvert. Celui-ci passe de l'analyse à la conception : recensement des besoins
(§ 3.1), cas d'utilisation (§ 3.2), modèle d'identité retenu (§ 3.3), conception
du consentement (§ 3.4), architecture logicielle (§ 3.5), modèle de données
(§ 3.6), principes de sécurité (§ 3.7), et la seconde autorité que l'état civil
exige : la mairie (§ 3.8).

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

## 3.9 Synthèse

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

**Deux autorités distinctes** pour ce qui relève de deux autorités : l'État
atteste l'identité, la commune délivre l'état civil, chacune avec sa base, sa clé
et sa liste de révocation — et un guichet qui transmet sans rien détenir de ce
qu'il transmet.

Le chapitre suivant expose la réalisation de cette conception — et, aussi
souvent, ce que la réalisation a appris à la conception.
