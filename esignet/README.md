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

## 5. Sécurité

`client-private.jwk.json` est la **clé privée** du client OIDC : elle ne doit
pas être publiée. Elle est exclue du dépôt (voir `.gitignore`). En production,
elle serait conservée dans un gestionnaire de secrets.

---

## 6. État de l'intégration

| Étape | Statut |
|-------|--------|
| Déploiement d'e-Signet (images officielles MOSIP) | ✅ fait |
| Création d'un citoyen dans le registre MOSIP | ✅ fait |
| Enregistrement du client OIDC `guichet-unique-gn` | ✅ fait |
| Page d'autorisation e-Signet reconnaissant le guichet | ✅ vérifié |
| Bouton « Se connecter avec e-Signet » dans le frontend | ⏳ à faire |
| Échange du code contre un jeton + UserInfo côté auth-service | ⏳ à faire |

> Le parcours d'authentification actuel (OTP / biométrie / mot de passe) reste
> **inchangé et fonctionnel** : l'intégration e-Signet est **additive**.
