# ÉTUDE DÉTAILLÉE DE MOSIP e-SIGNET

## et de sa mise en place

> Tous les relevés de ce document proviennent du déploiement local, interrogé le
> 21 août 2026. Les valeurs affichées sont celles que les services renvoient
> réellement, non celles annoncées par la documentation — l'écart entre les deux
> fait l'objet de la section 6.

---

# 1. Ce qu'est e-Signet

## 1.1 Sa place dans l'architecture MOSIP

MOSIP sépare l'**enrôlement** — inscrire une personne au registre — de
l'**authentification** — vérifier qu'une personne est bien celle qu'elle
prétend. e-Signet occupe le second rôle.

Sa fonction est d'être le **point de passage unique** entre un service en ligne
et le registre national. Le service tiers ne parle jamais au registre : il parle
à e-Signet, en OpenID Connect, et ignore tout du fonctionnement interne du
registre.

Cette interposition a une conséquence directe : le service tiers **n'obtient
jamais l'identifiant national**. Il reçoit un pseudonyme, ce que détaille la
section 2.3.

## 1.2 Ce qu'il fait, et ce qu'il ne fait pas

**Il fait** : recevoir une demande d'autorisation, présenter une interface de
connexion, déclencher l'envoi d'un code à usage unique, recueillir le
consentement du citoyen, délivrer un code d'autorisation puis des jetons, et
exposer les attributs consentis.

**Il ne fait pas** : détenir les identités. Le registre est un composant
distinct. Dans ce travail, c'est le `mock-identity-system` fourni par MOSIP — un
registre national réel n'étant pas accessible publiquement.

**Il ne fait pas non plus** : délivrer des attestations vérifiables. C'est le
rôle d'Inji Certify, ou, dans ce mémoire, de ma propre plateforme.

## 1.3 Les composants déployés

**Tableau 1.1 — Images et ports relevés**

| Conteneur | Image | Port | Rôle |
|---|---|---|---|
| `esignet-esignet-1` | `mosipid/esignet-with-plugins:1.8.0` | 8088 | service d'authentification |
| `esignet-esignet-ui-1` | `mosipid/oidc-ui:1.8.0` | 3010 | interface de connexion |
| `esignet-mock-identity-system-1` | `mosipid/mock-identity-system:0.13.0` | 8082 | registre d'identité |
| `esignet-database-1` | `postgres:bookworm` | 5455 | base d'e-Signet |
| `esignet-redis` | `redis:6.0` | 6380 | cache des transactions |

L'interface et le service sont **deux images distinctes**. C'est une propriété
utile : un État peut remplacer l'interface par la sienne sans toucher au moteur
d'authentification.

---

# 2. Les principes de fonctionnement

## 2.1 Le flux retenu

e-Signet implémente le flux **authorization code** d'OpenID Connect. Le document
de découverte, relevé sur le déploiement, le confirme :

**Tableau 2.1 — Capacités annoncées**

| Paramètre | Valeur relevée |
|---|---|
| `response_types_supported` | `["code"]` |
| `subject_types_supported` | `["pairwise"]` |
| `token_endpoint_auth_methods_supported` | `["private_key_jwt"]` |
| `id_token_signing_alg_values_supported` | `["RS256", "PS256"]` |
| `code_challenge_methods_supported` | `["S256"]` |
| `scopes_supported` | `openid, profile, email, phone, address` |

Trois de ces lignes méritent d'être commentées, car elles déterminent la
conception du client.

## 2.2 L'authentification du client par signature

`token_endpoint_auth_methods_supported` ne contient **que** `private_key_jwt`.
Aucun secret partagé n'est accepté.

Concrètement, pour échanger le code d'autorisation contre des jetons, le service
tiers doit produire une **assertion** — un jeton signé avec sa clé privée, dont
e-Signet détient la clé publique. Mon implémentation la compose ainsi :

| Champ | Valeur | Raison |
|---|---|---|
| `iss` | l'identifiant du client | qui signe |
| `sub` | l'identifiant du client | pour qui |
| `aud` | l'URL **publique** du point de jetons | anti-rejeu vers un autre serveur |
| `jti` | un identifiant aléatoire unique | anti-rejeu de l'assertion |
| `exp` | courte durée de vie | fenêtre d'attaque réduite |

Le champ `aud` a été la source d'une panne détaillée en 5.2 : il doit
correspondre à l'adresse **par laquelle e-Signet se connaît lui-même**, et non à
celle par laquelle mon service le joint.

## 2.3 Le pseudonyme sectoriel

`subject_types_supported` vaut `["pairwise"]`. C'est la propriété la plus
importante du dispositif au regard de la protection des données.

e-Signet ne renvoie **jamais** l'identifiant national. Il renvoie un `sub`
calculé à partir de l'identité **et du partenaire** qui interroge. Deux
administrations distinctes reçoivent donc deux pseudonymes différents pour le
même citoyen, et ne peuvent pas rapprocher leurs fichiers à partir de cet
identifiant.

**Mesure réalisée.** Les deux clients enregistrés sur ce déploiement partagent le
même partenaire :

| Client | `rp_id` | Usage |
|---|---|---|
| `guichet-unique-gn` | `mock-relying-party-id` | connexion sur la plateforme |
| `mimoto-guichet-gn` | `mock-relying-party-id` | flux portefeuille |

Ils reçoivent donc le **même** pseudonyme pour un même citoyen. C'est ce qui
permet à ma plateforme de retrouver le citoyen à partir du jeton présenté par le
portefeuille — sans cette identité de partenaire, la chaîne casserait.

**Le pseudonyme est déterministe.** La base d'e-Signet a été entièrement
reconstruite au cours de ce travail : schéma recréé, clés de signature purgées et
régénérées, clients réenregistrés, citoyens réenrôlés. Après quoi le pseudonyme
d'un citoyen était **inchangé** — ni sa date de création ni celle de modification
n'avaient bougé dans ma base.

C'est une propriété essentielle pour un déploiement réel : un citoyen ne perd pas
le lien avec ses attestations parce que son fournisseur d'identité a redémarré.

*Réserve : ce constat vaut pour une reconstruction du schéma et des clés. Il ne
dit rien d'une migration où l'identifiant du partenaire changerait.*

## 2.4 Les niveaux d'assurance

e-Signet expose plusieurs `acr_values`, qui décrivent **comment** le citoyen s'est
authentifié : code à usage unique, mot de passe, connaissance, portefeuille lié,
biométrie.

Mon client en déclare deux : `mosip:idp:acr:generated-code` et
`mosip:idp:acr:password`. Le premier correspond au parcours par code reçu.

L'intérêt est qu'un service exigeant peut **refuser** un niveau trop faible : un
acte d'état civil n'a pas à se contenter du même niveau qu'une consultation de
statut.

## 2.5 Le consentement et les attributs essentiels

Mon client déclare six attributs : `name`, `email`, `gender`, `phone_number`,
`picture`, `birthdate`. e-Signet présente au citoyen un écran où il autorise ou
refuse chacun.

Ce mécanisme a révélé une limite du consentement absolu, traitée en 5.4.

---

# 3. La mise en place, pas à pas

## 3.1 Les conflits à résoudre d'abord

Un déploiement local se heurte immédiatement à trois collisions, parce que la
plateforme du guichet occupe déjà les ports concernés.

**Tableau 3.1 — Conflits et remappages**

| Conflit | Port d'origine | Port retenu |
|---|---|---|
| Interface e-Signet contre la passerelle du guichet | 3000 | **3010** |
| Redis d'e-Signet contre le Redis du guichet | 6379 | **6380** |
| Base d'e-Signet contre la base du guichet | 5432 | **5455** |

S'y ajoute une contrainte d'architecture : les images MOSIP sont publiées en
`amd64`, et une machine Apple Silicon est en `arm64`. Sans déclaration explicite,
les conteneurs refusent de démarrer.

## 3.2 Le fichier de surcharge

Ces quatre corrections sont réunies dans un fichier `local-override.yml`, qui ne
modifie ni l'image ni le fichier d'origine :

```yaml
services:
  esignet-ui:
    ports: !override
      - "3010:3000"
  redis:
    ports: !override
      - "6380:6379"
  database:
    ports: !override
      - "5455:5432"
  esignet:
    platform: linux/amd64
```

Ce choix est important pour la reproductibilité : le dépôt MOSIP reste intact, et
les adaptations locales sont lisibles d'un seul fichier.

## 3.3 Le démarrage

```bash
git clone --depth 1 https://github.com/mosip/esignet.git ~/Desktop/esignet-mosip
cd ~/Desktop/esignet-mosip/docker-compose
docker compose -p esignet -f docker-compose.yml -f local-override.yml up -d
```

**Le `-p esignet` n'est pas facultatif.** Sans lui, Compose déduit le nom du
projet du dossier — qui s'appelle littéralement `docker-compose` — et fabrique un
second jeu de conteneurs entrant en conflit de ports avec le premier. Ce piège a
coûté une panne complète, détaillée en 5.5.

## 3.4 La paire de clés du client

L'authentification par `private_key_jwt` suppose une paire de clés RSA. e-Signet
conserve la **publique**, la plateforme signe avec la **privée**.

La clé privée ne doit jamais quitter le service : elle est exclue du dépôt par
`.gitignore`. Seule la publique figure dans le payload d'enregistrement.

## 3.5 L'enregistrement du client OIDC

Deux appels, dans cet ordre — le second échoue sans le premier :

```bash
CSRF=$(curl -s -c cookies.txt http://localhost:8088/v1/esignet/csrf/token \
       | python3 -c "import sys,json;print(json.load(sys.stdin)['token'])")

curl -b cookies.txt -X POST http://localhost:8088/v1/esignet/client-mgmt/client \
     -H "Content-Type: application/json" -H "X-XSRF-TOKEN: $CSRF" \
     -d @create-oidc-client.json
```

**Le `requestTime` du payload doit être rafraîchi.** MOSIP refuse un horodatage
ancien avec `invalid_request` — voir 5.6.

**Tableau 3.2 — Client enregistré**

| Paramètre | Valeur |
|---|---|
| `clientId` | `guichet-unique-gn` |
| statut | `ACTIVE` |
| `rp_id` | `mock-relying-party-id` |
| redirections | `http://localhost:4000/#/esignet/callback` |
| authentification | `private_key_jwt` |
| claims | `name, email, gender, phone_number, picture, birthdate` |
| `acr` | `generated-code`, `password` |

Un second client, `mimoto-guichet-gn`, est enregistré pour le flux portefeuille,
avec `http://localhost:3004/redirect` comme redirection.

## 3.6 L'enrôlement des citoyens

**Les deux registres sont distincts.** Un citoyen présent dans la base du guichet
n'existe pas pour autant dans le registre MOSIP : e-Signet refuse alors
l'authentification avec `invalid_individual_id`.

Le script `enroler-citoyens.py` lit les citoyens du guichet et les inscrit dans le
`mock-identity-system`, reproduisant ce que ferait un centre d'enrôlement. Il est
idempotent.

```bash
python3 enroler-citoyens.py
```

**Relevé après exécution** : 14 identités enrôlées, 0 échec. La base du guichet en
compte 15 — l'écart correspond exactement au compte identifié par un pseudonyme
`ESIGNET-…`, que le script écarte volontairement : ce n'est pas un identifiant
national.

Une identité est stockée dans `mockidentitysystem.mock_identity`, sous forme de
deux colonnes seulement — `individual_id` et un document JSON contenant le code
personnel, le courriel, le téléphone, les noms déclinés en anglais et en
français, le genre et la date de naissance.

## 3.7 La configuration côté plateforme

Quatre paramètres suffisent au service d'authentification du guichet :
l'identifiant du client, le chemin de la clé privée, l'URL d'e-Signet **telle que
le serveur la joint**, et l'URL **publique** d'e-Signet — celle qui sert
d'audience à l'assertion.

Le dédoublement de l'URL n'est pas une élégance : c'est le correctif de la panne
décrite en 5.2.

---

# 4. Le parcours complet

**Tableau 4.1 — Les huit étapes, éprouvées par appels d'interfaces**

| # | Acteur | Action |
|---|---|---|
| 1 | Plateforme | lit le document de découverte |
| 2 | Plateforme | construit l'URL d'autorisation (`state`, `nonce`, claims) |
| 3 | Citoyen | saisit son UIN sur l'interface e-Signet |
| 4 | e-Signet → registre | déclenche et valide le code à usage unique |
| 5 | Citoyen | consent aux attributs, écran par écran |
| 6 | e-Signet | redirige avec un **code d'autorisation à usage unique** |
| 7 | Plateforme | échange le code contre des jetons, assertion signée à l'appui |
| 8 | Plateforme | interroge `userinfo` et reçoit les attributs consentis |

Le fait d'avoir éprouvé ce parcours **sans navigateur**, par appels directs, est
ce qui a permis d'isoler chaque défaut à l'étape exacte où il se produisait. Une
démonstration à l'écran n'aurait montré qu'un échec global.

---

# 5. Les difficultés rencontrées

Cette section est le cœur de l'étude. Chaque difficulté est donnée avec son
symptôme, sa cause réelle et son correctif.

## 5.1 `invalid_individual_id`

**Symptôme.** La saisie d'un UIN pourtant valide dans la base du guichet est
refusée.

**Cause.** Les deux registres sont distincts. Le citoyen n'existait pas dans le
registre MOSIP.

**Correctif.** Le script d'enrôlement de 3.6.

**Enseignement.** C'est le comportement correct, et il est instructif : il
matérialise le fait que ma plateforme **n'est pas** le registre national. Elle le
consulte.

## 5.2 `invalid_client` sur l'échange de jetons

**Symptôme.** L'assertion signée est rejetée, alors que la clé publique est bien
enregistrée.

**Cause.** Le champ `aud` de l'assertion portait l'adresse par laquelle mon
service joint e-Signet dans le réseau Docker. Or e-Signet compare cette audience à
sa **propre adresse publique**. Les deux diffèrent.

**Correctif.** Dissocier deux paramètres : l'URL de connexion et l'URL publique
servant d'audience.

**Enseignement.** Dans un réseau conteneurisé, un service porte plusieurs
adresses selon qui le regarde. Tout mécanisme fondé sur l'audience y est
sensible.

## 5.3 `403` sur toutes les demandes d'autorisation

**Symptôme.** Chaque demande d'autorisation est refusée avant même d'atteindre le
service.

**Cause.** La protection contre la falsification de requête. La liste des chemins
dispensés, livrée par MOSIP, couvre `/oidc/**`, `/oauth/**`, `/client-mgmt/**` et
les `/linked-authorization/*` — mais **pas** `/authorization/**`.

**Correctif.** Ajouter ce chemin à la liste, par variable d'environnement, sans
modifier l'image.

**Réserve à énoncer.** Cette dispense **affaiblit la sécurité** et ne doit pas
être transposée en production. Elle est acceptable sur un poste de développement ;
elle ne l'est nulle part ailleurs.

**Enseignement méthodologique.** J'ai d'abord attribué cette panne à mon script de
redémarrage, puis à un cookie périmé, puis à un attribut de cookie — et appliqué
un correctif inutile avant d'identifier la cause. C'est un rappel de la
différence entre une hypothèse et une mesure.

## 5.4 Le compte sans nom

**Symptôme.** Un citoyen refusant tout partage sur l'écran de consentement obtient
un compte vide, inexploitable.

**Cause.** Le consentement était traité comme absolu.

**Correctif.** Le nom est déclaré **attribut essentiel**, et le service refuse
proprement la connexion avec un message explicite plutôt que de créer un compte
inutilisable.

**Enseignement.** Le consentement ne peut pas être total sans produire des
impasses. Le rôle de l'attribut essentiel est de rendre la frontière visible
**avant** que le citoyen décide.

## 5.5 Le nom de projet implicite

**Symptôme.** `Bind for 0.0.0.0:8090 failed: port is already allocated`, et une
partie seulement des conteneurs démarre.

**Cause.** Sans `name:` déclaré ni `-p`, Compose déduit le nom du projet du
dossier — et le calcule différemment selon sa version. Deux jeux de conteneurs
coexistaient alors, en conflit de ports.

**Correctif.** Figer le nom du projet dans le fichier, ou le passer par `-p`.

## 5.6 `requestTime` périmé

**Symptôme.** L'enregistrement du client échoue avec `requestTime:
invalid_request`.

**Cause.** MOSIP impose un horodatage proche de l'heure courante, comme protection
anti-rejeu. Un payload conservé dans un fichier vieillit.

**Correctif.** Régénérer l'horodatage au moment de l'appel, plutôt que de le
stocker.

## 5.7 Les volumes anonymes

**Symptôme.** Après recréation du conteneur, la base d'e-Signet est vide : plus de
client, plus d'identité.

**Cause.** Le fichier de composition ne déclare aucun volume pour les données de
Postgres. L'image en crée alors un **anonyme**, neuf à chaque recréation.

**Correctif.** Déclarer un volume nommé. *Cette correction a été appliquée à la
base d'Inji ; celle d'e-Signet reste à traiter.*

**Enseignement.** Une donnée dont l'emplacement n'est pas nommé est une donnée
qu'on perdra.

---

# 6. Les écarts entre l'annoncé et l'observé

Trois écarts ont été relevés par mesure directe. Ils illustrent la thèse
principale du mémoire : la conformité à une norme ne garantit pas
l'interopérabilité.

## 6.1 Le point de clés annoncé n'existe pas

Le document de découverte annonce :

```
jwks_uri = http://localhost:8088/.well-known/jwks.json
```

**Cette adresse renvoie `404`.** Le chemin réel est
`/v1/esignet/oauth/.well-known/jwks.json`, qui renvoie `200`.

Un client qui suivrait scrupuleusement le document de découverte — c'est-à-dire un
client **conforme** — serait incapable de vérifier la moindre signature.

## 6.2 Un champ obligatoire manquant

Le document de découverte compte 31 champs, mais **`grant_types_supported` en est
absent**, alors que la RFC 8414 le prescrit.

La conséquence a été concrète : le portefeuille Inji Web refusait de dialoguer
avec mon émetteur tant que ce champ n'était pas présent. J'ai dû le **réinjecter**
dans les métadonnées que ma plateforme republie.

## 6.3 Deux spécifications concurrentes

La description d'un serveur d'autorisation fait l'objet de deux textes :
*OpenID Connect Discovery*, qui publie sous
`/.well-known/openid-configuration`, et la **RFC 8414**, qui publie sous
`/.well-known/oauth-authorization-server`.

Deux composants appliquant chacun l'un des deux peuvent être tous deux conformes
et néanmoins incapables de se découvrir. C'est exactement ce qui s'est produit
entre e-Signet et le portefeuille.

---

# 7. Exploitation

## 7.1 Relancer

```bash
cd ~/Desktop/esignet-mosip/docker-compose && docker compose -p esignet -f docker-compose.yml -f local-override.yml up -d
```

## 7.2 Vérifier en trois commandes

```bash
curl -s http://localhost:8088/v1/esignet/oidc/.well-known/openid-configuration | head -c 200
```

```bash
docker exec esignet-database-1 psql -U postgres -d mosip_esignet -c "SELECT id, status FROM esignet.client_detail;"
```

```bash
docker exec esignet-database-1 psql -U postgres -d mosip_mockidentitysystem -c "SELECT count(*) FROM mockidentitysystem.mock_identity;"
```

## 7.3 Après une reconstruction

Trois opérations, dans l'ordre : appliquer la dispense CSRF, réenregistrer les
deux clients avec un horodatage frais, réenrôler les citoyens.

---

# 8. Réserves pour un déploiement réel

**La dispense CSRF doit être levée.** Elle affaiblit la protection contre la
falsification de requête et n'a de place que sur un poste de développement.

**La signature du jeton d'identité doit être vérifiée.** Dans le parcours de
connexion réalisé, le jeton est décodé sans contrôle de sa signature contre les
clés publiées. Acceptable sur un réseau local, inacceptable dès que le réseau
n'est plus de confiance.

**Le registre doit être réel.** Le `mock-identity-system` est un simulateur. La
chaîne d'authentification, elle, est réelle — mais la qualité de l'appariement et
la tenue à l'échelle ne sont pas démontrées par ce travail.

**Les données doivent être sur des volumes nommés.** La base d'e-Signet reste sur
un volume anonyme.

**Les adresses doivent être des noms de domaine.** Plusieurs contournements de ce
déploiement — l'alignement de l'audience, la réécriture d'adresses — n'existent
que parce que tout tourne sur une seule machine. Dans un déploiement où chaque
service porte un nom, ils disparaissent.

---

# 9. Conclusion

e-Signet remplit son office : il interpose entre un service en ligne et le
registre national une frontière qui protège l'identifiant national, impose une
authentification cliente par signature, et matérialise le consentement du citoyen.

Sa mise en place n'est pas difficile en soi — quelques conteneurs, deux appels
d'enregistrement, un script d'enrôlement. Ce qui prend du temps, et ce que cette
étude s'est attachée à consigner, ce sont les **écarts** : entre ce que la
documentation annonce et ce que le service renvoie, entre ce qu'une norme prescrit
et ce qu'une implémentation livre.

Ces écarts ne sont pas des défauts d'e-Signet en particulier. Ils sont la matière
ordinaire de l'intégration — et la raison pour laquelle celle-ci mérite d'être
traitée comme une difficulté à part entière, plutôt que comme la dernière étape
d'un projet.
