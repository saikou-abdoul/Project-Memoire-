# GUICHET UNIQUE — IDENTITÉ NATIONALE — SSI (SELF-SOVEREIGN IDENTITY)

## Rapport d'intégration

**Sous la direction de :** *[Nom et titre de l'encadreur]*

**Présenté par :** Bahsaikou Abdoul Goudoussy

*[Établissement — université ou école]*

**Année académique** *[à compléter]*

<!--PAGEBREAK-->

# Sommaire

<!--TOC-->

<!--PAGEBREAK-->

# Introduction

Ce document présente, en quatre parties, l'écosystème technique qui permet à un
citoyen guinéen de prouver son identité à l'administration, de recevoir ses
documents officiels sous forme numérique vérifiable, et de les présenter
ensuite à un tiers sans que l'État soit dans la boucle.

La **partie 1** présente le socle d'identité : le registre national à
enrôlement biométrique, qui attribue l'identifiant unique, et e-Signet, le
fournisseur d'identité de l'écosystème MOSIP qui authentifie le citoyen au nom
de ce registre par le protocole OpenID Connect. La **partie 2** se place du
point de vue de la plateforme elle-même — le Guichet Unique — en tant
qu'application partenaire d'e-Signet, et détaille les services qui portent
cette intégration ainsi que la délivrance des documents ministériels. La
**partie 3** présente le SSI (Self-Sovereign Identity), la couche d'identité
auto-souveraine qui permet au citoyen de détenir lui-même ses attestations et
de choisir ce qu'il en montre, au-delà de la simple session ouverte par
e-Signet. La **partie 4** rassemble les résultats observés sur le déploiement
en fonctionnement.

Ensemble, ces trois premières parties forment une chaîne cohérente :
**authentification déléguée** (le registre par e-Signet), **intégration
applicative** (le Guichet Unique comme partenaire), et **portabilité de
l'identité** (le SSI) — chacune renforçant l'autonomie du citoyen sur ses
propres données.

Un point de vocabulaire, parce qu'il gouverne toute la lecture. Dans ce
document, **prouver** n'est jamais synonyme de **consulter**. Un système
classique prouve une identité en interrogeant un fichier central ; le modèle
décrit ici la prouve en vérifiant une signature. La différence n'est pas
technique, elle est politique : dans le premier cas l'État apprend à qui le
citoyen montre ses papiers, dans le second il ne l'apprend pas.

<!--PAGEBREAK-->

# Partie 1 : Le socle d'identité — le registre national et e-Signet

## Introduction

Avant qu'une plateforme administrative puisse délivrer quoi que ce soit, elle
doit savoir à qui elle parle. Cette question — *qui est cette personne ?* — ne
relève pas d'elle : elle relève de l'autorité qui tient l'état civil. Toute
l'architecture décrite ici découle de ce partage de responsabilité.

Le socle d'identité se compose de deux éléments distincts, souvent confondus :
un **registre**, qui détient les identités et les attribue après enrôlement
biométrique, et un **fournisseur d'identité**, qui authentifie un citoyen au
nom de ce registre sans jamais exposer le registre lui-même. Le premier est le
*registre national* développé pour ce mémoire ; le second est *e-Signet*,
composant de l'écosystème MOSIP.

## Qu'est-ce que MOSIP ?

MOSIP — *Modular Open Source Identity Platform* — est une plateforme d'identité
numérique libre, développée par l'IIIT de Bangalore, conçue pour que des États
puissent bâtir leur système d'identité nationale sans dépendre d'un éditeur.
Elle est modulaire : un pays peut en retenir certains composants et en
substituer d'autres.

Ce mémoire exploite précisément cette modularité. Trois composants de
l'écosystème sont utilisés tels quels — **e-Signet** pour l'authentification,
**Inji Web** et **Mimoto** pour le portefeuille du citoyen, **Inji Verify**
pour la vérification par un tiers — tandis que le registre d'identité de
référence a été **remplacé** par un registre écrit pour ce travail. Ce choix
est assumé et documenté en partie 2 : le simulateur d'identité livré avec
e-Signet se contente de renvoyer des identités fictives, ce qui aurait vidé de
sa substance la démonstration d'un enrôlement biométrique réel.

## Qu'est-ce qu'un registre d'identité fondamentale ?

Un registre d'identité fondamentale — *foundational ID* dans la terminologie de
la Banque mondiale — est une base qui répond à une seule question : *cette
personne est-elle déjà connue, et sous quel numéro ?* Il ne délivre pas de
droits, il ne gère pas de dossiers ; il attribue un identifiant et garantit son
unicité.

Cette garantie d'unicité est la raison d'être de la biométrie. Sans elle, rien
n'empêche la même personne de s'enrôler deux fois sous deux noms. Le registre
développé ici procède en trois temps à chaque enrôlement :

- **Capture et contrôle de qualité.** Le portrait est évalué avant d'être
  accepté : détection du visage par YuNet, netteté mesurée par la variance du
  laplacien. Une image floue est refusée à la capture, non découverte fautive
  six mois plus tard.
- **Déduplication.** Le gabarit facial est comparé à l'ensemble des gabarits
  déjà enregistrés, par le modèle SFace. Au-delà d'un seuil de similarité, le
  dossier n'est pas rejeté : il est mis en **litige**, et un agent tranche. Un
  système qui rejetterait automatiquement exclurait des jumeaux ; un système qui
  accepterait automatiquement créerait des doublons.
- **Attribution de l'UIN.** L'identifiant national compte **14 chiffres**, tiré
  au hasard et non dérivé de l'état civil — un identifiant qui encoderait la
  date de naissance divulguerait la date de naissance.

Le registre est **monomodal** — il ne traite que le visage, là où un registre
d'État réel y adjoindrait empreintes et iris. C'est une limite assumée, et c'est
elle qui rend l'arbitrage humain indispensable plutôt que confortable.

Le registre tient également la **filiation** : le père et la mère de chaque
individu, rattachés eux-mêmes au registre lorsqu'ils y figurent. C'est cette
filiation qui rend possible la délivrance d'un acte de naissance conforme —
un extrait sans père ni mère n'est pas un acte de naissance, c'est une fiche.

## Qu'est-ce qu'e-Signet ?

e-Signet est le composant d'authentification de MOSIP. Il joue le rôle de
**fournisseur d'identité** (*Identity Provider*) au sens d'OpenID Connect : une
application tierce lui délègue l'authentification, et reçoit en retour la
preuve signée que le citoyen est bien celui qu'il prétend être.

Son intérêt architectural tient en une phrase : **l'application ne voit jamais
le facteur d'authentification**. Le citoyen saisit son identifiant et son code
à usage unique sur les écrans d'e-Signet, pas sur ceux du Guichet Unique. Une
plateforme compromise ne peut donc pas moissonner des codes ; elle n'en voit
aucun.

La version déployée ici est **e-Signet 1.8.0**, sur le port 8088.

## Le protocole OIDC

OpenID Connect est une surcouche d'authentification bâtie sur OAuth 2.0 : là où
OAuth autorise l'accès à une ressource, OIDC prouve une identité, au moyen d'un
jeton signé appelé **id_token**.

Le flux retenu est le **code d'autorisation**, le seul qui ne fasse jamais
transiter de jeton par la barre d'adresse du navigateur. Il se déroule en trois
échanges :

1. **Autorisation** — la plateforme redirige le citoyen vers e-Signet, en
   joignant un `state` et un `nonce` à usage unique qu'elle a elle-même
   engendrés. Ce sont ces deux valeurs qui empêchent qu'un tiers rejoue
   l'échange ou y substitue sa propre réponse.
2. **Authentification** — e-Signet affiche ses propres écrans, vérifie
   l'identifiant et le code, recueille le consentement du citoyen sur les
   attributs demandés, puis renvoie le navigateur vers la plateforme avec un
   **code d'autorisation** à usage unique.
3. **Échange** — la plateforme échange ce code contre un `id_token` et un
   `access_token`, de serveur à serveur. C'est ici que le code ne suffit pas :
   elle doit prouver qu'elle est bien le client déclaré.

Cette preuve emploie **`private_key_jwt`** : la plateforme signe une petite
assertion avec sa clé privée, et e-Signet la vérifie avec la clé publique
enregistrée au moment de l'agrément du partenaire. Un secret partagé aurait
suffi au protocole, mais un secret partagé se recopie ; une clé privée qui ne
quitte jamais le serveur, non.

## Le pseudonyme sectoriel

Un point mérite d'être souligné, car il distingue e-Signet d'un annuaire
ordinaire. Le `sub` renvoyé dans l'`id_token` n'est **pas** l'identifiant
national du citoyen. C'est un **pseudonyme sectoriel**, le PSUT — *Pairwise
Subject Identifier* — calculé ainsi :

```
PSUT = base64( SHA3-256( identifiant_national ‖ identifiant_du_partenaire ) )
```

La conséquence est directe : deux services différents qui authentifient le même
citoyen reçoivent **deux pseudonymes différents**, et ne peuvent pas recouper
leurs fichiers pour reconstituer son parcours administratif. Le même citoyen
revenant sur le même service reçoit en revanche toujours le même pseudonyme,
ce qui permet de le reconnaître sans jamais stocker son UIN comme clé.

La plateforme retient ce pseudonyme à la première connexion et s'en sert
ensuite pour rattacher la personne à son dossier. Ce choix a corrigé un défaut
réel : le rattachement se faisait auparavant par adresse électronique, avec une
requête `LIMIT 1` sans tri — plusieurs citoyens partageant la même adresse de
test, la base renvoyait une ligne arbitraire, et l'un se connectait sous
l'identité d'un autre.

## Formats de données échangés

Au-delà du protocole, l'intégration ne fonctionne que si la plateforme traite
chaque message dans le format exact où il arrive. Une divergence sur ce point
fait échouer le parcours alors même que la logique OIDC est correcte.

- La **requête d'autorisation** part en `GET`, paramètres dans l'URL, avec les
  `claims` demandés encodés en JSON dans la chaîne de requête.
- L'**échange du code** se fait en `POST`, corps
  `application/x-www-form-urlencoded`, avec `client_assertion_type` fixé à
  `urn:ietf:params:oauth:client-assertion-type:jwt-bearer`.
- L'**`id_token`** est un JWT signé en RS256. Il mêle des claims OIDC standards
  (`iss`, `aud`, `exp`, `iat`, `sub`, `nonce`) et des claims propres à MOSIP.
- Le **`/userinfo`** ne renvoie pas du JSON en clair mais un **JWE** — un jeton
  chiffré — que la plateforme déchiffre avec sa clé privée. Attendre du JSON à
  cet endroit est l'erreur classique.

## Points de vigilance rencontrés

Trois obstacles ont demandé un diagnostic non trivial, et méritent d'être
consignés parce qu'ils ne figurent dans aucune documentation.

**L'audience du point de jeton.** Mimoto — le dorsal du portefeuille — se
connecte au point de jeton *et* en fait l'audience de son assertion. Lui
annoncer `localhost` donnait « Connection refused » depuis son conteneur ; lui
annoncer l'adresse réseau donnait « aud claim is not valid ». Une seule adresse
devait satisfaire les deux usages, ce qui a imposé de reconfigurer e-Signet
lui-même pour qu'il attende cette même audience.

**L'envoi du code à usage unique.** Le message « Unable to send OTP » ne
signalait pas une panne d'envoi mais une identité introuvable : e-Signet
interrogeait encore le simulateur d'identité alors que le registre national
l'avait remplacé.

**La restriction par adresse d'appel du registre.** Le registre n'accepte les
requêtes que d'un ensemble d'adresses déclarées. La restriction ne fonctionnait
pas : le redirecteur de ports de Docker présentait tous les appelants sous une
adresse unique. Le correctif a consisté à donner au service un **alias réseau**
sur le réseau Docker, joignable par son nom. L'alias a dû s'écrire
`registre-national` avec un trait d'union : la machine virtuelle Java d'e-Signet
refuse un tiret bas dans un nom d'hôte — « Illegal character in hostname ».

## Endpoints utilisés

**Tableau 1.1 — Les chemins de l'authentification**

| Endpoint | Côté | Rôle |
|---|---|---|
| `GET /api/auth/esignet/url` | Guichet Unique | Construit l'URL d'autorisation, engendre `state` et `nonce` |
| `GET /authorize` | e-Signet | Authentifie le citoyen et recueille son consentement |
| `POST /esignet/callback` | Guichet Unique | Reçoit le code d'autorisation et ouvre la session |
| `POST /v1/esignet/oauth/v2/token` | e-Signet | Échange le code contre `id_token` et `access_token` |
| `GET /v1/esignet/oidc/userinfo` | e-Signet | Renvoie les attributs consentis, chiffrés en JWE |
| `POST /v1/registre/session` | Registre national | Ouvre une session d'agent au poste d'enrôlement |
| `GET /v1/registre/identite/{uin}` | Registre national | Renvoie l'état civil et la filiation d'un individu |
| `POST /v1/registre/individus` | Registre national | Enrôle un individu et lui attribue son UIN |
| `POST /v1/registre/individus/{id}/gabarit` | Registre national | Dépose un gabarit biométrique et déclenche la déduplication |

## Architecture du processus

![Figure 1 — L'authentification nationale par e-Signet](figures/figure-r1-sequence-esignet.png)

## Description du processus

1. **Choix du mode de connexion.** Le citoyen ouvre le Guichet Unique et
   choisit « identité nationale » plutôt qu'un compte local. Son navigateur
   devient dès lors l'intermédiaire entre la plateforme et e-Signet.

2. **Construction de la demande d'autorisation.** La plateforme engendre un
   `state` et un `nonce`, les conserve en cache Redis avec une durée de vie
   courte, et renvoie au navigateur l'URL d'autorisation d'e-Signet.

3. **Authentification par l'identifiant et le code.** e-Signet affiche ses
   propres écrans. Le citoyen saisit son UIN à 14 chiffres ; un code à usage
   unique lui parvient par courriel. La validation de ce code est déléguée au
   registre national, seule autorité en mesure de dire si l'identité existe.

4. **Consentement.** e-Signet présente au citoyen la liste exacte des attributs
   que la plateforme demande, et attend son accord. Ce consentement est
   recueilli par le fournisseur d'identité, non par la plateforme — la
   distinction compte, car une plateforme ne peut pas s'auto-attribuer un
   consentement qu'elle n'a pas demandé.

5. **Retour du code d'autorisation.** e-Signet redirige le navigateur vers la
   plateforme, avec un code à usage unique et le `state` d'origine. La
   plateforme vérifie que ce `state` est bien celui qu'elle a émis.

6. **Échange de serveur à serveur.** La plateforme échange le code contre un
   `id_token` et un `access_token`, en signant une assertion avec sa clé
   privée. Elle contrôle ensuite la signature du jeton, son émetteur, son
   audience et le `nonce`.

7. **Récupération des attributs et ouverture de session.** L'appel à
   `/userinfo` renvoie les attributs consentis et le pseudonyme sectoriel. La
   plateforme retrouve ou crée le dossier correspondant, initialise le
   portefeuille du citoyen, et ouvre une session applicative.

Le principe général est donc :

> Citoyen → Guichet Unique → OIDC → e-Signet → Registre national →
> vérification du jeton → pseudonyme → session applicative

## Conclusion

OpenID Connect fournit un cadre standardisé pour déléguer l'authentification à
l'autorité qui en a la légitimité. Le registre national tient l'identité et la
biométrie ; e-Signet authentifie en son nom sans exposer la base ; la
plateforme reçoit une preuve signée et un pseudonyme, jamais un secret. Cette
répartition n'est pas seulement plus sûre : elle rend explicite qui répond de
quoi, ce qui est la première condition pour qu'un système public soit
auditable.

<!--PAGEBREAK-->

# Partie 2 : Le Guichet Unique comme application partenaire

## Introduction

Le Guichet Unique est une plateforme administrative qui rassemble en un seul
point les démarches habituellement dispersées entre plusieurs ministères :
demander un acte de naissance, une carte nationale d'identité, un passeport,
une attestation de résidence, un permis de conduire.

Pour que le citoyen n'ait pas à créer un compte de plus, la plateforme se
connecte à e-Signet en tant qu'**application partenaire** — *Relying Party* au
sens d'OIDC. Cette partie présente les services qui portent cette intégration,
le rôle de chacun, et la manière dont un document ministériel est délivré.

## La plateforme comme partie utilisatrice

Dans le modèle OIDC, deux rôles existent : le **fournisseur d'identité** et la
**partie utilisatrice**. Le Guichet Unique occupe toujours le second : c'est
e-Signet qui authentifie, et la plateforme qui reçoit un citoyen authentifié.

Concrètement, cela impose trois obligations :

- être **enregistrée** auprès d'e-Signet avec un identifiant de client et une
  clé publique ;
- **exposer** les chemins attendus par le protocole — construction de l'URL
  d'autorisation, réception du retour ;
- **vérifier** l'authenticité de chaque connexion entrante avant d'accorder la
  moindre confiance à l'identité transmise.

## Les services de la plateforme

**Tableau 2.1 — Les services déployés**

| Service | Port | Rôle |
|---|---|---|
| `api-gateway` | 3000 | Point d'entrée unique, CORS, limitation de débit |
| `auth-service` | 3001 | Authentification, portefeuille, couche SSI |
| `demandes-service` | 3002 | Dossiers, catalogue des services, actes |
| `notification-service` | 3003 | Courriels et notifications internes |
| `registre-national` | 3005 | Autorité d'état civil et de biométrie (Python) |

Deux bases distinctes coexistent : `guichet_unique` sur le port 5433 pour la
plateforme, et une base propre au registre sur le port 5436. Cette séparation
n'est pas un détail d'exploitation. Un registre national relève d'une autre
autorité que le guichet, et deux autorités distinctes n'ont pas à partager un
schéma — ni même une pile technique, ce qui explique que le registre soit
écrit en Python quand le reste de la plateforme est en Node.js.

## Le rôle de l'auth-service

L'`auth-service` est le microservice qui porte l'intégration. Ses
responsabilités :

- **Vérification de la connexion** : contrôle cryptographique du jeton renvoyé
  par e-Signet — signature, émetteur, audience, `nonce`, `state`.
- **Résolution du dossier citoyen** : recherche par le pseudonyme sectoriel,
  stable dans le temps, avec repli sur l'adresse électronique en première
  connexion seulement.
- **Session applicative** : émission d'un jeton interne permettant à
  l'interface React de reconnaître le citoyen et de contrôler ses droits.
- **Portefeuille SSI** : création du DID du citoyen, émission et conservation
  de son attestation d'identité, mise à jour lorsque l'état civil change
  dessous.
- **Signature des documents ministériels** : la clé de l'État ne sort jamais de
  ce service ; le service des demandes lui adresse une requête interne pour
  faire signer, sans jamais détenir la clé.

## Le registre national comme autorité de l'état civil

La plateforme ne détient pas l'état civil : elle le **consulte**. Chaque fois
qu'un document doit porter un nom, une date de naissance ou une filiation, ces
mentions sont demandées au registre, qui en est l'autorité. En cas de
divergence entre ce que dit le guichet et ce que dit le registre, **le registre
l'emporte**.

Cette règle a une conséquence pratique tranchante : l'indisponibilité du
registre n'empêche pas de délivrer les documents qui ne dépendent pas de lui,
mais elle **interdit** de délivrer un acte de naissance. Émettre alors un
extrait sans filiation vérifiée reviendrait à produire un document portant un
titre qu'il ne mérite pas.

L'accès au registre est doublement contrôlé : par une **clé de service**
propre à chaque appelant, et par une **restriction d'adresse** qui n'accepte
que les appels venant du réseau déclaré.

## La délivrance d'un document ministériel

Cinq services sont catalogués, chacun avec sa durée de validité propre.

**Tableau 2.2 — Le catalogue des documents**

| Document | Type technique | Validité | Filiation requise |
|---|---|---|---|
| Acte de naissance | `ActeNaissance` | sans expiration | oui |
| Carte nationale d'identité | `CarteIdentiteNationale` | 10 ans | non |
| Passeport | `PasseportBiometrique` | 5 ans | non |
| Attestation de résidence | `AttestationResidence` | 1 an | non |
| Permis de conduire | `PermisConduire` | 10 ans | non |

Les durées ne sont pas décoratives. Un acte de naissance ne périme pas : le
fait qu'il constate est définitif. Une attestation de résidence, en revanche,
périme en un an, parce qu'une adresse change — une attestation de résidence
sans expiration ment par construction.

Chaque document reçoit sa **propre position** dans la liste de révocation.
C'est ce qui permet de retirer un permis de conduire sans emporter l'acte de
naissance du même citoyen.

## Endpoints exposés et sollicités

**Tableau 2.3 — Les chemins de la plateforme**

| Endpoint | Exposé par | Rôle |
|---|---|---|
| `POST /api/auth/otp/request` | auth-service | Demande un code à usage unique |
| `POST /api/auth/otp/validate` | auth-service | Valide le code et ouvre la session |
| `GET /api/auth/profile` | auth-service | Renvoie le dossier du citoyen connecté |
| `GET /api/auth/wallet` | auth-service | Renvoie le contenu du portefeuille |
| `POST /api/auth/interne/documents` | auth-service | Fait signer un document (appel interservices) |
| `GET /api/demandes/catalogue` | demandes-service | Liste les services disponibles |
| `POST /api/demandes` | demandes-service | Dépose une demande |
| `PATCH /api/demandes/:id/traiter` | demandes-service | Décision de l'agent instructeur |
| `PUT /api/demandes/:id/filiation` | demandes-service | Saisie de la filiation par l'agent |
| `GET /api/demandes/:id/acte` | demandes-service | Renvoie l'acte mis en page, avec son code |
| `GET /api/demandes/verifier/:numero` | demandes-service | Vérification publique d'un numéro de suivi |

## Architecture de l'intégration

![Figure 4 — L'architecture déployée](figures/figure-r4-architecture.png)

## Description du processus

1. **Arrivée du citoyen.** L'interface React appelle la passerelle, unique
   point d'entrée. Aucun service métier n'est joignable directement de
   l'extérieur.

2. **Authentification.** La passerelle achemine la demande vers
   l'`auth-service`, qui conduit le parcours OIDC décrit en partie 1 et ouvre
   une session.

3. **Dépôt d'une demande.** Le citoyen choisit un service dans le catalogue et
   dépose sa demande. Le `demandes-service` crée le dossier, lui attribue un
   numéro de suivi, et notifie le citoyen.

4. **Instruction par l'agent.** Un agent examine la demande. Pour un acte de
   naissance, il complète la filiation si elle manque — le père et la mère,
   rattachés au registre quand ils y figurent.

5. **Consultation du registre.** Au moment de délivrer, la plateforme demande
   au registre l'état civil et la filiation. Les mentions du registre écrasent
   celles du guichet.

6. **Signature.** Le `demandes-service` demande à l'`auth-service` de signer le
   document, par un appel interservices protégé par un secret partagé. La clé
   de l'État ne quitte pas l'`auth-service`.

7. **Restitution.** Le document revient au citoyen sous deux formes : un **PDF
   mis en page** conforme à l'acte guinéen, et l'**attestation signée** qu'il
   porte — la seconde attachée au premier, et résumée par un code QR imprimé
   sur la feuille.

Le flux général est donc :

> Citoyen → passerelle → auth-service (OIDC) → demandes-service →
> registre national → signature → document vérifiable

## Conclusion

En s'intégrant comme partenaire d'e-Signet, le Guichet Unique devient
accessible sans compte supplémentaire, et sans jamais voir passer un facteur
d'authentification. La séparation entre le registre — autorité de l'identité —
et la plateforme — autorité des démarches — n'est pas un raffinement
architectural : c'est ce qui permet de dire, pour chaque donnée affichée, quelle
institution en répond.

<!--PAGEBREAK-->

# Partie 3 : Le SSI et son importance dans cette solution

## Introduction

Le SSI (*Self-Sovereign Identity*, identité auto-souveraine) est un paradigme
d'identité numérique où l'individu détient lui-même ses attestations, dans son
propre portefeuille, plutôt que de dépendre de l'accès permanent à une base
centrale.

Dans ce projet, le SSI vient compléter l'intégration décrite jusqu'ici : une
fois le citoyen authentifié et son dossier instruit, la plateforme lui délivre
des **attestations vérifiables** — identité, acte de naissance, passeport,
permis — qu'il conserve et réutilise lui-même, y compris hors de toute
connexion au Guichet Unique.

## Qu'est-ce que le SSI ?

Un système SSI repose sur trois rôles et trois briques techniques.

**Les rôles :**

- L'**émetteur** (*Issuer*) délivre une attestation signée. Ici : la République
  de Guinée, par l'intermédiaire de l'`auth-service`.
- Le **détenteur** (*Holder*) reçoit l'attestation et la conserve dans son
  propre portefeuille. Ici : le citoyen.
- Le **vérificateur** (*Verifier*) contrôle l'attestation qu'on lui présente,
  **sans jamais contacter l'émetteur**. Ici : une banque, un employeur, une
  autre administration.

Ce troisième point est le cœur du modèle. Dans un système classique, le
vérificateur interroge le fichier de l'État, qui apprend donc à qui le citoyen
montre ses papiers. Ici, le vérificateur résout une clé publique et vérifie une
signature : l'État ne l'apprend pas.

![Figure 5 — Les trois rôles du modèle W3C, tels que réalisés](figures/figure-5-2-trois-roles.png)

**Les briques techniques :**

- Le **DID** (*Decentralized Identifier*) : un identifiant que chaque partie
  engendre et contrôle elle-même, associé à une paire de clés.
- Le **Verifiable Credential** (VC) : une attestation signée par l'émetteur,
  portant des affirmations sur le détenteur.
- La **Verifiable Presentation** (VP) : un ou plusieurs VC, présentés et signés
  par le détenteur lui-même, à l'attention d'un vérificateur précis.

## Qu'est-ce qu'un DID, concrètement ?

Un DID est une adresse qui contient — ou permet de retrouver — la clé publique
de son titulaire. Deux méthodes sont employées ici, et le choix entre elles est
le point le plus mal compris du domaine.

**`did:key`** est **auto-descriptif** : la clé publique est encodée dans
l'identifiant lui-même. Un DID commençant par `z6Mk` est une clé Ed25519, et il
suffit de le lire pour l'obtenir — aucun réseau n'est nécessaire. C'est la
méthode retenue pour les **citoyens** : leur DID n'a rien à publier nulle part.

**`did:web`** se résout par **HTTPS**. Le DID `did:web:gudustech.com` désigne le
document publié à l'adresse `https://gudustech.com/.well-known/did.json`, qui
contient la clé publique de l'État. C'est la méthode retenue pour
l'**émetteur**, et ce choix a une raison précise : un vérificateur doit pouvoir
répondre à la question « cette clé est-elle bien celle de la République de
Guinée ? ». Un `did:key` ne le permet pas — il prouve qu'une clé a signé, pas à
qui elle appartient. Le nom de domaine, lui, est déjà une autorité reconnue.

## Les composants SSI du projet

La couche SSI est portée par l'`auth-service`, construit sur le cadriciel libre
**Veramo 7**, avec :

- un **gestionnaire de clés**, qui dérive les clés de manière déterministe pour
  que le portefeuille interne du citoyen puisse être reconstruit ;
- un **gestionnaire de DID**, prenant en charge `did:key` et `did:web` ;
- un **greffon de credentials**, qui émet et vérifie les VC et VP au format JWT
  comme au format JSON-LD ;
- la **base de la plateforme** pour conserver les attestations délivrées et
  leur position de révocation.

### La clé de l'État et sa rotation

Un point de sécurité mérite d'être exposé franchement, car il a été découvert
**pendant** le travail et corrigé.

La clé de signature de l'État dérivait initialement de la même graine que les
clés des citoyens, par une étiquette écrite en clair dans le code. Quiconque
connaissait cette graine — présente dans un fichier de configuration —
recalculait la clé privée de l'État et pouvait signer un acte de naissance au
nom de la République. Le défaut a été **vérifié par reconstruction** : la clé
ainsi dérivée était exactement celle publiée sous `did:web`.

Le correctif a comporté trois gestes :

1. **Séparer** la clé de l'État de la graine des citoyens, et lui donner son
   propre secret tiré au hasard.
2. **Publier** le nouveau document DID, puis vérifier qu'une signature fraîche
   se valide bien avec la clé publiée.
3. **Révoquer** les attestations signées avec l'ancienne clé, et les réémettre.

Le troisième geste illustre ce que la révocation permet réellement. Les vingt
attestations concernées ont été identifiées non par leur date, mais en
reconstruisant l'ancienne clé *comme l'aurait fait un attaquant* et en testant
chaque signature contre elle. Aucune n'a été réécrite : une copie pouvant déjà
se trouver dans le portefeuille d'un citoyen, hors d'atteinte, la seule chose
qui puisse l'invalider est sa position dans la liste d'état. L'ancienne reste
donc révoquée à sa position ; la nouvelle est émise à une autre.

## Cycle de vie d'une attestation : l'émission (OpenID4VCI)

L'émission suit le standard **OpenID4VCI**, en mode *pre-authorized code*.

![Figure 2 — L'émission d'une attestation dans le portefeuille (OpenID4VCI)](figures/figure-r2-emission-oid4vci.png)

1. La plateforme prépare une **offre** et l'affiche sous forme de code QR.
2. Le portefeuille lit le code, puis consulte les **métadonnées de l'émetteur**
   à `/.well-known/openid-credential-issuer` : types proposés, formats,
   adresse du point de jeton.
3. Il échange le **code pré-autorisé** contre un jeton d'accès et un `c_nonce`.
4. Il **prouve qu'il détient la clé privée** de son propre DID, en signant une
   preuve de possession portant ce `c_nonce`, puis demande l'attestation.
5. La plateforme **vérifie cette preuve** et, seulement alors, signe
   l'attestation **pour le DID du portefeuille**.

Le dernier point est ce qui empêche un vol utile. Une attestation est liée au
DID de son détenteur : la présenter exige de signer avec la clé privée
correspondante. Une attestation copiée sans sa clé ne sert à rien.

Deux jeux de métadonnées sont servis simultanément, et c'est une concession
assumée à l'interopérabilité : la version 11 du brouillon nomme les types dans
une liste `credentials_supported`, la version 13 dans un objet
`credential_configurations_supported`. Les portefeuilles ne lisent pas tous la
même. N'en publier qu'une écartait silencieusement la moitié d'entre eux.

## Cycle de vie d'une attestation : la vérification (OpenID4VP)

À l'inverse, quand un tiers veut vérifier une attestation détenue par le
citoyen, il déclenche une **demande de présentation**, selon **OpenID4VP**.

![Figure 3 — La vérification d'une attestation par un tiers (OpenID4VP)](figures/figure-r3-verification-oid4vp.png)

1. Le vérificateur ouvre une session et affiche un code QR portant un lien
   `openid4vp://`.
2. Le portefeuille récupère l'**objet de demande signé** (JAR, RFC 9101), qui
   décrit précisément ce qui est réclamé.
3. Le portefeuille présente au citoyen **le document demandé**, et attend son
   accord.
4. Le citoyen accepte ; son portefeuille construit une **présentation signée**,
   liée au `nonce` de cette demande précise.
5. Le vérificateur reçoit la présentation en `direct_post` et contrôle
   **cinq conditions**.

**Tableau 3.1 — Ce que le vérificateur contrôle**

| Condition | Ce qu'elle empêche |
|---|---|
| Signature de l'attestation | Un document fabriqué de toutes pièces |
| Émetteur dans la liste de confiance | Un document authentiquement signé... par n'importe qui |
| Position non révoquée dans la liste d'état | Un document retiré mais toujours présentable |
| `nonce` correspondant à la demande | Le rejeu d'une présentation captée ailleurs |
| Détenteur égal au sujet de l'attestation | L'usage d'une attestation volée à autrui |

Le code affiché ne porte que deux paramètres — l'identifiant du vérificateur, et
où lire le reste.
Tout y mettre produisait un code de version 25, soit 117 modules de côté : à
l'écran, 2,2 pixels par module, quand un appareil photo en réclame quatre à six.
Le téléphone ne réagissait pas. Ce n'était pas une demande invalide, c'était une
demande **illisible**.

## La révocation

Chaque attestation porte un bloc `credentialStatus` désignant sa position dans
une **liste d'état** publiée, au format **Bitstring Status List** du W3C : un
tableau de 131 072 bits, compressé puis encodé, et signé par l'État. Un bit à 1
signifie « révoquée ».

Ce format a deux propriétés qui justifient sa complexité apparente. D'abord, il
ne divulgue rien : consulter la liste ne révèle pas quelle attestation on
vérifie, puisqu'on télécharge la liste entière. Ensuite, il est **hors ligne
après téléchargement** — le vérificateur n'a pas besoin d'interroger l'État à
chaque contrôle.

Ce bloc doit être **connu avant la signature**, puisqu'il fait partie du contenu
signé. Un défaut réel a été corrigé sur ce point : l'attestation d'identité
était émise sans bloc de statut, et se trouvait donc être la seule du système à
être irrévocable *en pratique* — sa révocation s'inscrivait en base, mais aucun
vérificateur tiers n'avait moyen de s'en apercevoir, faute d'être renvoyé
quelque part.

### Pourquoi la révocation est indispensable ici

Dans un système classique, retirer un document est trivial : on efface la ligne
dans la base, et la prochaine consultation ne trouve plus rien. Ce modèle-ci
interdit ce geste. L'attestation est partie chez le citoyen, dans son
portefeuille, éventuellement recopiée, éventuellement imprimée. **Aucun bouton
ne la fera disparaître.** C'est le prix de l'autonomie qu'on lui a donnée.

La révocation est la seule réponse possible à cette réalité, et elle procède par
un renversement : on ne retire pas le document, on **publie qu'il ne vaut plus**.
Le document continue d'exister, sa signature reste mathématiquement valide, et
c'est un tableau de bits signé par l'État qui dit désormais le contraire de ce
qu'il affirme.

Cette propriété a une conséquence que l'on souligne rarement : la révocation est
**réversible**. Rien n'ayant été détruit, le bit peut repasser à 0 et
l'attestation redevenir acceptable. Ce n'est pas une commodité, c'est une
nécessité : la révocation est un geste humain, et un geste humain se trompe.

### Le geste administratif

**Tableau 3.2 — Les chemins de la révocation**

| Endpoint | Rôle |
|---|---|
| `GET /api/auth/credentials/:uin` | Liste les attestations d'un citoyen, actives et révoquées |
| `POST /api/auth/credentials/:uin/revoquer` | Révoque, avec motif obligatoire |
| `DELETE /api/auth/credentials/:uin/revoquer` | Rétablit |
| `GET /api/auth/statut/1` | La liste d'état publiée, signée, que consulte tout vérificateur |

Trois garde-fous encadrent le geste, et chacun répond à une manière précise de
mal faire.

**Lister avant d'agir.** L'administrateur voit les attestations du citoyen avant
de choisir. Révoquer sans regarder, c'est retirer des documents qu'on n'a pas
examinés.

**Viser une attestation.** Le geste porte par défaut sur **une** attestation
désignée, jamais sur toutes. L'API ne le permettait pas à l'origine, et ce
défaut a produit un incident réel : la correction d'une date de naissance
erronée sur un acte a emporté du même mouvement l'attestation d'identité du
citoyen, qui n'avait pourtant rien de fautif. Pire, elle ne pouvait plus être
remplacée — l'émission refusait d'en créer une nouvelle au motif qu'il en
existait déjà une, sans regarder si elle était révoquée. Le citoyen se
retrouvait sans attestation d'identité valide, définitivement. Les deux défauts
sont corrigés : le ciblage est possible, et le remplacement ne voit plus que les
attestations vivantes.

La révocation en bloc subsiste — une identité usurpée doit pouvoir être
neutralisée d'un coup — mais elle est un choix séparé et explicitement nommé,
jamais le comportement par défaut d'un bouton.

**Inscrire un motif.** Un motif d'au moins trois caractères est exigé, faute de
quoi la requête est refusée. La raison est d'archivage : une révocation sans
raison inscrite ne se distingue pas d'une fausse manœuvre, et personne ne saura,
six mois plus tard, laquelle des deux c'était. Le motif est conservé avec la
date et l'identité de son auteur.

### L'écran

L'administrateur dispose d'un écran dédié, qui présente les attestations d'un
citoyen en deux ensembles : les actives, chacune avec son bouton de révocation,
et les révoquées, chacune avec son motif, sa date, son auteur et son bouton de
rétablissement.

Les attestations révoquées **restent affichées**. Les faire disparaître de
l'écran laisserait croire qu'elles ont été détruites, alors qu'elles sont
toujours chez leur détenteur — l'interface mentirait sur ce que le système fait
réellement. La confirmation le rappelle en toutes lettres avant chaque geste :
le document reste dans le portefeuille du citoyen et sur le papier qu'il a
peut-être imprimé ; ce qui change, c'est que tout vérificateur le refusera.

### Le cas réel : la rotation de la clé de l'État

La révocation a été exercée en vraie grandeur lors de la rotation décrite plus
haut. Les attestations signées par la clé compromise ont été identifiées non par
leur date, mais en reconstruisant l'ancienne clé *comme l'aurait fait un
attaquant* et en testant chaque signature contre elle — vingt d'entre elles.
Chacune a été révoquée à sa position, avec pour motif la rotation elle-même, et
remplacée par une attestation neuve à une position neuve.

Aucune n'a été réécrite, et c'est le point de méthode à retenir : une copie
pouvant déjà dormir dans un portefeuille, hors d'atteinte, réécrire une
attestation en base ne l'aurait pas atteinte. Seule sa position dans la liste
d'état pouvait l'invalider.

## Pourquoi le SSI est important dans cette solution

- **Contrôle par le citoyen.** Il détient ses attestations et choisit ce qu'il
  présente, plutôt que de dépendre d'un accès permanent à un fichier de l'État.

- **Absence de traçabilité par l'émetteur.** Le vérificateur ne contacte jamais
  l'État. Celui-ci ne peut donc pas constituer, même passivement, l'historique
  des lieux où un citoyen a prouvé son identité. C'est la différence de nature
  avec un registre consultable.

- **Vérifiabilité autonome.** Chaque attestation est signée par le DID publié de
  l'État. Un tiers la contrôle seul, sans compte, sans convention, sans appel
  réseau vers la plateforme.

- **Continuité de service.** Une attestation reste vérifiable même si la
  plateforme est indisponible — sa validité ne dépend pas de la disponibilité de
  son émetteur.

- **Granularité.** Chaque document est un objet distinct, avec sa propre
  position de révocation. Le citoyen présente son permis sans exposer son acte
  de naissance.

## Ce que cette couche ne fait pas encore

Un rapport qui ne dirait que ce qui marche serait un argumentaire, pas un
rapport. Quatre limites sont connues et assumées.

**La divulgation reste totale.** Nommer les champs demandés les rend *visibles*
au citoyen, pas *exclusifs* : le format actuel transmet l'attestation entière,
quels que soient les champs réclamés. Restreindre réellement ce qui voyage
suppose un format à divulgation sélective — **SD-JWT** — que les attestations
n'emploient pas encore. Le citoyen voit donc ce qui est demandé, mais ce qui
part reste le tout.

**Le portefeuille interne est gardé.** Les clés des citoyens sont dérivées par
la plateforme, qui peut donc les régénérer. C'est un portefeuille *custodial* :
l'autonomie est réelle vis-à-vis du vérificateur, elle ne l'est pas encore
vis-à-vis de l'émetteur. Le portefeuille mobile, lui, engendre sa propre clé —
c'est là que le modèle est pleinement réalisé.

**L'adresse publique est provisoire.** La liste d'état est publiée derrière un
tunnel dont l'adresse change à chaque redémarrage. Cette adresse étant gravée
dans chaque attestation au moment de la signature, un changement rendrait le
contrôle de révocation injoignable pour toutes celles déjà émises. Une adresse
stable est un prérequis de mise en service, pas une amélioration.

**Le demandeur n'est pas prouvé.** Le nom du vérificateur — « ministère de
justice », par exemple — n'est que déclaré : c'est ce qu'a saisi la personne qui
a ouvert la session, et la demande est signée par la clé de l'État, commune à
tous les vérificateurs. Le portefeuille Empe ne l'affiche d'ailleurs pas, à
juste titre. Le citoyen consent donc à présenter **un document**, sans savoir
**à qui**. Il faudrait que chaque vérificateur dispose de sa propre identité,
établie et signant ses propres demandes.

## Conclusion

Le SSI ajoute à la plateforme une couche d'identité que le citoyen possède
réellement, au-delà de la session ouverte par e-Signet. En s'appuyant sur des
standards ouverts — DID, Verifiable Credentials, OpenID4VCI, OpenID4VP,
Bitstring Status List — la plateforme émet des attestations portables, et les
rend contrôlables par des tiers qui ne la connaissent pas. Les limites
subsistantes ne remettent pas en cause l'architecture : elles désignent
précisément les travaux qui la complèteraient.

<!--PAGEBREAK-->

# Partie 4 : Résultats de l'intégration

## Introduction

Cette partie rassemble les résultats observés sur le déploiement en
fonctionnement, sous deux formes : des **relevés chiffrés**, mesurés sur le
système, et des **captures d'écran** illustrant chaque étape de la chaîne
Registre → e-Signet → Guichet Unique → portefeuille → vérificateur.

## Ce qui a été mesuré

**Tableau 4.1 — Le parc d'attestations, après rotation de la clé**

| Grandeur | Valeur |
|---|---|
| Attestations actives | 18 |
| Attestations révoquées | 32 |
| Citoyens sans attestation d'identité valide | aucun |
| Attestations actives portant un bloc de statut | 13 sur 13 réelles |
| Sans bloc de statut | 5 fiches de démonstration, antérieures à la signature réelle |

**Tableau 4.2 — Les contrôles vérifiés sur le système**

| Contrôle | Résultat observé |
|---|---|
| Signature fraîche validée par la clé publiée sur le domaine | conforme |
| Attestation signée par l'ancienne clé | refusée — « no matching public key found » |
| Positions révoquées dans la liste d'état publiée | 14 positions testées, toutes à 1 |
| Positions réémises | 11 positions testées, toutes à 0 |
| Liste d'état elle-même | signée par la clé publiée |
| Attestation forgée présentée à la vérification | refusée |
| Attestation valide présentée par un autre détenteur | refusée |

**Tableau 4.3 — Le cycle de révocation, mesuré sur une attestation de test**

| Étape | Résultat observé |
|---|---|
| Bit de la position 43 au départ | 0 |
| Révocation ciblée | `200` — positions touchées `[43]`, nombre `1` |
| Bit après révocation | 1 |
| Rétablissement | `200` — positions `[43]` |
| Bit après rétablissement | 0 |
| Révocation avec un motif de moins de trois caractères | `400` — refusée |

Le premier enseignement de ce relevé est le **nombre : 1**. Le geste ne touche
qu'une attestation, là où l'API d'origine aurait révoqué les douze attestations
actives du même citoyen. Le second est que le bit suit **dans les deux sens**
dans la liste d'état publiée et signée : la révocation n'est pas une écriture
privée en base, c'est une publication, et elle se défait.

## Les captures à joindre

> **Note.** Les figures ci-dessous doivent être capturées sur le déploiement
> avant l'impression du mémoire. Les légendes sont rédigées ; il reste à
> insérer les images en respectant l'ordre, qui suit la chaîne de bout en bout.

**Le socle d'identité**

- *Figure 6* — Le poste d'enrôlement : capture du portrait et contrôle de
  qualité.
- *Figure 7* — La déduplication : un dossier mis en litige et l'écran de
  décision de l'agent.
- *Figure 8* — L'attribution de l'UIN à 14 chiffres.
- *Figure 9* — La fiche d'un individu au registre, avec sa filiation.

**L'authentification**

- *Figure 10* — L'écran de choix « identité nationale » sur le Guichet Unique.
- *Figure 11* — L'écran de saisie de l'UIN sur e-Signet.
- *Figure 12* — L'écran de consentement d'e-Signet, avec la liste des attributs
  demandés.
- *Figure 13* — Le tableau de bord du citoyen après ouverture de session.

**La démarche et le document**

- *Figure 14* — Le catalogue des services ministériels.
- *Figure 15* — La saisie de la filiation par l'agent instructeur.
- *Figure 16* — L'acte de naissance mis en page, avec son code QR de preuve.
- *Figure 17* — Le PDF ouvert, montrant l'attestation signée en pièce jointe.

**Le portefeuille et la vérification**

- *Figure 18* — Le code QR d'offre affiché par la plateforme.
- *Figure 19* — L'attestation reçue dans Inji Web.
- *Figure 20* — L'attestation reçue dans le portefeuille mobile Empe.
- *Figure 21* — L'écran du portefeuille : choix de l'attestation à présenter,
  et accord du citoyen.
- *Figure 22* — Le verdict du vérificateur : attestation acceptée.
- *Figure 23* — Le verdict pour une attestation révoquée : refusée, avec le
  motif.

**La révocation, côté administration**

- *Figure 24* — L'écran de révocation : les attestations d'un citoyen, actives
  et révoquées.
- *Figure 25* — La confirmation, avec le motif obligatoire et le rappel que le
  document reste chez son détenteur.
- *Figure 26* — Une attestation révoquée, portant son motif, sa date et son
  auteur.

## Conclusion

Les relevés confirment que la chaîne fonctionne de bout en bout et, ce qui
importe davantage, qu'elle **refuse** ce qu'elle doit refuser : une attestation
forgée, une attestation volée, une attestation révoquée, une attestation signée
par une clé qui n'est plus celle de l'État. Un système d'identité ne se juge pas
à ce qu'il accepte.

<!--PAGEBREAK-->

# Conclusion générale

Ces trois parties décrivent une chaîne de confiance complète, de l'enrôlement à
la vérification par un tiers.

Le **registre national** établit l'identité et en garantit l'unicité par la
biométrie, avec un arbitrage humain là où l'automatisme se tromperait. **e-Signet**
authentifie le citoyen au nom de ce registre, sans jamais exposer la base ni
laisser un facteur d'authentification transiter par la plateforme, et ne
restitue qu'un pseudonyme sectoriel qui interdit le recoupement entre services
(partie 1). Le **Guichet Unique**, en tant qu'application partenaire, traduit
cette identité en session applicative, instruit les démarches, et fait signer
les documents ministériels par une clé d'État qui ne quitte jamais le service
qui la détient (partie 2). Enfin, la **couche SSI** transforme ces documents en
attestations que le citoyen détient lui-même et présente à qui il veut, sous le
contrôle de cinq vérifications indépendantes, sans que l'État apprenne jamais à
qui elles ont été montrées (partie 3).

L'architecture en couches — autorité d'identité, intégration applicative, puis
identité auto-souveraine — n'est pas un empilement de technologies. Chaque étage
répond d'une question distincte : *qui est cette personne ?*, *qu'a-t-elle le
droit de demander ?*, *comment le prouve-t-elle ailleurs ?* Les tenir séparés est
ce qui permet de dire, pour chaque donnée affichée à l'écran, quelle institution
en répond — et c'est la première condition pour qu'un système public soit
vérifiable par d'autres que ceux qui l'ont écrit.

Le travail laisse quatre chantiers ouverts, énoncés sans détour : la divulgation
sélective des attestations, l'émancipation du portefeuille interne vis-à-vis de
l'émetteur, la publication de la liste d'état à une adresse stable, et une
identité propre à chaque vérificateur. Aucun ne remet en cause le modèle ; tous
désignent ce qu'il faudrait pour le mettre en service réel.
