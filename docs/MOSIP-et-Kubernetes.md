# Fonctionnement du mock MOSIP et orchestration — Guichet Unique

Document de référence pour le mémoire. Tout ce qui suit décrit **l'implémentation
réelle** du projet (chemins de fichiers et noms de fonctions exacts).

---

## 1. Pourquoi un « mock » MOSIP ?

MOSIP (Modular Open Source Identity Platform) est une plateforme d'identité
nationale réelle, lourde à déployer (plusieurs dizaines de microservices,
HSM cryptographique, base biométrique). Pour un prototype de mémoire, on ne
peut pas faire tourner l'infrastructure MOSIP complète.

La solution : un **mock** (simulateur) qui **respecte exactement les mêmes
contrats d'API** que le vrai MOSIP. Le code applicatif ne sait pas s'il parle
au vrai MOSIP ou au mock — il suffit de changer une variable d'environnement.

> Fichier : `services/auth-service/src/services/mosip.service.js`

```js
this.isMock = process.env.NODE_ENV === 'development'
            || process.env.MOSIP_ENV === 'mock';
```

- `NODE_ENV=development` → mode **mock** (aucun appel réseau externe)
- `NODE_ENV=production` + vraies clés MOSIP → appels HTTP réels vers MOSIP

C'est le principe de **substituabilité** : le mock et le vrai MOSIP sont
interchangeables car ils exposent la même interface (`requestOtp`,
`validateOtpAndGetKyc`, `verifyIdentity`).

---

## 2. Architecture d'authentification (vue d'ensemble)

```
┌──────────┐   1. UIN        ┌─────────────┐   ┌─────────┐   ┌──────────────┐
│ Frontend │ ──────────────► │ API Gateway │ ─►│  Auth   │ ─►│ MOSIP (mock) │
│  React   │ ◄────────────── │  (port 3000)│   │ Service │   │              │
└──────────┘   2. OTP masqué └─────────────┘   │ (3001)  │   └──────────────┘
     │                                          └────┬────┘
     │   3. UIN + OTP                                │
     │ ────────────────────────────────────────────►│  ┌─────────┐
     │                                               ├─►│  Redis  │ (transactionId, TTL 5 min)
     │   4. JWT + profil                             │  └─────────┘
     │ ◄─────────────────────────────────────────────┤  ┌──────────────┐
     │                                               └─►│  PostgreSQL  │ (citoyens, VC, consentements)
                                                        └──────────────┘
```

L'authentification MOSIP se fait **en deux étapes** (comme le vrai MOSIP) :
demande d'OTP, puis validation de l'OTP avec récupération de l'identité (eKYC).

---

## 3. Le flux pas à pas

### ÉTAPE 1 — Demande d'OTP

**Côté frontend** : le citoyen saisit son UIN (Numéro d'Identité Unique) et
clique sur « Recevoir mon code OTP ». Appel : `POST /api/auth/otp/request`.

**Côté auth-service** (`auth.controller.js → requestOtp`) :

```js
const result = await mosipService.requestOtp(uin);
// Stocke l'identifiant de transaction dans Redis, valable 5 minutes
await redis.setEx(`otp_tx:${uin}`, 300, result.transactionId);
return res.json({ maskedMobile: result.maskedMobile, ... });
```

**Côté mock MOSIP** (`mosip.service.js → _mockRequestOtp`) :

```js
_mockRequestOtp(uin) {
  console.log(`[MOCK MOSIP] OTP demandé pour UIN: ${uin} → code: 123456`);
  return {
    transactionId: crypto.randomUUID(),   // jeton de session unique
    maskedMobile:  '+224 XX XX XX 89',     // numéro partiellement masqué
    maskedEmail:   'te**@example.com',
  };
}
```

Points clés à expliquer au jury :
1. Le mock **génère un `transactionId`** (UUID) exactement comme le vrai MOSIP.
   Ce jeton lie la demande d'OTP à sa future validation.
2. Ce `transactionId` est **stocké dans Redis** avec une **expiration de
   300 secondes** (clé `otp_tx:<uin>`). Cela simule la durée de vie limitée
   d'un OTP réel et empêche la réutilisation.
3. Le numéro de téléphone est renvoyé **masqué** (`+224 XX XX XX 89`) — principe
   de minimisation des données : on ne réaffiche jamais le numéro complet.
4. En mode mock, le code OTP est toujours **`123456`** (affiché dans les logs).
   En production, le vrai MOSIP enverrait un vrai SMS/email.

### ÉTAPE 2 — Validation de l'OTP + récupération de l'identité (eKYC)

**Côté frontend** : le citoyen saisit `123456`. Appel :
`POST /api/auth/otp/validate` avec `{ uin, otp }`.

**Côté auth-service** (`auth.controller.js → validateOtp`) :

```js
// 1. Récupérer le transactionId stocké à l'étape 1
const transactionId = await redis.get(`otp_tx:${uin}`);
if (!transactionId) {
  return res.status(400).json({ message: 'Session OTP expirée, recommencez' });
}

// 2. Valider l'OTP auprès de MOSIP et obtenir l'identité (eKYC)
const identity = await mosipService.validateOtpAndGetKyc(uin, otp, transactionId);

// 3. Générer le DID (identifiant décentralisé) déterministe
const did = `did:mosip:GN${crypto.createHash('md5').update(uin).digest('hex').slice(0,12).toUpperCase()}`;

// 4. Créer/mettre à jour le citoyen en base (idempotent via ON CONFLICT)
//    COALESCE préserve les données existantes (ne les écrase pas)
const { rows } = await db.query(`INSERT INTO citoyens (...) ... ON CONFLICT (uin) DO UPDATE ...`);

// 5. Effacer le transactionId (l'OTP ne peut servir qu'une fois)
await redis.del(`otp_tx:${uin}`);

// 6. Initialiser le wallet SSI (VC d'identité + consentements par défaut)
await _initWallet(citoyen.id, citoyen);

// 7. Journaliser l'accès dans l'historique (traçabilité SSI)
await db.query(`INSERT INTO historique_acces (...) VALUES (..., 'MOSIP', ...)`);

// 8. Émettre un JWT valable 2 heures
const token = jwt.sign({ id, uin, role: 'CITOYEN' }, JWT_SECRET, { expiresIn: '2h' });
return res.json({ success: true, token, citoyen });
```

**Côté mock MOSIP** (`mosip.service.js → _mockValidateOtp`) :

```js
async _mockValidateOtp(uin, otp) {
  if (otp !== '123456') throw new Error('OTP incorrect (mock: utilisez 123456)');

  // Le mock va chercher les VRAIES données du citoyen en base
  // (pré-inscrit par un agent, ou déjà enregistré)
  const { rows } = await db.query(
    `SELECT nom, prenom, telephone, email FROM citoyens WHERE uin = $1
     UNION ALL
     SELECT nom, prenom, telephone, email FROM pre_inscriptions WHERE uin_assigne = $1
     LIMIT 1`, [uin]
  );

  if (rows.length && rows[0].nom) {
    return { name: rows[0].nom, firstName: rows[0].prenom,
             phone: rows[0].telephone, email: rows[0].email,
             dob: '1990-01-01', gender: 'M' };
  }
  // Citoyen inconnu → identité générique
  return { name: 'CITOYEN', firstName: `UIN${uin.slice(-4)}`, ... };
}
```

Point important pour le mémoire : le mock **simule la base biométrique
nationale de MOSIP** en lisant les tables `citoyens` et `pre_inscriptions`.
Quand le vrai MOSIP renverrait l'identité depuis son registre biométrique,
le mock la renvoie depuis PostgreSQL. Le contrat de sortie est identique :
`{ name, firstName, phone, email, dob, gender }`.

---

## 4. Correspondance mock ↔ vrai MOSIP

Le fichier `mosip.service.js` contient **les deux implémentations** côte à côte.
Voici la correspondance exacte (utile pour démontrer au jury que le passage en
production ne demande qu'un changement de configuration) :

| Opération | Méthode | API réelle MOSIP appelée en production |
|-----------|---------|----------------------------------------|
| Demande OTP | `requestOtp()` | `POST {baseUrl}/idauthentication/v1/otp/{partnerId}/{apiKey}` |
| Validation + eKYC | `validateOtpAndGetKyc()` | `POST {baseUrl}/idauthentication/v1/kyc/{partnerId}/{apiKey}/{uin}` |
| Vérification simple | `verifyIdentity()` | `POST {baseUrl}/idauthentication/v1/auth/{partnerId}/{apiKey}/{uin}` |
| Validation biométrique + eKYC | `validateBiometricAndGetKyc()` | `POST {baseUrl}/idauthentication/v1/kyc/{partnerId}/{apiKey}/{uin}` |

En production, le payload réel suit le format MOSIP officiel :

```js
{
  id: 'mosip.identity.otp', version: '1.0',
  requestTime: new Date().toISOString(),
  transactionID: transactionId,
  request: { userId: uin, otpChannel: ['SMS', 'EMAIL'] }
}
```

Variables d'environnement utilisées (mode réel) :
`MOSIP_BASE_URL`, `MOSIP_PARTNER_ID`, `MOSIP_API_KEY`.

---

## 4 bis. L'authentification biométrique (empreinte digitale)

En plus de l'OTP, le système propose une **seconde modalité d'authentification :
l'empreinte digitale**. C'est l'une des trois biométries supportées nativement
par MOSIP (empreinte, iris, reconnaissance faciale).

### Le principe : OTP vs Biométrie

MOSIP modélise l'authentification de façon **modulaire**. Le paramètre
`requestedAuth` indique quelle(s) modalité(s) utiliser :

```js
// Authentification par OTP
requestedAuth: { otp: true,  demo: false, bio: false }

// Authentification par empreinte (biométrie)
requestedAuth: { otp: false, demo: false, bio: true }
```

Le code applicatif est le même ; seul ce paramètre change. C'est pourquoi
ajouter la biométrie n'a demandé **aucune refonte** : une nouvelle méthode
`validateBiometricAndGetKyc()` qui pose `bio: true`.

### Deux moments d'usage de la biométrie

```
   1. ENRÔLEMENT (une fois, au centre MOSIP)
   ┌──────────────────────────────────────────────┐
   │ Capture empreintes + iris + photo            │
   │           ↓                                    │
   │ Stockage dans le registre biométrique national│
   │ (chez MOSIP — JAMAIS dans le Guichet Unique)  │
   │           ↓                                    │
   │ Attribution de l'UIN au citoyen               │
   └──────────────────────────────────────────────┘

   2. AUTHENTIFICATION (à chaque connexion)
   ┌──────────────────────────────────────────────┐
   │ Citoyen pose son doigt sur le capteur         │
   │           ↓                                    │
   │ L'empreinte est comparée au registre MOSIP    │
   │           ↓                                    │
   │ Correspondance ✅ → identité confirmée        │
   │ Aucune correspondance ❌ → accès refusé       │
   └──────────────────────────────────────────────┘
```

### Le flux pas à pas (implémentation réelle)

```
┌──────────┐  1. UIN + empreinte   ┌─────────────┐   ┌──────────────┐
│ Frontend │ ────────────────────► │    Auth     │ ─►│ MOSIP (mock) │
│  React   │                       │   Service   │   │  registre    │
│ scanner  │                       │             │   │  biométrique │
│ animé    │ ◄──── 2. JWT + profil │             │ ◄─┤  national    │
└──────────┘                       └─────────────┘   └──────────────┘
```

1. **Frontend** : le citoyen saisit son UIN, choisit l'onglet « 👆 Empreinte »,
   pose son doigt sur le capteur (simulé par une animation de scan).
   Appel : `POST /api/auth/biometric/validate` avec `{ uin, biometricData }`.
2. **auth-service** (`validateBiometric`) → `mosipService.validateBiometricAndGetKyc(uin, ...)`.
3. **MOSIP (mock)** (`_mockValidateBiometric`) compare l'empreinte au registre.
   Différence essentielle avec l'OTP : **une empreinte ne peut PAS correspondre
   si le citoyen n'est pas enrôlé** → en mock, on exige une identité connue en
   base, sinon l'authentification échoue (réaliste).
4. Si correspondance : même suite que l'OTP (DID, wallet SSI, JWT 2 h) via le
   helper partagé `_creerSessionCitoyen()`.
5. L'accès est journalisé dans `historique_acces` :
   *« Authentification biométrique (empreinte) MOSIP »*.

### Différence clé OTP / Biométrie (à souligner au jury)

| Aspect | OTP | Empreinte |
|--------|-----|-----------|
| Facteur | « ce que je **possède** » (téléphone) | « ce que je **suis** » (corps) |
| Citoyen inconnu | identité générique créée possible | **échec** (pas d'empreinte enrôlée) |
| Donnée transmise | code à 6 chiffres | gabarit biométrique (jamais stocké chez nous) |
| Paramètre MOSIP | `requestedAuth.otp = true` | `requestedAuth.bio = true` |

### État du prototype (transparence)

La capture d'empreinte est **simulée** côté frontend (animation de scan) : un
prototype de mémoire ne peut pas piloter un vrai lecteur d'empreintes. En
production, il suffirait de connecter un **SDK de capteur certifié MOSIP** qui
fournit le `biometricData` réel — le reste du flux est déjà en place. Les
empreintes restent **exclusivement chez MOSIP**, conformément au principe de
souveraineté des données.

---

## 5. Ce que le mock démontre (concepts SSI/MOSIP)

1. **eKYC (electronic Know Your Customer)** : récupération vérifiée de
   l'identité après authentification forte (OTP).
2. **DID (Decentralized Identifier)** : `did:mosip:GN…` généré de façon
   déterministe à partir de l'UIN — conforme à la spécification W3C DID Core.
3. **Verifiable Credential** : un VC `IDENTITE_NATIONALE` est émis et signé
   (`_initWallet`), stocké dans la table `verifiable_credentials`.
4. **Minimisation des données** : OTP masqué, consentements granulaires.
5. **Traçabilité** : chaque authentification est journalisée dans
   `historique_acces` (le citoyen voit qui a accédé à ses données).
6. **Sécurité de session** : OTP à usage unique, TTL de 5 min via Redis,
   JWT de 2 h.

---

## 5 bis. Conformité à la procédure de test officielle MOSIP

> Référence : documentation MOSIP « Steps to test MOSIP authentication »
> (module **IDA — ID Authentication**).

La procédure officielle de test d'authentification MOSIP valide point par point
que cette intégration respecte les **contrats réels** de la plateforme.

### Prérequis officiels (et comment le mock les contourne)

Pour appeler le **vrai** service IDA, MOSIP impose un enregistrement préalable :

| Prérequis MOSIP | Rôle | Dans le projet |
|-----------------|------|----------------|
| **Partner ID** | identifiant de l'organisation appelante | `MOSIP_PARTNER_ID` |
| **API Key / License Key** | autorise les requêtes d'authentification | `MOSIP_API_KEY` |
| **Policy** | définit les types d'auth autorisés (otp/bio/demo) | porté par la `requestedAuth` |
| **Certificats** | chiffrement de bout en bout (échange de clés) | simulés par le mock |

C'est précisément la raison d'être du mock : l'enregistrement d'un partenaire et
l'échange de certificats sont des opérations lourdes, inutiles pour un prototype.

### Les trois modalités d'authentification

La procédure de test couvre trois types d'authentification. Le projet en
implémente deux (les plus courantes) et garde le crochet de la troisième :

| Modalité MOSIP | Paramètre | État dans le projet |
|----------------|-----------|---------------------|
| **OTP** | `requestedAuth.otp = true` | ✅ `validateOtpAndGetKyc()` |
| **Biométrique** | `requestedAuth.bio = true` | ✅ `validateBiometricAndGetKyc()` |
| **Démographique** | `requestedAuth.demo = true` | ⚠️ crochet présent (`demo: false`), désactivé |

### Endpoints et structure de requête (identiques au réel)

| Opération | Endpoint MOSIP officiel |
|-----------|-------------------------|
| OTP | `POST /idauthentication/v1/otp/{partnerId}/{apiKey}` |
| Auth / eKYC | `POST /idauthentication/v1/kyc/{partnerId}/{apiKey}/{uin}` |
| Vérification | `POST /idauthentication/v1/auth/{partnerId}/{apiKey}/{uin}` |

Structure de requête (reproduite fidèlement par `mosip.service.js`) :

```js
{
  id:            'mosip.identity.kyc',
  version:       '1.0',
  transactionID:  transactionId,
  requestTime:    new Date().toISOString(),
  consentObtained: true,
  request:        { otp } | { biometrics },
  requestedAuth:  { otp: true, demo: false, bio: false }
}
```

### Les opérations cryptographiques exigées en production

La procédure officielle ajoute trois étapes de sécurité que le mock simplifie
(faute de vrais certificats), mais que la branche **non-mock** du code est prête
à recevoir :

1. **Chiffrement hybride** du bloc identité
   - une clé de session **AES** chiffre les données (rapide, symétrique)
   - cette clé de session est elle-même chiffrée avec la **clé publique MOSIP**
     (RSA) — seul MOSIP peut la déchiffrer
   - principe : confidentialité de bout en bout, même endpoint public
2. **HMAC** : une empreinte d'intégrité des données, pour détecter toute
   altération en transit
3. **Signature JWS** : la requête entière est signée avec la **clé privée du
   partenaire** — MOSIP vérifie ainsi l'authenticité de l'appelant

```
   Bloc identité (UIN, biométrie…)
          │
   1. chiffré par clé AES de session ──► données chiffrées
          │                                    │
   clé AES chiffrée par clé publique MOSIP ────┤
          │                                    │
   2. HMAC(données) ───────────────────────────┤
          │                                    │
   3. JWS signée par clé privée partenaire ────┴──► requête envoyée à IDA
```

### Conclusion (phrase pour la soutenance)

> « La procédure de test officielle MOSIP confirme la conformité de
> l'intégration : mêmes endpoints `/idauthentication/v1/...`, même structure de
> requête, mêmes modalités. Le mock simule la réponse du registre et les couches
> cryptographiques ; le passage en production ne requiert que l'enregistrement
> du partenaire et l'échange de certificats, sans toucher à la logique
> applicative. »

---

## 6. Orchestration : état réel et Kubernetes

### 6.1 État actuel — Docker Compose

Le projet est aujourd'hui orchestré avec **Docker Compose** (`docker-compose.yml`).
Sept conteneurs :

| Service | Rôle | Port |
|---------|------|------|
| `postgres` | Base de données (citoyens, demandes, VC, consentements) | 5432 |
| `redis` | Cache / sessions OTP | 6379 |
| `auth-service` | Authentification MOSIP, wallet SSI | 3001 |
| `demandes-service` | Demandes administratives, génération PDF | 3002 |
| `notification-service` | Notifications (SMS/email simulés) | 3003 |
| `api-gateway` | Point d'entrée unique, routage | 3000 |
| (frontend React) | Interface utilisateur (Vite) | 5173 |

Mécanismes clés de `docker-compose.yml` :
- **`depends_on` + `healthcheck`** : l'auth-service ne démarre que lorsque
  PostgreSQL et Redis sont `healthy`.
- **Réseau interne** : les services se parlent par leur nom
  (`http://auth-service:3001`), pas par IP.
- **Volume persistant** : `postgres_data` conserve les données entre redémarrages.

### 6.2 Le dossier `k8s/` — intention de déploiement

Le projet contient un dossier `k8s/` avec trois sous-dossiers
(`configmaps/`, `deployments/`, `services/`) actuellement **vides** : ils
matérialisent l'**intention de migration vers Kubernetes** pour un déploiement
de production à l'échelle nationale, mais les manifestes ne sont pas encore
écrits.

### 6.3 Pourquoi Kubernetes pour un Guichet Unique national ?

Docker Compose suffit pour le développement (une seule machine). Mais un service
public national exige :

| Besoin | Apport de Kubernetes |
|--------|----------------------|
| **Haute disponibilité** | Plusieurs réplicas par service ; redémarrage auto si un pod tombe |
| **Montée en charge** | *Horizontal Pod Autoscaler* : ajoute des réplicas selon la charge CPU |
| **Tolérance aux pannes** | Répartition des pods sur plusieurs nœuds (serveurs physiques) |
| **Déploiement sans coupure** | *Rolling updates* : mise à jour progressive sans interruption |
| **Gestion des secrets** | `Secret` chiffrés (mots de passe DB, clés MOSIP, JWT_SECRET) |
| **Configuration centralisée** | `ConfigMap` pour les variables non sensibles |

### 6.4 Correspondance Docker Compose → Kubernetes

| Concept Docker Compose | Équivalent Kubernetes |
|------------------------|-----------------------|
| `service:` | `Deployment` (gère les pods) + `Service` (réseau stable) |
| `image:` / `build:` | `image:` dans le `Deployment` (depuis un registry) |
| `environment:` | `ConfigMap` (non sensible) + `Secret` (sensible) |
| `ports:` | `Service` (ClusterIP en interne, `Ingress` vers l'extérieur) |
| `depends_on` | *readiness/liveness probes* + dépendances applicatives |
| `volumes:` | `PersistentVolume` + `PersistentVolumeClaim` |
| `restart: unless-stopped` | comportement par défaut d'un `Deployment` |
| réseau interne (nom de service) | DNS interne du cluster (`auth-service.default.svc`) |

### 6.5 Exemple de manifeste (auth-service)

À titre illustratif, voici à quoi ressemblerait le `Deployment` + `Service`
Kubernetes de l'auth-service (équivalent du bloc `auth-service` du Compose) :

```yaml
# k8s/deployments/auth-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: auth-service
spec:
  replicas: 2                      # 2 copies pour la haute disponibilité
  selector:
    matchLabels: { app: auth-service }
  template:
    metadata:
      labels: { app: auth-service }
    spec:
      containers:
        - name: auth-service
          image: guichet/auth-service:1.0
          ports:
            - containerPort: 3001
          envFrom:
            - configMapRef: { name: guichet-config }   # variables non sensibles
            - secretRef:    { name: guichet-secrets }   # JWT_SECRET, mots de passe
          readinessProbe:           # le pod ne reçoit du trafic que s'il répond
            httpGet: { path: /api/auth/health, port: 3001 }
            initialDelaySeconds: 5
            periodSeconds: 10
          livenessProbe:            # redémarre le pod s'il se bloque
            httpGet: { path: /api/auth/health, port: 3001 }
            initialDelaySeconds: 15
            periodSeconds: 20
---
# k8s/services/auth-service.yaml
apiVersion: v1
kind: Service
metadata:
  name: auth-service
spec:
  selector: { app: auth-service }
  ports:
    - port: 3001
      targetPort: 3001
  type: ClusterIP                   # accessible uniquement dans le cluster
```

Le même schéma se répète pour `demandes-service`, `notification-service`,
`api-gateway` (exposé via un `Ingress`), avec PostgreSQL et Redis en
`StatefulSet` (services à état persistant).

> 📁 **Les manifestes complets et déployables existent désormais dans `k8s/`**
> (Namespace, ConfigMap, Secret, 4 Deployments, 2 StatefulSets, 6 Services,
> Ingress). Voir `k8s/README.md` pour la procédure de déploiement sur minikube.

---

## 6 bis. Helm et le scénario « mock → vrai MOSIP »

### Qu'est-ce que Helm ?

**Helm** est le « gestionnaire de paquets » de Kubernetes (équivalent de `npm`
pour Node.js ou `apt` pour Linux). Il installe des applications complètes,
préconfigurées, appelées **charts**, en une seule commande. Un **Helm repo**
est un catalogue de charts.

Trois dépôts Helm sont configurés dans l'environnement de développement :

| Helm repo | URL | Rôle |
|-----------|-----|------|
| **bitnami** | `charts.bitnami.com/bitnami` | PostgreSQL, Redis prêts pour la production |
| **mosip** | `mosip.github.io/mosip-helm` | La **vraie plateforme MOSIP** packagée |
| **kafka-ui** | `provectus.github.io/kafka-ui-charts` | Interface du bus d'événements Kafka (utilisé par MOSIP) |

### Le scénario clé pour le mémoire

Le dépôt `mosip` est la pièce maîtresse : il prouve que le mock peut être
remplacé par le **vrai MOSIP** sans toucher au code applicatif.

```
   Développement (actuel)              Production (cible)
   ──────────────────────              ──────────────────
   NODE_ENV = development              NODE_ENV = production
   → mock MOSIP (lit PostgreSQL)       → helm install mosip mosip/...
   docker compose up                   → MOSIP_BASE_URL pointe le vrai MOSIP
                                        kubectl apply -f k8s/

   Le code de auth-service est STRICTEMENT identique dans les deux cas.
   Seule la configuration (ConfigMap) change.
```

Commandes illustratives :

```bash
# Bases de données managées via Bitnami
helm install postgres bitnami/postgresql -n guichet-unique
helm install redis    bitnami/redis      -n guichet-unique

# La vraie plateforme d'identité MOSIP
helm install mosip mosip/mosip-... -n mosip
```

Cette architecture démontre une **conception industrialisable** : le prototype
fonctionne avec un mock léger, mais l'infrastructure de production (Kubernetes
+ Helm + vrai MOSIP) est déjà pensée et préparée.

---

## 7. Schéma de déploiement Kubernetes cible

```
                          Internet
                             │
                       ┌─────▼─────┐
                       │  Ingress  │  (HTTPS, nom de domaine)
                       └─────┬─────┘
                             │
                    ┌────────▼────────┐
                    │  api-gateway    │  (Service + Deployment, 2 réplicas)
                    └────────┬────────┘
          ┌──────────────────┼──────────────────┐
   ┌──────▼──────┐   ┌───────▼───────┐   ┌───────▼────────┐
   │ auth-service│   │demandes-service│  │notification-svc│
   │ (2 réplicas)│   │  (2 réplicas)  │  │  (1 réplica)   │
   └──────┬──────┘   └───────┬───────┘   └────────────────┘
          └──────────┬───────┘
            ┌─────────▼─────────┐        ┌──────────────┐
            │ PostgreSQL (STS)  │        │  Redis (STS) │
            │ + PersistentVolume│        │              │
            └───────────────────┘        └──────────────┘

   ConfigMap : URLs, ports, NODE_ENV
   Secret    : JWT_SECRET, mots de passe DB, clés MOSIP
   STS       : StatefulSet (état persistant)
```

---

## 8. Résumé pour la soutenance (phrases clés)

- « Le mock MOSIP respecte les mêmes contrats d'API que la plateforme réelle ;
  le passage en production ne nécessite qu'un changement de variables
  d'environnement, sans modifier le code applicatif. »
- « L'authentification suit le protocole MOSIP en deux temps : demande d'OTP
  avec génération d'un identifiant de transaction stocké dans Redis (TTL 5 min),
  puis validation de l'OTP et récupération de l'identité par eKYC. »
- « À la première connexion, le système génère un DID conforme W3C, émet un
  Verifiable Credential d'identité signé, et initialise les consentements —
  matérialisant les principes de l'identité souveraine (SSI). »
- « L'orchestration actuelle repose sur Docker Compose pour le développement ;
  le passage à Kubernetes apporterait haute disponibilité, montée en charge
  automatique et déploiement sans coupure, indispensables pour un service
  public national. »
