# Rapport détaillé — Authentification de la plateforme

**Projet :** Guichet Unique de l'Identité Souveraine — République de Guinée.
**Objet :** ce rapport décrit **comment j'ai conçu et mis en place
l'authentification** de la plateforme : les modes d'accès, les flux techniques,
la gestion de session, et les mesures de sécurité.

---

## 1. Objectifs que je me suis fixés

L'authentification est le point d'entrée sensible de la plateforme. J'ai visé
quatre objectifs :

- **Authentification forte** des citoyens, adossée à l'identité nationale
  (MOSIP), pour garantir que l'utilisateur est bien la personne qu'il prétend
  être.
- **Séparation stricte des rôles** : un citoyen, un agent et un administrateur
  n'ont pas les mêmes droits ni les mêmes espaces.
- **Sécurité de session** : jetons signés, à durée limitée, vérifiés à chaque
  requête.
- **Souveraineté et traçabilité** : à la connexion, le citoyen récupère son
  identité numérique (DID, credentials) et chaque accès est journalisé.

---

## 2. Vue d'ensemble : trois acteurs, trois modes

J'ai distingué **trois types d'utilisateurs** et **trois modes
d'authentification** :

| Acteur | Mode d'authentification | Durée de session |
|--------|-------------------------|------------------|
| **Citoyen** | OTP (code à usage unique) via MOSIP | 2 heures |
| **Citoyen** | Empreinte biométrique via MOSIP | 2 heures |
| **Agent / Admin** | Email + mot de passe | 8 heures |

Tout passe par le microservice **auth-service** (port 3001), lui-même exposé
derrière l'**API Gateway** (port 3000) qui applique le *rate limiting* et le
routage.

---

## 3. Authentification citoyen par OTP (MOSIP)

C'est le mode principal. Je l'ai conçu en **deux étapes**, exactement comme le
protocole MOSIP.

### Étape 1 — Demande du code OTP

- **Endpoint :** `POST /api/auth/otp/request`
- **Entrée :** `{ uin }` — le Numéro d'Identité Unique (validé par une
  expression régulière : 10 à 20 chiffres).
- **Ce que je fais côté serveur (`requestOtp`) :**
  1. J'appelle le service MOSIP (`mosipService.requestOtp`) qui génère un
     **identifiant de transaction** (`transactionId`).
  2. Je **stocke ce transactionId dans Redis** sous la clé `otp_tx:<uin>`, avec
     une **durée de vie de 5 minutes** (`setEx`, TTL 300 s).
  3. Je renvoie au citoyen le **numéro masqué** (`+224 XX XX XX 89`) — jamais le
     numéro complet (principe de minimisation).

En mode développement, le code OTP est `123456` (affiché dans les logs). En
production, le vrai MOSIP enverrait un SMS/email réel.

### Étape 2 — Validation du code et récupération de l'identité (eKYC)

- **Endpoint :** `POST /api/auth/otp/validate`
- **Entrée :** `{ uin, otp }` (l'OTP doit faire exactement 6 chiffres).
- **Ce que je fais côté serveur (`validateOtp`) :**
  1. Je **récupère le transactionId** depuis Redis. S'il a expiré → erreur
     « Session OTP expirée, recommencez ».
  2. J'appelle `mosipService.validateOtpAndGetKyc` : validation du code + **eKYC**
     (récupération de l'identité vérifiée : nom, prénom, téléphone, email,
     nationalité).
  3. Je **supprime le transactionId** de Redis (l'OTP est **à usage unique**).
  4. Je crée/mets à jour le citoyen en base (fonction commune
     `_creerSessionCitoyen`) et j'émets le **JWT** de session (2 h).

### Schéma de séquence (OTP)

```
Citoyen        Frontend         API Gateway        auth-service      Redis     MOSIP
   │  UIN         │                  │                   │             │         │
   │────────────►│  POST /otp/request│                   │             │         │
   │             │─────────────────►│  (rate limit OTP)  │             │         │
   │             │                  │──────────────────►│  requestOtp │         │
   │             │                  │                   │────────────────────►│ (txId)
   │             │                  │                   │  setEx otp_tx (5min) │
   │             │                  │                   │───────────►│         │
   │  OTP masqué │◄─────────────────┼───────────────────│             │         │
   │             │                  │                   │             │         │
   │  saisie OTP │  POST /otp/validate                  │             │         │
   │────────────►│─────────────────►│──────────────────►│  get txId   │         │
   │             │                  │                   │◄───────────│         │
   │             │                  │                   │  validate + eKYC ───►│
   │             │                  │                   │  del txId (usage 1x) │
   │  JWT+profil │◄─────────────────┼───────────────────│             │         │
```

---

## 4. Authentification citoyen par empreinte (biométrie MOSIP)

J'ai ajouté une **seconde modalité** : l'empreinte digitale, qui correspond au
paramètre `bio` du protocole MOSIP.

- **Endpoint :** `POST /api/auth/biometric/validate`
- **Entrée :** `{ uin, biometricData }`.
- **Ce que je fais (`validateBiometric`) :** j'appelle
  `mosipService.validateBiometricAndGetKyc`, qui active la modalité
  `requestedAuth.bio = true`. Le registre MOSIP **compare l'empreinte** :
  - correspondance → identité confirmée, création de session (même suite que
    l'OTP : JWT + wallet) ;
  - **différence essentielle avec l'OTP** : une empreinte **ne peut pas**
    correspondre si le citoyen n'est **pas enrôlé** — le mock refuse alors
    l'authentification (comportement réaliste).

Côté interface, la capture est **simulée** (animation de scan). En production,
il suffirait de connecter un **SDK de capteur certifié MOSIP** fournissant le
`biometricData` réel ; le reste du flux est déjà en place.

---

## 5. Authentification agent / administrateur

Les agents et administrateurs n'utilisent pas MOSIP mais un couple
**email + mot de passe** (comptes créés par un administrateur).

- **Endpoint :** `POST /api/auth/login`
- **Ce que je fais (`loginAgent`) :**
  1. Je recherche l'utilisateur actif par email dans la table `utilisateurs`.
  2. Je compare le mot de passe fourni avec le **hachage bcrypt** stocké
     (`bcrypt.compare`) — le mot de passe en clair n'est **jamais** enregistré.
  3. Si valide, j'émets un **JWT** de **8 heures** contenant le rôle et le
     ministère de l'agent.

À la création d'un compte agent, je génère un **mot de passe temporaire** à
communiquer, et l'administrateur peut le **réinitialiser** à tout moment.

---

## 6. Le jeton de session (JWT)

Après authentification, je délivre un **JSON Web Token** signé avec une clé
secrète serveur (`JWT_SECRET`).

- **Contenu (citoyen) :** `{ id, uin, role: 'CITOYEN' }`.
- **Contenu (agent/admin) :** `{ id, email, role, ministere }`.
- **Durée :** 2 h (citoyen) / 8 h (agent-admin), après quoi il faut se
  reconnecter.
- **Transport :** le frontend envoie le jeton à chaque requête dans l'en-tête
  `Authorization: Bearer <token>`.

---

## 7. La protection des routes (middleware `verifyToken`)

Chaque route protégée passe par un middleware que j'ai écrit (`verifyToken`) :

1. Il extrait le jeton de l'en-tête `Authorization: Bearer …` ;
   s'il est absent → **401 Token manquant**.
2. Il **vérifie la signature et l'expiration** (`jwt.verify`) ; si invalide ou
   expiré → **401 Token invalide ou expiré**.
3. Il **contrôle le rôle** : si la route exige un rôle que l'utilisateur n'a pas
   → **403 Accès refusé**.
4. Sinon, il attache l'identité décodée à `req.user` et laisse passer.

C'est ainsi que je garantis, par exemple, que seul un **ADMIN** peut gérer les
agents, ou que seul le **citoyen** propriétaire accède à son wallet.

---

## 8. Les mesures de sécurité que j'ai mises en place

| Mesure | Détail |
|--------|--------|
| **OTP à usage unique + expiration** | transactionId en Redis, TTL 5 min, supprimé après usage |
| **Rate limiting OTP** | 5 demandes d'OTP par heure, par UIN (anti-abus/force brute) |
| **Rate limiting global** | 200 requêtes / 15 min (API Gateway) |
| **Validation des entrées** | UIN (regex 10-20 chiffres), OTP (6 chiffres), email valide (`express-validator`) |
| **Mots de passe** | hachés avec **bcrypt**, jamais stockés en clair |
| **Jetons signés** | JWT signé (HS256), vérifié à chaque requête, à durée limitée |
| **Contrôle des rôles** | middleware `verifyToken([roles])` → 403 si non autorisé |
| **Minimisation** | numéro de téléphone masqué à l'envoi de l'OTP |
| **En-têtes de sécurité** | `helmet` sur l'API Gateway |
| **CORS** | maîtrisé au niveau de la passerelle |
| **Injections SQL** | requêtes **paramétrées** ($1, $2…) partout |

---

## 9. Ce qui se passe juste après l'authentification (citoyen)

L'authentification ne se limite pas à ouvrir une session : à la **première
connexion**, j'initialise l'identité souveraine du citoyen (`_initWallet`) :

1. Génération d'un **DID** conforme W3C : `did:mosip:GN…` (déterministe à partir
   de l'UIN).
2. Émission d'un **Verifiable Credential** d'identité **signé** (HMAC-SHA256),
   stocké dans `verifiable_credentials`.
3. Initialisation des **consentements** par défaut (un par ministère).
4. **Journalisation** de la connexion dans `historique_acces`
   (« Authentification via OTP / biométrique MOSIP »), consultable par le
   citoyen.

Ainsi, dès qu'il se connecte, le citoyen dispose de son **wallet** (carte
d'identité, credentials, consentements, historique).

---

## 10. Mode simulé (mock) et passage au vrai MOSIP

Pour le prototype, MOSIP fonctionne en **mode mock** : le service simule les
réponses (OTP `123456`, identité lue depuis la base). J'ai toutefois **respecté
les mêmes contrats d'API** que le vrai MOSIP (mêmes endpoints, même structure de
requête `id/version/transactionID/requestedAuth`).

Le basculement en production ne demande donc **pas de modification du code
applicatif** : il suffit de renseigner `NODE_ENV=production`, `MOSIP_BASE_URL`,
`MOSIP_PARTNER_ID`, `MOSIP_API_KEY` et de gérer les certificats. En production,
MOSIP ajoute des couches cryptographiques (chiffrement hybride, HMAC, signature
JWS) que le mock simplifie.

---

## 11. Récapitulatif des points d'entrée d'authentification

| Endpoint | Méthode | Rôle | Description |
|----------|---------|------|-------------|
| `/api/auth/otp/request` | POST | public | Demande d'OTP (rate-limité) |
| `/api/auth/otp/validate` | POST | public | Validation OTP + eKYC → JWT |
| `/api/auth/biometric/validate` | POST | public | Authentification par empreinte → JWT |
| `/api/auth/login` | POST | public | Connexion agent/admin (email + mot de passe) |
| `/api/auth/profile` | GET | Citoyen | Profil (protégé par JWT) |
| `/api/auth/wallet` | GET | Citoyen | Wallet SSI (protégé) |
| `/api/auth/agents` | POST/GET | Admin | Gestion des agents (protégé) |

---

## 12. Limites actuelles et perspectives (production)

Je suis transparent sur l'état du prototype :

- **MOSIP est simulé** ; l'intégration réelle nécessite l'enregistrement d'un
  partenaire et l'échange de **certificats**.
- La **capture biométrique** est simulée (pas de vrai capteur).
- Les jetons sont stockés côté navigateur (localStorage) ; en production, des
  **cookies httpOnly** seraient plus sûrs contre le vol par XSS.
- **HTTPS/TLS** doit être activé en production (aujourd'hui HTTP en développement).

Ces points constituent la **phase d'industrialisation** de l'authentification.

---

## Conclusion

J'ai mis en place une authentification **multi-modale** (OTP, biométrie,
mot de passe), **adossée à MOSIP** pour les citoyens, avec une **gestion de
session par JWT**, un **contrôle des rôles** strict, et plusieurs **mesures de
sécurité** (rate limiting, OTP à usage unique, bcrypt, validation, requêtes
paramétrées). Dès la connexion, le citoyen récupère son **identité souveraine**
(DID, credentials) et chaque accès est **tracé**. Le tout est conçu pour
basculer vers le vrai MOSIP sans réécriture du code applicatif.
