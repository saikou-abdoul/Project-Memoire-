# Intégration MOSIP e-Signet — configuration réelle

Ce dossier contient la configuration permettant à la plateforme **Guichet
Unique** de s'authentifier auprès du **vrai service MOSIP e-Signet**, déployé
localement à partir des images officielles MOSIP.

> **Ce n'est plus un mock que j'ai écrit** : e-Signet est le service
> d'authentification OIDC officiel de MOSIP (dépôt `mosip/esignet`). Seules les
> **données d'identité** proviennent du `mock-identity-system` fourni par MOSIP,
> un registre national réel n'étant pas accessible publiquement.

---

## 1. Déployer e-Signet

```bash
git clone --depth 1 https://github.com/mosip/esignet.git ~/Desktop/esignet-mosip
cd ~/Desktop/esignet-mosip/docker-compose
# copier local-override.yml (fourni ici) dans ce dossier
docker compose -p esignet -f docker-compose.yml -f local-override.yml up -d
```

Le fichier `local-override.yml` (copie dans ce dossier) résout deux conflits
avec la plateforme du guichet et l'architecture Apple Silicon :

| Problème | Correction |
|----------|------------|
| e-Signet UI utilise le port **3000** (déjà pris par l'API Gateway) | UI exposée sur **3010** |
| Redis e-Signet utilise **6379** (déjà pris par le Redis du guichet) | exposé sur **6380** |
| Images MOSIP publiées en **amd64**, machine en **arm64** | `platform: linux/amd64` (émulation) |

### Services déployés

| Service | Port | Rôle |
|---------|------|------|
| `esignet` | 8088 | service d'authentification OIDC (backend) |
| `esignet-ui` | 3010 | interface de connexion officielle |
| `mock-identity-system` | 8082 | registre d'identité (fourni par MOSIP) |
| `database` | 5455 | PostgreSQL propre à e-Signet |
| `redis` | 6380 | cache e-Signet |

### Redémarrer la pile après un arrêt

**Ne pas utiliser `docker start` ni `docker compose start`.** Les images MOSIP
ne sont pas conçues pour être relancées : leurs scripts d'entrée dézippent des
pré-requis et déplacent des dossiers, opérations qui échouent sur les fichiers
laissés par le lancement précédent.

```bash
python3 esignet/redemarrer.py          # redémarrage complet
python3 esignet/redemarrer.py --etat   # afficher l'état sans rien changer
```

Le script recrée les trois services applicatifs — couche d'écriture neuve — et
**purge dans le même mouvement les références de clés en base**. Les deux
opérations sont indissociables : recréer un conteneur efface le **keystore
PKCS12** qui contient les clés maîtres, alors que la base garde leurs
références ; l'application réclame alors une clé absente et s'arrête.

| Symptôme au redémarrage | Cause |
|---|---|
| `mv: cannot overwrite 'hsm-client/client': Directory not empty` | script d'init rejoué sur des fichiers existants |
| `can't cd to /usr/share/nginx/html/plugins/temp` | idem, côté interface |
| `NoSuchSecurityProviderException: KER-KMA-004 --> No such alias: …` | keystore recréé mais références de clés conservées en base |

La base n'est jamais recréée : le client OIDC `guichet-unique-gn` et les
identités enrôlées sont préservés. Seules les tables `key_alias` et `key_store`
sont vidées, et leur contenu est régénéré au démarrage.

### Vérifier que tout tourne

```bash
curl http://localhost:8088/v1/esignet/actuator/health          # {"status":"UP"}
curl http://localhost:8088/v1/esignet/oidc/.well-known/openid-configuration
curl http://localhost:8082/v1/mock-identity-system/actuator/health
```

---

## 2. Créer un citoyen dans le registre MOSIP

Voir `create-user.json` (identité de test guinéenne, UIN `96944662741625`).

```bash
curl -X POST http://localhost:8082/v1/mock-identity-system/identity \
     -H "Content-Type: application/json" -d @create-user.json
```

> Le champ `requestTime` doit être proche de l'heure courante (format
> `AAAA-MM-JJTHH:MM:SS.mmmZ`), sinon l'API renvoie `invalid_request`.

### Enrôler tous les citoyens du guichet

**Les deux registres sont distincts.** Un citoyen présent dans la base du
Guichet Unique n'existe pas pour autant dans le registre MOSIP : e-Signet refuse
alors l'authentification avec **`invalid_individual_id`**.

Le script `enroler-citoyens.py` lit les citoyens du guichet et les enregistre
dans le `mock-identity-system`, en reproduisant ce que ferait un centre
d'enrôlement. Il est **idempotent** — un citoyen déjà présent est ignoré.

```bash
python3 enroler-citoyens.py                    # tous les citoyens
python3 enroler-citoyens.py 12345678901234     # un seul
```

Les UIN non numériques (comptes `ESIGNET-…`) sont écartés : ce sont des
pseudonymes attribués par e-Signet, pas des identifiants nationaux.

---

## 3. Enregistrer le Guichet Unique comme client OIDC

Une paire de clés RSA a été générée (`client-public.jwk.json` /
`client-private.jwk.json`, kid `guichet-unique-key-1`) : e-Signet conserve la
**clé publique**, la plateforme signe ses requêtes avec la **clé privée**
(méthode `private_key_jwt`).

```bash
# 1) jeton CSRF
CSRF=$(curl -s -c cookies.txt http://localhost:8088/v1/esignet/csrf/token \
       | python3 -c "import sys,json;print(json.load(sys.stdin)['token'])")

# 2) création du client
curl -b cookies.txt -X POST http://localhost:8088/v1/esignet/client-mgmt/client \
     -H "Content-Type: application/json" -H "X-XSRF-TOKEN: $CSRF" \
     -d @create-oidc-client.json
```

**Client enregistré :**

| Paramètre | Valeur |
|-----------|--------|
| `clientId` | `guichet-unique-gn` |
| statut | `ACTIVE` |
| `redirectUris` | `http://localhost:4000/#/esignet/callback`, `http://localhost:5173/#/esignet/callback` |
| `clientAuthMethods` | `private_key_jwt` |
| `authContextRefs` | `mosip:idp:acr:generated-code`, `mosip:idp:acr:password` |
| `logoUri` | `http://localhost:4000/logo-guichet.svg` |

### Logo affiché sur la page e-Signet

e-Signet affiche le logo du service demandeur sur sa page de connexion, à côté
du sien. Le `logoUri` pointait initialement vers `/favicon.ico`, qui n'existait
pas : la page montrait une image cassée. J'ai donc créé
`frontend/public/logo-guichet.svg` — pastille aux couleurs de la plateforme,
édifice public et bandeau tricolore guinéen — servi par le frontend et déclaré
comme `logoUri`. Il sert aussi d'icône d'onglet du navigateur.

La mise à jour d'un client déjà enregistré se fait par `PUT` (et non `POST`) :

```bash
CSRF=$(curl -s -c cookies.txt http://localhost:8088/v1/esignet/csrf/token \
       | python3 -c "import sys,json;print(json.load(sys.stdin)['token'])")

curl -b cookies.txt -X PUT \
     http://localhost:8088/v1/esignet/client-mgmt/client/guichet-unique-gn \
     -H "Content-Type: application/json" -H "X-XSRF-TOKEN: $CSRF" \
     -d '{"requestTime":"…","request":{"clientName":"…","logoUri":"…","status":"ACTIVE", …}}'
```

---

## 4. Flux d'autorisation (OIDC)

URL d'autorisation à ouvrir depuis la plateforme :

```
http://localhost:3010/authorize
  ?client_id=guichet-unique-gn
  &redirect_uri=http://localhost:4000/#/esignet/callback
  &response_type=code
  &scope=openid profile
  &acr_values=mosip:idp:acr:generated-code
  &nonce=<aléatoire>&state=<aléatoire>
```

La page de connexion officielle e-Signet s'affiche avec le logo du Guichet
Unique, ce qui confirme la reconnaissance du client.

Endpoints OIDC exposés par e-Signet :

| Étape | Endpoint |
|-------|----------|
| Autorisation | `http://localhost:8088/authorize` |
| Jeton | `http://localhost:8088/v1/esignet/oauth/v2/token` |
| UserInfo | `http://localhost:8088/v1/esignet/oidc/userinfo` |
| Clés publiques | `http://localhost:8088/.well-known/jwks.json` |

---

## 5. Intégration côté plateforme

Le service `auth-service` porte l'intégration OIDC
(`src/services/esignet.service.js` + deux points d'entrée dans
`auth.controller.js`) :

| Route | Rôle |
|-------|------|
| `GET /api/auth/esignet/url` | construit l'URL d'autorisation, génère `state` et `nonce` |
| `POST /api/auth/esignet/callback` | échange le code, récupère l'identité, ouvre la session |

Côté frontend : bouton **« Se connecter avec MOSIP e-Signet »** sur la page de
connexion, et route `#/esignet/callback` (`EsignetCallbackPage.jsx`) qui vérifie
le `state` avant de transmettre le code.

### Deux pièges rencontrés

**1. L'audience de l'assertion client.** Le conteneur `auth-service` joint
e-Signet par `host.docker.internal:8088`, mais e-Signet valide le champ `aud`
de l'assertion contre son *issuer public* (`http://localhost:8088`). Utiliser
l'URL réseau dans `aud` provoque un refus `invalid_client`. D'où deux variables
distinctes : `ESIGNET_URL` (adresse appelée) et `ESIGNET_PUBLIC_URL` (audience).

**2. L'identifiant retourné.** e-Signet ne renvoie **jamais l'UIN** au service
client : le champ `sub` est un **pseudonyme propre à chaque client OIDC**
(ex. `2v6yfkNHPgZF`). C'est le principe de *minimisation des données* : le
guichet apprend que l'identité est certifiée par l'État sans obtenir
l'identifiant national. La plateforme rattache donc le citoyen par email ou
téléphone, et à défaut crée un compte `ESIGNET-<sub>`.

### Variables d'environnement

```
ESIGNET_ENABLED=true
ESIGNET_URL=http://host.docker.internal:8088     # adresse réseau appelée
ESIGNET_PUBLIC_URL=http://localhost:8088         # issuer public (champ « aud »)
ESIGNET_UI_URL=http://localhost:3010
ESIGNET_CLIENT_ID=guichet-unique-gn
ESIGNET_REDIRECT_URI=http://localhost:4000/#/esignet/callback
ESIGNET_PRIVATE_KEY_PATH=/app/esignet/client-private.jwk.json
```

---

## 6. Sécurité

`client-private.jwk.json` est la **clé privée** du client OIDC : elle ne doit
pas être publiée. Elle est exclue du dépôt (voir `.gitignore`). En production,
elle serait conservée dans un gestionnaire de secrets.

---

## 7. État de l'intégration

| Étape | Statut |
|-------|--------|
| Déploiement d'e-Signet (images officielles MOSIP) | ✅ fait |
| Création d'un citoyen dans le registre MOSIP | ✅ fait |
| Enregistrement du client OIDC `guichet-unique-gn` | ✅ fait |
| Page d'autorisation e-Signet reconnaissant le guichet | ✅ vérifié |
| Bouton « Se connecter avec e-Signet » dans le frontend | ✅ fait |
| Échange du code contre un jeton + UserInfo côté auth-service | ✅ fait |
| Parcours complet testé de bout en bout | ✅ vérifié |

**Parcours vérifié** : bouton → page officielle e-Signet → saisie de l'UIN
`96944662741625` → OTP → écran de consentement MOSIP → retour sur le guichet →
session ouverte pour *Amadou Oury BAH*, avec DID Veramo (`did:key:z6Mk…`),
Verifiable Credential émis et accès journalisé dans `historique_acces`.

> Le parcours d'authentification actuel (OTP / biométrie / mot de passe) reste
> **inchangé et fonctionnel** : l'intégration e-Signet est **additive**.
