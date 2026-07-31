# Guide d'intégration de Keycloak (authentification réelle open source)

Ce guide explique **comment remplacer le mock d'authentification par Keycloak**,
une solution d'IAM open source réellement déployable. Il est **prêt à appliquer
plus tard** : aucun fichier de l'application n'est modifié ici. L'approche
recommandée est **additive et réversible** (un simple drapeau bascule entre
l'authentification actuelle et Keycloak).

> Rappel : Keycloak fournit nativement l'OTP, la biométrie moderne
> (WebAuthn/FIDO2), l'OIDC et la gestion des rôles — exactement les fonctions que
> mon mock MOSIP simulait. L'écosystème MOSIP/OpenCRVS utilise lui-même Keycloak.

---

## 1. Ce que Keycloak remplace dans mon architecture

| Aujourd'hui (mock) | Avec Keycloak |
|--------------------|---------------|
| JWT signés en local (HS256, `JWT_SECRET`) | JWT signés par Keycloak (RS256), vérifiés via JWKS |
| Mot de passe agent en base (bcrypt) | Utilisateurs gérés dans Keycloak |
| OTP simulé | OTP natif Keycloak (TOTP) |
| Biométrie simulée | WebAuthn / FIDO2 (passkeys) |
| Rôles dans le token maison | Rôles de realm Keycloak |

Le **middleware `verifyToken`** et la **logique métier** changent très peu :
seule la **façon de vérifier le token** évolue (clé publique Keycloak au lieu du
secret local).

---

## 2. Déployer Keycloak (Docker Compose)

Bloc à ajouter au `docker-compose.yml` (mode développement, base H2 intégrée
pour simplifier ; en production, on branche Keycloak sur PostgreSQL) :

```yaml
  keycloak:
    image: quay.io/keycloak/keycloak:26.0
    container_name: guichet_keycloak
    command: start-dev --import-realm
    environment:
      KC_BOOTSTRAP_ADMIN_USERNAME: admin
      KC_BOOTSTRAP_ADMIN_PASSWORD: admin
      KC_HTTP_PORT: 8080
    ports:
      - "8080:8080"
    volumes:
      - ./keycloak/realm-guichet.json:/opt/keycloak/data/import/realm-guichet.json:ro
```

Console d'administration : `http://localhost:8080` (admin / admin).

---

## 3. Configurer le realm, les clients et les rôles

Créer `keycloak/realm-guichet.json` (importé automatiquement au démarrage). Ce
fichier définit un realm `guichet-unique`, deux clients et trois rôles.

```json
{
  "realm": "guichet-unique",
  "enabled": true,
  "roles": {
    "realm": [
      { "name": "CITOYEN" },
      { "name": "AGENT" },
      { "name": "ADMIN" }
    ]
  },
  "clients": [
    {
      "clientId": "guichet-frontend",
      "publicClient": true,
      "standardFlowEnabled": true,
      "redirectUris": ["http://localhost:5173/*", "http://localhost:4000/*"],
      "webOrigins": ["*"]
    },
    {
      "clientId": "guichet-backend",
      "secret": "REMPLACER_PAR_UN_SECRET",
      "publicClient": false,
      "serviceAccountsEnabled": true,
      "directAccessGrantsEnabled": true
    }
  ],
  "users": [
    {
      "username": "admin@guichet.gov.gn",
      "email": "admin@guichet.gov.gn",
      "enabled": true,
      "credentials": [{ "type": "password", "value": "Admin@2026!", "temporary": false }],
      "realmRoles": ["ADMIN"]
    },
    {
      "username": "agent1@guichet.gov.gn",
      "email": "agent1@guichet.gov.gn",
      "enabled": true,
      "credentials": [{ "type": "password", "value": "Agent@2026!", "temporary": false }],
      "realmRoles": ["AGENT"]
    }
  ]
}
```

- **`guichet-frontend`** (client public) : pour une connexion par redirection
  OIDC (bouton « Se connecter » → page Keycloak).
- **`guichet-backend`** (client confidentiel) : pour que l'`auth-service`
  vérifie/introspecte les tokens, et pour le *Direct Access Grant*.

**Activer l'OTP / la biométrie** dans Keycloak (console) :
`Authentication → Required Actions` → activer *Configure OTP* et *Webauthn
Register*, ou les ajouter à un flux d'authentification.

---

## 4. Deux façons d'intégrer (choisir selon le besoin)

### Option A — Direct Access Grant (agents) — changement minimal

Le formulaire de connexion reste identique (email + mot de passe). L'`auth-service`
n'interroge plus la base + bcrypt, mais **demande un token à Keycloak** :

```js
// auth-service — nouvelle version de loginAgent (extrait illustratif)
const axios = require('axios');

async function loginViaKeycloak(email, password) {
  const params = new URLSearchParams({
    grant_type: 'password',
    client_id: 'guichet-backend',
    client_secret: process.env.KEYCLOAK_CLIENT_SECRET,
    username: email,
    password,
  });
  const { data } = await axios.post(
    `${process.env.KEYCLOAK_URL}/realms/guichet-unique/protocol/openid-connect/token`,
    params
  );
  return data.access_token; // JWT signé par Keycloak (contient les rôles)
}
```

Le frontend continue d'envoyer `{ email, password }` ; il reçoit un **token
Keycloak** au lieu du token maison. Aucune autre modification côté interface.

### Option B — Redirection OIDC (parcours standard)

Le bouton « Se connecter » redirige vers la page de Keycloak (login + OTP +
WebAuthn gérés par Keycloak), qui renvoie ensuite le token à l'application. Plus
« standard » mais demande d'adapter le frontend (librairie `keycloak-js` ou
`oidc-client-ts`).

---

## 5. Vérifier les tokens Keycloak (`verifyToken`)

Keycloak signe ses tokens en **RS256** (clé asymétrique). Le middleware récupère
la **clé publique du realm** (JWKS) et vérifie le token, puis mappe les rôles :

```js
// auth-service — middleware verifyToken adapté à Keycloak (extrait)
const jwt = require('jsonwebtoken');
const jwksClient = require('jwks-rsa');

const client = jwksClient({
  jwksUri: `${process.env.KEYCLOAK_URL}/realms/guichet-unique/protocol/openid-connect/certs`,
});
const getKey = (header, cb) =>
  client.getSigningKey(header.kid, (e, key) => cb(e, key?.getPublicKey()));

const verifyToken = (roles = []) => (req, res, next) => {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  jwt.verify(token, getKey, { algorithms: ['RS256'] }, (err, decoded) => {
    if (err) return res.status(401).json({ success: false, message: 'Token invalide' });
    // Les rôles de realm Keycloak sont dans decoded.realm_access.roles
    const userRoles = decoded.realm_access?.roles || [];
    if (roles.length && !roles.some((r) => userRoles.includes(r))) {
      return res.status(403).json({ success: false, message: 'Accès refusé' });
    }
    req.user = { id: decoded.sub, email: decoded.email, role: userRoles.find((r) => roles.includes(r)) || userRoles[0] };
    next();
  });
};
```

Dépendance à ajouter : `npm install jwks-rsa` dans l'auth-service.

---

## 6. Variables d'environnement à ajouter (`.env`)

```env
# ── Keycloak (authentification réelle) ──
AUTH_PROVIDER=keycloak            # "keycloak" ou "legacy" (bascule réversible)
KEYCLOAK_URL=http://keycloak:8080 # nom du service dans le réseau Docker
KEYCLOAK_REALM=guichet-unique
KEYCLOAK_CLIENT_ID=guichet-backend
KEYCLOAK_CLIENT_SECRET=REMPLACER_PAR_UN_SECRET
```

Le drapeau `AUTH_PROVIDER` permet de **basculer** entre l'authentification
actuelle (`legacy`) et Keycloak sans supprimer le code existant — c'est ce qui
rend l'intégration **réversible** et sans risque pour la démo.

---

## 7. Et le parcours citoyen (MOSIP) ?

Keycloak **n'est pas** un système d'identité nationale : il gère
l'authentification et les comptes, pas le registre biométrique national.
Deux stratégies possibles :

1. **Recommandé (hybride)** : garder le parcours **citoyen** sur MOSIP
   (OTP/biométrie + eKYC) et utiliser **Keycloak pour les agents/administrateurs**
   (comptes internes). C'est cohérent avec la réalité : MOSIP = identité des
   citoyens, Keycloak = accès des agents.
2. **Fédération** : configurer MOSIP **e-Signet** comme *Identity Provider* dans
   Keycloak — Keycloak devient alors la façade unique, et délègue
   l'authentification citoyenne à e-Signet (OIDC).

---

## 8. Procédure d'application (résumé)

1. Créer le dossier `keycloak/` et le fichier `realm-guichet.json`.
2. Ajouter le service `keycloak` au `docker-compose.yml`.
3. `docker compose up -d keycloak` puis vérifier `http://localhost:8080`.
4. Ajouter les variables Keycloak au `.env`.
5. Dans l'auth-service : `npm install jwks-rsa`, ajouter `loginViaKeycloak` et la
   variante Keycloak de `verifyToken`, protégées par `if (AUTH_PROVIDER === 'keycloak')`.
6. Tester la connexion agent → un **token Keycloak réel** est délivré.
7. Pour revenir en arrière : `AUTH_PROVIDER=legacy`.

---

## 9. Ce que cette intégration démontre (pour la soutenance)

- Mon authentification est **modulaire** : je peux remplacer le fournisseur
  (mock → Keycloak → MOSIP réel) **sans réécrire l'architecture**.
- J'utilise une brique **open source, standard de l'industrie** (Keycloak),
  la même que celle employée par l'écosystème MOSIP/OpenCRVS.
- Le passage du prototype à une authentification **réellement fonctionnelle**
  est **documenté et applicable**.

## Sources

- [Keycloak — documentation officielle](https://www.keycloak.org/documentation)
- [Keycloak — Server administration (realms, clients, rôles)](https://www.keycloak.org/docs/latest/server_admin/)
- [Keycloak — WebAuthn / FIDO2](https://www.keycloak.org/docs/latest/server_admin/#webauthn)
- [MOSIP e-Signet — authentification OIDC](https://docs.mosip.io/)
