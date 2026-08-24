# ÉTUDE — Un registre national à enrôlement biométrique réel

## Conception d'un registre sous contrôle propre, en remplacement du simulateur MOSIP

> Étude de conception rédigée le 24 août 2026. Les exigences MOSIP citées
> proviennent de la documentation officielle ; les caractéristiques des
> bibliothèques ont été vérifiées sur leurs dépôts. Aucune ligne de code n'a
> encore été écrite : ce document est la spécification préalable.

---

# 1. Le point de départ

## 1.1 Ce que le mémoire dit aujourd'hui

Le § 5.7.2 énonce une réserve : « le registre d'identité demeure simulé ». Les
identités vivent dans le `mock-identity-system` fourni par MOSIP, dont je ne
maîtrise ni le code, ni le modèle de données, ni le processus d'enrôlement.

La chaîne d'authentification, elle, est réelle — e-Signet 1.8.0 déployé sans
modification. Mais l'objet même de l'authentification, l'identité, est emprunté.

## 1.2 L'objectif

Disposer d'un registre **dont j'écris le code, dont je détiens la base, et dont
l'enrôlement repose sur une biométrie réellement capturée, réellement comparée**.

## 1.3 Ce que « réel » peut vouloir dire — et ce qu'il ne peut pas

Il faut trancher cette ambiguïté d'entrée, sans quoi l'étude s'égare.

**Ce qui est atteignable** : une capture biométrique authentique, l'extraction de
gabarits, une comparaison 1:N à l'enrôlement détectant effectivement les doublons,
une détection d'usurpation, et le tout sur une base que je contrôle.

**Ce qui ne l'est pas** : la tenue à l'échelle d'une population nationale, la
précision d'un système certifié, l'adjudication manuelle des cas litigieux, et la
conformité aux procédures d'un état civil.

Le registre serait donc **le mien** et **réellement biométrique**, sans être
**national**. Cette distinction doit rester explicite jusque dans la soutenance.

---

# 2. Pourquoi la pile MOSIP complète est écartée

## 2.1 Les chiffres

**Tableau 2.1 — Besoins d'un pilote MOSIP contre la machine disponible**

| Ressource | MOSIP, déploiement pilote | Machine disponible | Écart |
|---|---|---|---|
| Mémoire vive | ~600 Go | 18 Go | **33×** |
| Stockage | 2 To SSD | 30 Go libres | **68×** |
| ABIS seul | 20 vCPU, 64 Go RAM, 256 Go SSD | — | — |

Ce n'est pas une question d'effort ou de patience : l'écart est d'ordre matériel.
Une location cloud équivalente représenterait plusieurs centaines d'euros
mensuels, hors du cadre d'un mémoire.

## 2.2 La chaîne que MOSIP impose

Le *registration processor* exécute les paquets d'enrôlement en étapes
indépendantes, réparties en pré-traitement, traitement et post-traitement :
réception du paquet, validation, validateurs opérateur et superviseur,
**déduplication démographique**, **appariement ABIS**, **déduplication
biométrique 1:N**, adjudication manuelle, allocation d'UIN, notification,
impression.

Deux points fixent la difficulté. La déduplication biométrique est
**obligatoire** — la documentation précise que tout paquet parvenu à la
déduplication démographique doit encore passer par elle. Et le système
d'adjudication manuelle est explicitement laissé « à construire par
l'implémenteur ».

## 2.3 Conclusion

MOSIP complet est écarté pour raison matérielle, ce qui est une justification
solide et vérifiable — bien préférable à un abandon implicite.

---

# 3. Ce qu'un registre biométrique doit faire

## 3.1 Les cinq fonctions

**Tableau 3.1 — Fonctions attendues**

| # | Fonction | Rôle |
|---|---|---|
| F1 | Capturer | acquérir l'échantillon biométrique |
| F2 | Évaluer la qualité | refuser un échantillon inexploitable |
| F3 | Extraire un gabarit | réduire l'échantillon à une représentation comparable |
| F4 | Dédupliquer (1:N) | vérifier que la personne n'est pas déjà enrôlée |
| F5 | Authentifier (1:1) | vérifier qu'une personne est bien celle qu'elle prétend |

F4 est la fonction qui donne son sens au registre. Sans elle, une même personne
peut obtenir deux identités, et l'unicité de l'identifiant national — le
fondement de tout le dispositif — s'effondre.

## 3.2 Les normes que MOSIP impose

Il serait dommage d'écrire un registre qui ignore les formats de l'écosystème
auquel il se raccorde.

**Tableau 3.2 — Normes MOSIP applicables**

| Modalité | Norme d'échange | Conteneur |
|---|---|---|
| Visage | **ISO/IEC 19794-5:2011**, critères de qualité **ICAO** | CBEFF XML (ISO 19785-3), type BDB **8** |
| Empreinte | ISO/IEC 19794-4:2011 | CBEFF XML, type BDB **7** |

L'interface du SDK biométrique de MOSIP définit par ailleurs cinq opérations :
initialisation, évaluation de qualité, extraction de gabarit, comparaison 1:1,
segmentation et conversion de format.

Aligner mes structures de données sur ces normes coûte peu et vaut beaucoup : il
sera possible d'écrire, en toute honnêteté, que le registre respecte les formats
d'échange de MOSIP même s'il n'en implémente pas la pile.

## 3.3 Les seuils de qualité de référence

MOSIP publie ses seuils, sur une échelle de 0 à 100 :

**Tableau 3.3 — Seuils de qualité MOSIP**

| Phase | Visage | Empreinte |
|---|---|---|
| Enrôlement | 9 | 40 |
| Authentification | 30 | 30 |

Ces valeurs servent de point de départ. Elles sont paramétrables chez MOSIP, et
elles le seront dans mon registre.

---

# 4. Le choix de la modalité

**Tableau 4.1 — Comparaison des trois modalités**

| Modalité | Matériel requis | Précision | Faisabilité ici |
|---|---|---|---|
| Empreinte | lecteur USB dédié | très bonne | pilotes macOS problématiques |
| Iris | capteur infrarouge | excellente | matériel indisponible |
| **Visage** | **webcam intégrée** | bonne | **immédiate** |

**Le visage est retenu**, pour une raison qui n'est pas seulement pratique : c'est
la seule modalité dont la capture est démontrable devant un jury, sans matériel
ni installation. Un examinateur peut se faire enrôler séance tenante.

La contrepartie doit être énoncée : le visage est la modalité la **moins précise**
des trois, et la plus exposée à l'usurpation par photographie. Le § 7.2 traite ce
point.

---

# 5. Le choix de la bibliothèque

## 5.1 Les candidats examinés

**Tableau 5.1 — Bibliothèques de reconnaissance faciale**

| Bibliothèque | Langage | Licence du code | Licence des modèles | État |
|---|---|---|---|---|
| `@vladmandic/face-api` | Node.js | MIT | MIT | **archivée** (février 2025) |
| InsightFace | Python | MIT | **recherche non commerciale** | maintenue |
| DeepFace | Python | MIT | variable selon le modèle | maintenue |

## 5.2 Le piège des licences

Ce point mérite mieux qu'une note de bas de page, car il touche au cœur du
mémoire.

**InsightFace** publie son code sous licence MIT, mais ses **modèles entraînés**
sont réservés à un usage de recherche non commerciale. Un usage commercial
suppose un accord séparé.

Pour un mémoire, cet usage est licite. Pour un **registre national**, il ne l'est
pas : un État ne peut pas fonder son identité civile sur un modèle dont la
licence lui interdit l'exploitation.

C'est une illustration inattendue et concrète de l'exigence de souveraineté
énoncée en BNF6 au chapitre 3. L'ouverture du code ne suffit pas ; il faut aussi
vérifier la licence des **modèles**, qui sont l'actif réel d'un système
biométrique.

**Cette observation mérite d'être portée au mémoire.** Elle montre que la
souveraineté logicielle a une dimension que la littérature technique évoque
rarement.

## 5.3 La solution retenue

**DeepFace**, sous licence MIT, avec un modèle dont la licence est permissive.

Quatre raisons.

Il **encapsule onze modèles** — VGG-Face, FaceNet, ArcFace, Dlib, SFace,
GhostFaceNet et d'autres — ce qui permet de comparer les performances et de
changer de modèle sans réécrire le service. Un mémoire y gagne un tableau de
mesures au lieu d'une affirmation.

Il fournit nativement la **recherche 1:N** — la fonction `find()` parcourt une
base, et une fonction `search()` accepte des index de voisins approchés pour les
grands volumes.

Il inclut un **module d'anti-usurpation**, activable par un simple paramètre.
C'est déterminant : sans lui, une photographie tenue devant la webcam suffirait à
tromper l'enrôlement.

Il est **maintenu**, contrairement à `face-api`.

## 5.4 La conséquence architecturale

DeepFace est en Python, ma plateforme en Node.js. Plutôt que de forcer une
cohabitation dans un même processus, le registre sera un **service distinct**.

Ce n'est pas un compromis : c'est cohérent avec le découpage déjà retenu au
chapitre 3, où chaque service correspond à une responsabilité qui, dans un
déploiement réel, relèverait d'une autorité distincte. Le registre national **est**
une autorité distincte.

---

# 6. L'architecture proposée

## 6.1 Vue d'ensemble

Un service `registre-national`, en Python, avec sa propre base PostgreSQL,
exposant deux familles d'interfaces.

**Tableau 6.1 — Les deux façades du registre**

| Façade | Destinataire | Contenu |
|---|---|---|
| Enrôlement | l'agent de la plateforme | capture, qualité, déduplication, attribution d'UIN |
| Identité | e-Signet, via son greffon | les sept points d'entrée du contrat déjà spécifié |

La seconde façade est déjà décrite dans le document *Spécification — Registre
national sous mon contrôle*. La présente étude porte sur la première.

## 6.2 Le modèle de données

**Tableau 6.2 — Entités du registre**

| Entité | Contenu |
|---|---|
| `individu` | UIN, état civil, statut, date d'enrôlement |
| `gabarit_biometrique` | UIN, modalité, gabarit, modèle utilisé, score de qualité |
| `capture` | horodatage, agent, score de qualité, verdict d'anti-usurpation |
| `deduplication` | UIN candidat, UIN rapproché, score, décision, agent |
| `journal_biometrique` | toute lecture ou comparaison, en insertion seule |

Trois décisions de conception méritent d'être défendues.

**Le gabarit est dissocié de l'individu.** Une personne peut porter plusieurs
gabarits — plusieurs modalités, plusieurs captures dans le temps, plusieurs
modèles. Confondre les deux interdirait de changer de modèle sans réenrôler la
population.

**Le modèle utilisé est stocké avec le gabarit.** Un vecteur produit par ArcFace
n'est pas comparable à un vecteur produit par FaceNet. Sans cette colonne, une
migration de modèle corromprait silencieusement toutes les comparaisons.

**La déduplication laisse une trace décidée.** Chaque rapprochement, accepté ou
rejeté, est consigné avec son score et son auteur. C'est ce qui rend le processus
auditable — et c'est précisément ce que MOSIP appelle l'adjudication.

## 6.3 Le flux d'enrôlement

**Tableau 6.3 — Les huit étapes**

| # | Étape | Refus possible |
|---|---|---|
| 1 | Saisie de l'état civil | champs manquants |
| 2 | Capture du visage | aucun visage détecté, plusieurs visages |
| 3 | Contrôle d'anti-usurpation | échantillon jugé non vivant |
| 4 | Évaluation de la qualité | score sous le seuil |
| 5 | Extraction du gabarit | — |
| 6 | **Déduplication 1:N** | **doublon détecté** |
| 7 | Attribution de l'UIN | — |
| 8 | Publication vers la plateforme | — |

L'étape 6 est le cœur du dispositif, et l'étape 3 sa condition de sérieux.

## 6.4 La déduplication 1:N

Le principe est simple : comparer le gabarit du candidat à tous les gabarits
enregistrés, et retenir les rapprochements dépassant un seuil.

À l'échelle d'un mémoire — quelques dizaines à quelques centaines d'individus —
une comparaison exhaustive par similarité cosinus suffit largement. La question
des index de voisins approchés ne se pose qu'au-delà de plusieurs dizaines de
milliers d'enregistrements, et sera mentionnée comme perspective plutôt que
traitée.

Trois issues possibles, et c'est là que la conception se joue :

| Score | Décision |
|---|---|
| au-dessus du seuil haut | **doublon** — enrôlement refusé |
| entre les deux seuils | **litige** — soumis à un agent |
| sous le seuil bas | **nouveau** — enrôlement accepté |

La zone intermédiaire n'est pas une faiblesse : c'est la reconnaissance qu'un
système biométrique ne décide pas seul. MOSIP l'appelle adjudication manuelle et
en fait un composant à part entière.

---

# 7. Les décisions délicates

## 7.1 Le seuil, et les deux erreurs

Tout système biométrique arbitre entre deux erreurs symétriques.

**Le faux rejet** — le système ne reconnaît pas une personne pourtant enrôlée.
Conséquence : un citoyen légitime se voit refuser un droit.

**La fausse acceptation** — le système confond deux personnes. Conséquence : une
identité usurpée, ou un doublon non détecté.

Abaisser le seuil réduit l'un et augmente l'autre. **Il n'existe pas de réglage
qui supprime les deux.**

Pour un registre d'identité, l'arbitrage n'est pas symétrique : mieux vaut
convoquer à tort un citoyen pour vérification que délivrer deux identités à la
même personne. Le seuil sera donc réglé **en faveur de la détection**, quitte à
produire des litiges.

Ce réglage doit être **mesuré, pas postulé**. Le § 10 en donne le protocole.

## 7.2 L'usurpation par photographie

Sans contre-mesure, une photographie présentée à la webcam est acceptée comme un
visage. C'est la faiblesse principale de la modalité retenue, et elle
disqualifierait le dispositif si elle n'était pas traitée.

DeepFace fournit un module d'anti-usurpation activable. Il sera **actif par défaut
et non désactivable** dans le parcours d'enrôlement.

Une réserve doit accompagner ce choix : un module d'anti-usurpation logiciel
résiste à une photographie imprimée, beaucoup moins à un écran de bonne qualité ou
à une vidéo. Les dispositifs sérieux ajoutent une capture en profondeur ou en
infrarouge, que le matériel disponible ne permet pas.

## 7.3 Stocker le gabarit, pas l'image

Le registre conservera les **gabarits**, non les photographies.

Un gabarit est un vecteur numérique dont on ne peut pas reconstituer un visage
exploitable. Une photographie, elle, est une donnée directement identifiante et
diffusable.

C'est l'application du principe de minimisation à la biométrie. La photographie
sera conservée le temps du traitement, puis effacée — l'étape 5 du flux étant le
dernier moment où elle est nécessaire.

## 7.4 Le problème propre à la biométrie : l'irrévocabilité

Un mot de passe compromis se change. **Un visage compromis ne se change pas.**

C'est la différence de nature entre un secret et une biométrie, et elle a une
conséquence de conception : la fuite d'une base de gabarits est un dommage
**définitif** pour les personnes concernées.

Trois mesures en découlent, à inscrire dès la conception : le chiffrement des
gabarits au repos, un journal en insertion seule de toute lecture, et la
séparation stricte entre la base des gabarits et celle de l'état civil, afin
qu'une compromission de l'une ne livre pas l'autre.

---

# 8. Le cadre juridique

Ce chapitre n'est pas décoratif : la biométrie est la catégorie de données la plus
protégée.

**En droit guinéen**, la loi **L/2016/037/AN** relative à la cybersécurité et à la
protection des données à caractère personnel s'applique. *[À vérifier : les
articles traitant spécifiquement des données biométriques et l'existence d'une
formalité préalable auprès de l'autorité de régulation.]*

**À titre de référence internationale**, le RGPD classe les données biométriques
traitées « aux fins d'identifier une personne physique de manière unique » parmi
les **catégories particulières** de son article 9 — dont le traitement est
interdit par principe, sauf exceptions limitativement énumérées, dont le motif
d'intérêt public substantiel prévu par la loi.

Trois conséquences pour la conception :

**Le consentement ne suffit pas** à fonder un enrôlement biométrique national. Il
faut une base légale — ce qui explique qu'un registre d'identité relève de la loi
et non d'un choix technique.

**La finalité doit être stricte.** Un gabarit collecté pour la déduplication ne
peut pas servir à autre chose. Mon architecture doit rendre cette limite
matérielle, pas seulement déclarative.

**La conservation doit être bornée**, ce qui justifie l'effacement de la
photographie après extraction.

> **Note pour le mémoire.** Ce dispositif serait, dans un cadre réel, soumis à
> autorisation. Le prototype est une démonstration technique sur des données de
> test ; il ne constitue ni un traitement de données réelles, ni un système
> déployable en l'état.

---

# 9. Le plan de réalisation

**Tableau 9.1 — Six étapes**

| # | Étape | Produit |
|---|---|---|
| 1 | Service Python et base dédiée | le squelette, sans biométrie |
| 2 | Capture et contrôle de qualité | une image exploitable, ou un refus motivé |
| 3 | Extraction de gabarit et stockage | des vecteurs en base, avec leur modèle |
| 4 | Déduplication 1:N et seuils | la détection de doublons |
| 5 | Anti-usurpation | le rejet d'une photographie |
| 6 | Raccordement à e-Signet | les sept points d'entrée du contrat |

Les étapes 1 à 5 constituent le registre. L'étape 6 le substitue au simulateur, et
relève de la spécification déjà rédigée.

**Estimation : deux à trois semaines** de travail effectif, l'étape 4 étant la
plus incertaine car elle demande des mesures et un réglage, non seulement du code.

---

# 10. Les critères d'acceptation

Un système biométrique ne se valide pas par une démonstration réussie. Il se
valide par des mesures, y compris négatives — c'est la démarche déjà retenue au
chapitre 5.

**Tableau 10.1 — Protocole de validation**

| # | Ce qui est éprouvé | Attendu |
|---|---|---|
| T1 | Même personne, deux captures distinctes | rapprochement détecté |
| T2 | Deux personnes différentes | aucun rapprochement |
| T3 | Réenrôlement d'une personne déjà enregistrée | **doublon détecté, enrôlement refusé** |
| T4 | Photographie présentée à la webcam | **rejetée par l'anti-usurpation** |
| T5 | Image floue ou mal cadrée | rejetée pour qualité insuffisante |
| T6 | Image sans visage | rejetée à la détection |
| T7 | Image contenant deux visages | rejetée pour ambiguïté |
| T8 | Comparaison entre modèles différents | refusée, non silencieuse |

**T3 est le critère décisif** : il démontre la fonction qui donne son sens au
registre.

**T4 est le critère de sérieux** : sans lui, la biométrie n'est qu'un ornement.

**T8 mérite une attention particulière.** C'est le genre de défaut qui passe
inaperçu jusqu'à ce qu'il produise des résultats faux — comme la faille de
couverture de signature rapportée au chapitre 5. Une comparaison entre gabarits de
modèles différents doit **échouer bruyamment**, jamais renvoyer un score.

Les seuils seront établis en mesurant les scores obtenus sur un jeu de test, non
en reprenant une valeur trouvée dans une documentation.

---

# 11. Ce que cela change pour le mémoire

**Une réserve reformulée, pas supprimée.** Le § 5.7.2 ne dirait plus « le registre
demeure simulé » mais « le registre est le mien, l'enrôlement est biométrique et
la déduplication fonctionne ; la tenue à l'échelle nationale n'est pas
démontrée ».

**Une seconde substitution, donc une méthode.** Le mémoire montre déjà que je me
suis substitué à Inji Certify sur le rôle d'émetteur. Le faire une seconde fois,
sur le registre, transforme un cas isolé en démonstration de la modularité de
MOSIP.

**Une observation neuve sur la souveraineté.** La licence des **modèles**
biométriques — et non seulement celle du code — conditionne la souveraineté d'un
système d'identité. Ce point ne figure dans aucune des sources consultées pour le
chapitre 2.

**Une démonstration qui se voit.** Un membre du jury peut se faire enrôler, puis
tenter de se réenrôler, et constater le refus. Peu de mémoires offrent cela.

---

# 12. Réserves

**Ce ne sera pas un registre national.** Ni enrôlement à l'échelle, ni précision
certifiée, ni procédure d'état civil, ni adjudication organisée. La formulation
retenue au § 11 doit être respectée à la lettre.

**Le visage est la modalité la plus faible.** Ce choix est dicté par le matériel
disponible, et il faut l'assumer comme tel plutôt que le présenter comme optimal.

**L'anti-usurpation logicielle a des limites.** Elle résiste à une photographie
imprimée, mal à un écran de qualité. Le dire est plus solide que le taire.

**Le périmètre doit rester tenu.** Une modalité, un modèle, une déduplication, un
protocole de test. Toute extension — plusieurs modalités, index de similarité,
conformité CBEFF complète — sortirait du cadre.

**Le calendrier est le vrai risque.** Le mémoire est aujourd'hui complet et
cohérent. Cette étude décrit un chantier de deux à trois semaines. Si le
calendrier de soutenance ne le permet pas, la présente étude vaut par elle-même :
elle constitue une spécification argumentée, et la conclusion générale peut la
désigner comme la première perspective de travail.
