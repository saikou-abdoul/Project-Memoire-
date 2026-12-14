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
