# PRÉPARATION À LA SOUTENANCE

> Document de travail personnel — ne fait pas partie du mémoire.

Les questions ci-dessous sont classées par probabilité et par difficulté. Pour
chacune : ce que le jury cherche réellement, la réponse à donner, et l'erreur à
éviter.

Une règle avant tout : **les questions les plus dures portent sur les limites que
tu as toi-même écrites**. C'est bon signe — un jury qui interroge tes réserves
les a lues. Tu ne peux pas les prendre en défaut sur un point que tu as déjà
consigné.

---

## 1. Les cinq questions qui viendront à coup sûr

### 1.1 « Si l'État peut recalculer la clé de n'importe quel citoyen, en quoi cette identité est-elle souveraine ? »

*C'est la question centrale, et la plus dangereuse si tu l'esquives.* Le jury
teste si tu connais la faiblesse de ton propre modèle.

**Réponse.** La clé du citoyen est dérivée de manière déterministe à partir d'une
graine serveur et de l'UIN : `sha256(graine : citoyen:UIN)`. L'État peut donc la
recalculer. Je l'écris au § 3.3.3 et je le répète en conclusion.

Je le retiens pour trois raisons. D'abord, c'est **cohérent avec l'objet** : une
identité *nationale* est adossée à un État ; prétendre le contraire serait un
artifice. Ensuite, dans un déploiement initial, **la perte d'accès par l'usager
est un risque bien plus probable que l'abus par l'autorité** — un citoyen qui
perd son téléphone doit retrouver ses attestations. Enfin, c'est **réversible
sans refonte** : mon point de délivrance OpenID4VCI lie déjà l'attestation à une
clé apportée par le portefeuille, via la preuve de possession. La fonction
`didDepuisPreuve` dérive l'identifiant du sujet de la clé publique du
portefeuille. Le mécanisme est en place ; seule l'origine de la clé changerait.

Et la souveraineté du modèle ne repose pas sur la détention de la clé. Elle
repose sur le fait que **le vérificateur n'interroge pas l'émetteur** : l'État ne
sait pas à qui le citoyen montre son attestation.

⚠ **Ne dis pas** « c'est un prototype, ce n'est pas grave ». Et ne prétends pas
que c'est du SSI au sens strict — ce n'en est pas, tu l'as écrit.

### 1.2 « Vous avez trouvé une faille. Racontez. »

*Le jury veut voir si tu la comprends ou si tu l'as subie.*

**Réponse.** Mes attestations sont au format JSON-LD. Ce format signe non pas le
texte du document mais un **graphe canonicalisé**, et cette canonicalisation
dépend entièrement du vocabulaire déclaré dans le `@context`.

J'avais déclaré mes quatre attributs — `familyName`, `givenName`, `nationality`,
`uin` — dans une portée liée au type `IdentiteNationale`. Un terme non résoluble
à la racine est **silencieusement écarté** du graphe : il n'est ni rejeté ni
signalé, il n'est simplement pas couvert par la signature.

Conséquence : je pouvais remplacer le nom dans une attestation, et la signature
restait valide. Ma plateforme l'acceptait. **Inji Verify, un vérificateur
officiel de MOSIP que je n'ai pas écrit, l'acceptait aussi.**

Le correctif consiste à déplacer quatre lignes à la racine du contexte. Le
fichier publié fait 359 octets ; il est reproduit en annexe B.2.

Ce qui compte n'est pas la faille mais **comment elle a été trouvée** : par un
test négatif. J'altérais délibérément une attestation pour vérifier qu'elle
était rejetée. Un banc qui ne teste que les cas nominaux serait passé au vert.

⚠ **Ne dis pas** « c'est un bug de Veramo ». Ce n'est pas un bug : la
bibliothèque a fait exactement ce que la spécification prescrit. C'est ma
déclaration qui était fautive.

### 1.3 « Pourquoi ne pas avoir simplement utilisé Keycloak ? »

*Question classique. Le jury veut vérifier que le choix est raisonné.*

**Réponse.** Keycloak est excellent — mature, largement déployé, interface
d'administration complète. Il n'est pas écarté pour ses défauts mais pour son
**objet**.

Keycloak répond à « cette personne peut-elle accéder à ce service ? ». C'est de
l'authentification et de l'autorisation. Il ne délivre pas d'attestations
vérifiables au sens W3C.

Or ma question est autre : « comment le citoyen prouve-t-il son identité à un
tiers **sans passer par l'État** ? ». Une banque, un employeur, une
administration étrangère doivent pouvoir vérifier une attestation sans compte
chez moi et sans m'interroger. Keycloak ne fait pas cela.

C'est le tableau 2.5 du mémoire.

### 1.4 « Pourquoi ne pas avoir utilisé Inji Certify, puisque MOSIP le fournit ? »

*Piège fréquent : le jury a vu que MOSIP a déjà un émetteur.*

**Réponse.** Je l'ai **installé**. Il tourne encore sur ma machine, il figure
dans le tableau A.1 des annexes sous le nom `injistack-certify-1`, version
0.14.0. Je ne l'ai pas ignoré : je l'ai essayé, puis écarté.

La raison est que l'utiliser aurait **supprimé l'objet du mémoire**. Inji Certify
implémente OpenID4VCI pour moi. En l'adoptant, je n'aurais rien démontré sur
l'émission d'attestations — j'aurais configuré un produit.

En écrivant le protocole moi-même, j'ai pu être **substitué à lui** dans la
chaîne MOSIP : Inji Web et Mimoto téléchargent une attestation depuis mon
service sans faire de différence. C'est la figure 5.1.

Le coût assumé est que j'ai dû écrire le protocole, ce que décrit le chapitre 4.

### 1.5 « Votre registre est simulé. Qu'est-ce que cela prouve ? »

**Réponse.** Le registre d'identité est simulé, oui — un registre national réel
n'est pas accessible publiquement, et je le déclare au § 5.8.2.

Mais **la chaîne d'authentification, elle, est réelle**. e-Signet 1.8.0 est le
composant officiel de MOSIP, déployé sans modification de son code. Le parcours
OpenID Connect complet — huit étapes, de la découverte au `userinfo` — a été
éprouvé par appels d'API, sans navigateur : c'est l'annexe D.

Ce que le registre simulé ne prouve pas : les performances d'enrôlement à
l'échelle nationale, ni la qualité de l'appariement biométrique. Ce n'était pas
mon objet.

Ce qu'il prouve : que ma plateforme dialogue correctement avec le composant qui,
en production, se branche sur le vrai registre. Le simulateur est **derrière**
e-Signet, pas à sa place.

---

## 2. Sur la sécurité

### 2.1 « Vous avez désactivé une protection CSRF. Expliquez-vous. »

*S'ils l'ont lue, c'est qu'ils lisent bien. Assume-la nettement.*

**Réponse.** Oui. Le chemin `/authorization/**` d'e-Signet a été ajouté à la
liste des URL exemptées de contrôle anti-CSRF, sans quoi toutes les requêtes
d'autorisation revenaient en 403.

C'est une concession d'environnement de développement, et elle est
**inacceptable en production**. Je la consigne parmi les limites de la conclusion
générale, et c'est l'un des points à lever avant toute mise en service.

Ce que je ne peux pas dire, c'est si le défaut vient de la configuration
distribuée par MOSIP ou de mon déploiement — je n'ai pas poussé le diagnostic
jusque-là.

⚠ **N'essaie pas** de la justifier techniquement. Elle n'est pas justifiable ;
elle est assumée et documentée. C'est la bonne posture.

### 2.2 « Vous ne vérifiez pas la signature de l'id_token ? »

**Réponse.** Non, dans le parcours de connexion le jeton d'identité est décodé
sans contrôle de sa signature contre les clés publiées par e-Signet. C'est écrit
au § 5.8.2 et repris en conclusion comme **le premier point à corriger**.

Acceptable sur un réseau local où le service d'authentification et la plateforme
sont sur la même machine. Inacceptable dès que le réseau n'est plus de
confiance : un attaquant capable de se placer entre les deux pourrait forger un
jeton.

La correction est simple — récupérer le JWKS et valider — et je sais où : le
point d'entrée est `/v1/esignet/oauth/.well-known/jwks.json`, que j'utilise déjà
au point de délivrance des attestations pour lire le `sub`.

### 2.3 « Votre connexion par empreinte n'examine aucune empreinte. »

*S'ils testent la plateforme pendant la soutenance, ils peuvent tomber dessus.
Prends les devants plutôt que de te faire prendre.*

**Réponse.** C'est exact, et c'est le seul défaut de sécurité que je laisse
ouvert. L'écran simule la lecture du capteur, et le service, en mode de
développement, délivre une session sur la seule foi de l'identifiant national —
qui n'est pas un secret, puisqu'il figure sur les documents délivrés.

Ce chemin contourne entièrement le dispositif que je présente : e-Signet, le code
à usage unique, le registre. Ce n'est pas une faiblesse de ce dispositif, c'est
une porte laissée à côté.

La correction est décidée : refuser la route tant qu'aucun capteur réel n'est
intégré, et faire dépendre le mode simulé d'une variable déclarée pour cela,
jamais de l'environnement d'exécution. C'est cette confusion entre
« développement » et « simulation permise » qui a ouvert le passage.

L'enseignement, lui, dépasse mon cas : **une fonctionnalité simulée cesse d'être
inoffensive dès qu'elle est câblée à une route qui délivre un jeton.**

⚠ **Ne dis pas** « ce n'est qu'en développement ». C'est précisément
l'argument qui a produit le défaut.

### 2.4 « Avez-vous fait un audit de sécurité ? »

**Réponse.** Non, et je l'écris. Mes travaux portent sur le chemin nominal et sur
un ensemble limité de falsifications — six altérations, toutes rejetées après
correction. Il n'y a ni test de charge, ni analyse des conditions de concurrence,
ni revue des dépendances. Le déploiement tient sur une seule machine.

Un audit est une compétence et un budget distincts. Ce mémoire ne prétend pas
s'y substituer.

---

## 3. Sur les choix techniques

### 3.1 « Node.js pour de l'identité ? Le monde de l'identité, c'est Java. »

**Réponse.** C'est exact, et c'est pourquoi le choix demande une justification.

Il tient à un critère décisif : **les bibliothèques d'identité auto-souveraine
conformes au W3C sont écrites en TypeScript**, Veramo au premier chef. Adopter
Java m'aurait obligé soit à renoncer à ces bibliothèques et à réimplémenter la
cryptographie et la canonicalisation JSON-LD, soit à faire cohabiter deux
écosystèmes dans un projet de mémoire.

Note que les composants MOSIP que j'intègre sont, eux, en Java. Le dialogue passe
par des protocoles normalisés, pas par un langage commun — c'est précisément
l'intérêt de la normalisation.

### 3.2 « Pourquoi des microservices pour un prototype ? N'est-ce pas surdimensionné ? »

**Réponse.** La question est légitime : une application unique aurait été plus
simple à écrire.

Le bénéfice s'est vérifié à l'usage, et je ne l'avais pas anticipé. L'intégration
des composants MOSIP m'a obligé à reconstruire et redémarrer le service
d'authentification **plusieurs dizaines de fois** pour éprouver les protocoles.
Le découpage m'a permis de le faire sans jamais interrompre le service des
demandes ni perdre une session en cours.

La règle de découpage n'est d'ailleurs pas technique : chaque service correspond
à une responsabilité qui, dans un déploiement réel, relèverait d'une **autorité
distincte**.

### 3.3 « Le format JSON-LD plutôt que JWT — pourquoi ? »

**Réponse.** Ce n'est pas un choix, c'est une contrainte que la confrontation a
révélée. J'émets dans les deux formats — le banc de l'annexe E le montre, tests 3
et 4. Mais **l'écosystème MOSIP n'accepte pas le format JWT en vérification** :
Inji Verify refuse, et le portefeuille exige `ldp_vc`.

C'est l'une des douze incompatibilités du tableau 5.5, et une illustration directe
de ma thèse : les deux formats sont conformes au modèle W3C, un seul
interopère avec l'implémentation en face.

---

## 4. Sur la méthode et la portée

### 4.1 « Avez-vous recueilli les besoins auprès des administrations ? »

*Question à laquelle il faut répondre franchement, sans se défendre.*

**Réponse.** Non. Les besoins procèdent d'une **analyse documentaire** : étude
des démarches existantes, des textes régissant l'état civil, et des plateformes
déployées ailleurs. Je l'énonce dès le § 3.1.1.

C'est une limite réelle. Un recueil conduit auprès d'agents des ministères aurait
fait apparaître des contraintes de procédure que l'analyse documentaire ne révèle
pas. Mon prototype vaut donc comme **démonstration de faisabilité technique**,
non comme spécification d'un système prêt à déployer.

C'est la première perspective que j'ouvre en conclusion.

### 4.2 « En quoi votre travail est-il applicable à la Guinée aujourd'hui ? »

**Réponse.** Il l'est plus qu'au moment où j'ai commencé, et c'est ce qui rend le
sujet actuel.

Deux éléments. D'abord, le cadre juridique existe : la **loi L/2016/037/AN** sur
la cybersécurité et la protection des données à caractère personnel. Les
exigences de consentement et de minimisation que je défends ne sont donc pas des
bonnes pratiques importées — elles ont un fondement en droit interne.

Ensuite, le **PN-RAVEC**, lancé en 2024, dont le recensement biométrique a débuté
le 15 avril 2025, construit précisément l'enrôlement que mon travail supposait
hypothétique.

La question n'est donc plus de savoir s'il y aura un registre national. Elle est
de savoir **quels services il permettra** — et c'est exactement l'objet de ce
mémoire.

### 4.3 « Que se passe-t-il si un citoyen n'a pas de téléphone ? »

*Question sociale, souvent posée en fin de soutenance. Ne la balaie pas.*

**Réponse.** Un système d'identité numérique qui suppose un téléphone récent et
une connexion stable **exclut ceux qu'il devrait d'abord servir**. Je l'écris en
conclusion.

Mon travail ne traite pas ce point, et c'est une limite. Les modes dégradés —
hors ligne, guichet assisté où un agent opère pour le citoyen — ne sont pas un
supplément : ils conditionnent le caractère universel du dispositif.

Ce que mon architecture permet néanmoins de dire : le pseudonyme sectoriel et le
journal d'accès protègent le citoyen **indépendamment de son équipement**, parce
qu'ils sont côté serveur.

### 4.4 « Comment révoque-t-on une attestation ? »

**Réponse.** Je ne l'ai pas implémenté, et je l'inscris parmi les perspectives à
long terme.

Le point intéressant est que c'est une question **difficile par nature**, pas
seulement faute de temps : les mécanismes de révocation tendent à réintroduire
l'interrogation de l'émetteur que le modèle auto-souverain cherchait précisément
à supprimer. Si le vérificateur doit demander à l'État « cette attestation est-
elle toujours valide ? », l'État réapprend les usages.

Les pistes existent — listes de statut compressées, attestations de courte durée
renouvelées — mais chacune arbitre entre fraîcheur de l'information et
confidentialité de l'usage.

---

## 5. Les questions hostiles

### 5.1 « Vous n'avez fait qu'assembler des composants existants. Où est votre apport ? »

**Réponse.** C'est exact, et je l'écris en conclusion : je ne propose pas une
nouvelle technologie d'identité, j'en assemble d'existantes.

L'apport est ailleurs, et il est de trois ordres.

**Un modèle hybride démontré, non postulé.** La littérature oppose le plus
souvent centralisé et auto-souverain. Je montre qu'ils peuvent occuper deux
étages d'un même système, et j'exécute le parcours complet de bout en bout.

**Un consentement rendu contraignant** : une structure de données et un contrôle
d'exécution, pas une case à cocher — avec ses limites nécessaires rendues
visibles avant la décision.

**Un enseignement sur l'écart entre conformité et interopérabilité.** Douze
incompatibilités relevées entre systèmes tous conformes aux mêmes normes, et
quatre défauts de sécurité réels — dont une faille invisible à deux vérificateurs
indépendants, et un défaut que seul le déploiement d'une seconde autorité
émettrice a fait apparaître.

Et je maintiens que l'assemblage est le point difficile : **dans les projets
d'identité numérique, l'intégration n'est pas la dernière étape du travail, elle
en est la partie qu'on sous-estime.**

### 5.2 « 9 100 lignes de code, ce n'est pas énorme. »

**Réponse.** Non, et c'est délibéré. Le volume n'est pas un critère : une
plateforme de 30 000 lignes qui n'aurait dialogué qu'avec elle-même n'aurait rien
démontré.

Ces 9 100 lignes réunissent cinq services administratifs, quatre parcours
d'authentification, une identité souveraine cryptographique, un consentement à
trois granularités et l'intégration de trois composants MOSIP officiels.

Le travail qui compte n'est pas dans les lignes écrites mais dans celles qu'il a
fallu **corriger** après confrontation.

### 5.3 « Votre mémoire décrit surtout vos erreurs. »

*Si on te le reproche, c'est une chance : c'est la meilleure question.*

**Réponse.** Oui, et c'est un choix de rédaction. Un mémoire qui ne présente que
la solution retenue ne se donne pas les moyens d'être discuté.

Les erreurs consignées ne sont pas des maladresses de programmation, ce sont des
**enseignements transposables** : un contrôle de sécurité mal placé dans une
chaîne de traitement est un contrôle absent ; un document vérifiable n'est pas un
document lisible ; une signature ne couvre que ce que le vocabulaire déclare.

J'ai aussi consigné une correction de mon propre raisonnement : j'affirmais que
le pseudonyme était propre à chaque application. Une mesure sur trois clients a
montré qu'il est propre au **partenaire**. J'ai corrigé plutôt que de masquer,
parce que mon affirmation initiale reposait sur une déduction et non sur une
mesure.

---

## 6. Trois règles de posture

**Ne défends jamais une limite que tu as écrite.** Si le jury la soulève,
confirme-la, explique pourquoi tu l'as acceptée, et dis comment on la lève. Tu
gagnes en crédibilité à chaque fois.

**Distingue ce que tu as mesuré de ce que tu déduis.** « Je l'ai vérifié, voici
comment » et « je le suppose, je ne l'ai pas mesuré » sont deux phrases
différentes. Ton mémoire fait cette distinction ; ta soutenance doit la faire
aussi.

**Quand tu ne sais pas, dis-le et propose comment savoir.** « Je ne l'ai pas
testé. Pour le savoir, il faudrait… » vaut infiniment mieux qu'une improvisation
qu'un examinateur technique démontera en deux questions.

---

## 7. Les chiffres à connaître par cœur

| Élément | Valeur |
|---|---|
| Lignes de code, hors bibliothèques | ≈ 9 100 |
| Services administratifs réalisés | 5 |
| Parcours d'authentification | 4 |
| Niveaux de granularité du consentement | 3 |
| Composants MOSIP officiels intégrés | 3 (e-Signet, Inji Verify, Inji Web) |
| Étapes du parcours OpenID Connect éprouvées | 8 |
| Altérations testées, toutes rejetées | 6 |
| Incompatibilités relevées | 9 |
| Tables de la base | 10, par 9 migrations |
| Version d'e-Signet | 1.8.0 |
| Loi guinéenne sur les données | L/2016/037/AN |
| Début du recensement PN-RAVEC | 15 avril 2025 |

---

## 8. Ta phrase de conclusion

Si tu dois retenir une seule formule pour clore ta présentation :

> Un système d'identité numérique n'échoue pas seulement lorsqu'il est
> vulnérable. Il échoue aussi lorsqu'il fonctionne parfaitement au service de
> quelques-uns et contre le plus grand nombre. Ce qui décide de sa valeur n'est
> pas la solidité de sa cryptographie, mais la réponse à une question plus
> ancienne : **qui garde la maîtrise, et qui doit demander la permission ?**
