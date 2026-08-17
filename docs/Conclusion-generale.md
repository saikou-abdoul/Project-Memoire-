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
