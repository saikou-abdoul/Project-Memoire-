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
qu'ils appellent (§ 5.7), et enfin le bilan (§ 5.8). La plateforme de la mairie,
seconde autorité, est éprouvée à part (§ 5.6).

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
§ 5.7.2 : il faut vérifier **quelle** partie du système répond, et non seulement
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

## 5.7 Discussion : conformité et interopérabilité

### 5.7.1 Ce que les standards laissent ouvert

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

### 5.7.2 Le rôle du test négatif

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

### 5.7.3 Portée et limites de ces enseignements

Ces conclusions valent pour ce qu'elles sont : l'observation d'un cas, sur une
version donnée de logiciels donnés, dans un déploiement local. Elles ne
constituent ni une évaluation de MOSIP, ni un audit de sécurité.

Plusieurs des difficultés rencontrées — la distinction entre adresse réseau et
adresse d'identité, notamment — sont propres à un déploiement conteneurisé sur
une machine unique et disparaîtraient dans une installation où chaque service
porte un nom de domaine.

---

## 5.8 Bilan

### 5.8.1 Les objectifs de validation atteints

**Tableau 5.8 — Synthèse de la validation**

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

### 5.8.2 Les limites de cette validation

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

**La plateforme de la mairie repose sur un jeu de démonstration.** Deux
personnes enrôlées, des parents non reliés au registre, des clés tirées pour les
essais : le § 5.6.3 en dresse la liste. Le circuit est démontré ; son exercice sur
un état civil réel ne l'est pas.

**Ces travaux ne constituent pas un audit de sécurité.** Ils portent sur le
chemin nominal et sur un ensemble limité de falsifications ; ils ne comportent ni
test de charge, ni analyse des conditions de concurrence, ni revue des
dépendances.

### 5.8.3 Conclusion du chapitre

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
