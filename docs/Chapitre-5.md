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
