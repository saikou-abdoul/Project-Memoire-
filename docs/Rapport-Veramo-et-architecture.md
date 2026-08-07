# Rapport — Intégration de Veramo et architecture globale de la plateforme

**Projet :** Guichet Unique de l'Identité Souveraine — République de Guinée.
**Objet :** ce rapport décrit **l'intégration effective de Veramo** (identité
souveraine cryptographique) que j'ai réalisée, puis présente **l'architecture
globale de la plateforme dans son état actuel**, avec des explications
détaillées de chaque composant.

---

# PARTIE I — Intégration de Veramo

## 1. Le problème que je devais résoudre

Ma plateforme revendiquait une **identité souveraine (SSI)** : chaque citoyen
recevait un **DID** et un **Verifiable Credential**. Mais l'implémentation était
**simulée** :

```js
// DID : un simple hachage de l'UIN — aucune clé cryptographique
const did = `did:mosip:GN${md5(uin).slice(0, 12).toUpperCase()}`;

// « Signature » : un hachage local — invérifiable par un tiers
const signature = `sha256:${md5(uin + nom + prenom)}`;
```

Conséquence : le credential **ne pouvait pas être vérifié**. Un tiers (un
ministère, une banque) devait faire confiance à ma base de données — ce qui
**contredit le principe même** de l'identité vérifiable.

## 2. La solution retenue : Veramo

**Veramo** est un framework **TypeScript/JavaScript** (successeur d'uPort,
Consensys Mesh) pour créer et gérer des **DID** et des **Verifiable
Credentials** conformes au standard **W3C**. Je l'ai choisi car :

- il est écrit en **TypeScript**, donc directement intégrable dans mon backend
  **Node.js**, sans changer de langage ni d'architecture ;
- il gère nativement les **paires de clés**, la **signature** et la
  **vérification** des credentials ;
- il est **modulaire** : je n'active que les composants dont j'ai besoin.

## 3. Ce que j'ai mis en place

### 3.1 Un service SSI dédié

J'ai créé `services/auth-service/src/services/ssi.service.js`, qui construit un
**agent Veramo** avec quatre briques :

| Brique | Rôle |
|--------|------|
| `KeyManager` + `KeyManagementSystem` | génération et conservation des clés (KMS) |
| `DIDManager` + `KeyDIDProvider` | création de DID `did:key` (courbe **Ed25519**) |
| `DIDResolverPlugin` | résolution d'un DID vers sa clé publique |
| `CredentialPlugin` + `CredentialProviderJWT` | émission et vérification des credentials au format **JWT** |

**Difficulté technique rencontrée et résolue.** Veramo v7 est distribué en
**ESM** (modules ECMAScript) alors que mon backend est en **CommonJS**. J'ai
résolu cela par un **import dynamique** (`await import(...)`), avec mise en
cache de l'agent — solution propre qui évite de convertir tout le projet.

### 3.2 Des DID stables sans stockage de clés

Un DID doit rester **identique** entre deux redémarrages du serveur. Plutôt que
de gérer un stockage de clés persistant (complexe), je **dérive la clé privée de
façon déterministe** :

```
clé privée = SHA-256( SSI_MASTER_SEED + ":" + "citoyen:" + UIN )
```

Le même UIN produit donc toujours le même DID. C'est un modèle **custodial**
(l'État conserve les clés), cohérent avec une identité **nationale** ; une
souveraineté totale placerait la clé privée sur l'appareil du citoyen.

### 3.3 Émission d'un credential réel

À la première connexion (fonction `_initWallet`), la plateforme :

1. crée le **DID du citoyen** (`did:key:z6Mk…`) ;
2. crée/retrouve le **DID de l'émetteur** (l'État / registre national) ;
3. émet un **Verifiable Credential W3C** signé en **EdDSA**, contenant nom,
   prénom, UIN et nationalité ;
4. stocke le **JWT signé** en base (colonne `vc_jwt`).

### 3.4 Un endpoint public de vérification

J'ai ajouté `POST /api/auth/vc/verifier` — **volontairement public**, car c'est
le principe du SSI : la vérification est **cryptographique**, elle n'exige
aucune confiance envers ma base.

Il accepte soit le **JWT** du credential, soit un **UIN** (confort de
démonstration), et retourne l'authenticité plus le contenu décodé.

### 3.5 Une intégration réversible et sûre

L'intégration est pilotée par une variable d'environnement :

| Valeur | Comportement |
|--------|--------------|
| `SSI_PROVIDER=veramo` | DID et credentials **cryptographiques réels** |
| `SSI_PROVIDER=legacy` | ancien mode **simulé** (repli complet) |

De plus, **si Veramo échoue** (erreur, dépendance absente), le code **retombe
automatiquement** sur l'ancien comportement : la plateforme ne peut pas tomber en
panne à cause de la couche SSI.

Enfin, les citoyens qui possédaient un ancien DID simulé sont **mis à niveau
automatiquement** à leur prochaine connexion.

## 4. Résultats obtenus (vérifiés)

| Élément | Avant | Après |
|---------|-------|-------|
| **DID** | `did:mosip:GN0D023774D424` (hash MD5) | `did:key:z6MkmKh7HxjqP67…` (clé Ed25519) |
| **Signature** | `sha256:6a897d5ab…` (HMAC local) | **JWT signé EdDSA** (W3C) |
| **Vérifiable par un tiers** | Non | **Oui** |
| **Détection de falsification** | Impossible | **Oui** |

**Tests réalisés :**

- Connexion d'un citoyen → un DID `did:key` et un credential signé sont créés.
- `POST /api/auth/vc/verifier` avec un credential authentique →
  `authentique: true` + contenu décodé (émetteur, sujet, attributs, dates).
- Le même appel avec un **JWT altéré** → `authentique: false`, erreur
  *« invalid_signature: no matching public key found »*.
- **Aucune régression** : wallet, consentements, historique, catalogue de
  services et connexion administrateur fonctionnent toujours.

## 5. Ce que cela apporte

- Je passe d'une SSI **modélisée** à une SSI **cryptographiquement réelle**.
- Je peux **démontrer en direct** qu'un document falsifié est détecté.
- La **conformité W3C** revendiquée dans le wallet devient effective.
- Cela prouve que mon architecture était bien **modulaire** : j'ai remplacé une
  brique interne sans réécrire le reste de la plateforme.

---

# PARTIE II — Architecture globale de la plateforme (état actuel)

## 6. Vue d'ensemble

La plateforme suit une **architecture microservices** : chaque service a une
responsabilité unique, communique par API REST, et est conteneurisé avec Docker.
Un **API Gateway** constitue le point d'entrée unique.

```
                    Citoyen / Agent / Administrateur
                                  │  HTTPS
                    ┌─────────────▼──────────────┐
                    │   FRONTEND — React + Vite   │
                    │  accueil public · espaces   │
                    │  par rôle · wallet · RAG    │
                    └─────────────┬──────────────┘
                                  │  REST (JWT)
                    ┌─────────────▼──────────────┐
                    │   API GATEWAY (port 3000)   │
                    │ routage · CORS · rate limit │
                    └───┬──────────┬──────────┬───┘
            ┌───────────┘          │          └────────────┐
   ┌────────▼────────┐  ┌──────────▼─────────┐  ┌──────────▼────────┐
   │  auth-service   │  │  demandes-service  │  │ notification-svc  │
   │   (port 3001)   │  │    (port 3002)     │  │    (port 3003)    │
   │ MOSIP · SSI/    │  │ demandes · PDF/QR  │  │  SMS / email      │
   │ Veramo · wallet │  │ RAG · notifications│  │  (simulés)        │
   └────────┬────────┘  └──────────┬─────────┘  └───────────────────┘
            └────────────┬─────────┘
                         │
       ┌─────────────────▼──────────────────┐    ┌──────────────────┐
       │        PostgreSQL (RNPP)            │    │  Redis           │
       │ 10 tables : citoyens, demandes,     │    │ sessions OTP     │
       │ credentials, consentements…         │    │ (TTL 5 min)      │
       └─────────────────▲──────────────────┘    └──────────────────┘
                         │  lecture sécurisée (stdio, JSON-RPC)
              ┌──────────┴───────────┐        ┌───────────────────┐
              │   Serveur MCP         │        │  LLM Groq         │
              │  (6 outils, lecture)  │        │  (assistant RAG)  │
              └──────────▲───────────┘        └─────────▲─────────┘
                         │                              │
                  Assistant IA (Claude)          demandes-service
```

## 7. Les composants en détail

### 7.1 Frontend — React 18 + Vite

Application monopage (SPA) avec **routage par rôle** et gardes de navigation.

- **Accueil public** (`/`) : présentation, catalogue, « comment ça marche ».
- **Espace citoyen** (`/citoyen`) : wallet d'identité (carte, credentials,
  profil, consentements, historique), catalogue, fiches de service, formulaires
  dynamiques, suivi et téléchargement des documents.
- **Espace agent/admin** (`/agent`, `/admin`) : tableau de bord (KPIs,
  graphiques), traitement des demandes, gestion des agents et des
  pré-inscriptions.
- **Transverse** : cloche de **notifications** adaptée au rôle, **assistant IA**
  flottant, design moderne (palette nationale, police Inter, icônes SVG).

### 7.2 API Gateway (port 3000)

Point d'entrée unique. Il assure :
- le **routage** vers les microservices (`/api/auth`, `/api/demandes`,
  `/api/notifications`) ;
- la **limitation de débit** : 200 requêtes / 15 min globalement, et
  **5 demandes d'OTP par heure et par UIN** (protection anti-abus) ;
- les **en-têtes de sécurité** (helmet) et la gestion **CORS**.

### 7.3 auth-service (port 3001)

Cœur de l'identité. Il gère :
- l'**authentification MOSIP** : OTP (transaction en Redis, TTL 5 min, usage
  unique) et **biométrie** (empreinte) ;
- l'**authentification agent/admin** : email + mot de passe **bcrypt** ;
- les **sessions JWT** (2 h citoyen / 8 h agent-admin) et le **contrôle des
  rôles** (middleware `verifyToken`) ;
- l'**identité souveraine** : **Veramo** (DID `did:key`, credentials W3C signés,
  vérification) ;
- le **wallet** : credentials, profil, **consentements granulaires**,
  **historique des accès**.

### 7.4 demandes-service (port 3002)

Cœur métier. Il gère :
- le **catalogue de services** (source de la découverte dynamique) ;
- le **cycle de vie des demandes** (soumission avec pièces jointes, validation,
  rejet motivé, suivi) ;
- la **génération de PDF officiels** avec **QR code de vérification signé**
  (HMAC) ;
- l'**assistant RAG** (recherche dans le référentiel + génération via Groq) ;
- les **notifications** adaptées au rôle ;
- le **middleware de consentement**, qui bloque toute demande sans autorisation.

### 7.5 notification-service (port 3003)

Envoi des notifications (SMS/email) — **simulé** dans le prototype.

### 7.6 PostgreSQL — le registre (RNPP)

Dix tables, dont les principales :

| Table | Contenu |
|-------|---------|
| `citoyens` | état civil, UIN/NIP, nationalité, **DID** |
| `verifiable_credentials` | credentials, **`vc_jwt`** (JWT signé), `emetteur_did` |
| `consentements` | autorisations par ministère et **par champ** |
| `historique_acces` | journal des accès aux données (traçabilité) |
| `types_services` | catalogue (descriptions, prérequis, étapes, FAQ) |
| `demandes` / `historique_demandes` | demandes et leur cycle de vie |
| `pre_inscriptions` | dossiers en attente d'attribution d'UIN |
| `utilisateurs` | comptes agents et administrateurs |
| `notifications` | messages émis |

### 7.7 Redis

Stockage **temporaire** des transactions OTP (clé `otp_tx:<uin>`, **TTL
5 minutes**, supprimée après usage) — garantit l'**usage unique** de l'OTP.

### 7.8 Serveur MCP

Serveur **Model Context Protocol** (JSON-RPC sur stdio) exposant **6 outils en
lecture seule** (`rechercher_citoyen`, `verifier_identite`,
`statistiques_registre`, `lister_services`, `consulter_service`,
`suivre_demande`). Il permet à un assistant IA d'interroger le registre **selon
le principe du moindre privilège**.

### 7.9 Assistant RAG

Pipeline **Retrieval-Augmented Generation** : indexation du catalogue en
passages, récupération lexicale adaptée au français avec mémoire
conversationnelle, puis **génération par LLM (Groq, Llama 3.3 70B)** strictement
ancrée dans le contexte récupéré, avec **repli** hors-ligne.

## 8. Flux de bout en bout : une demande administrative

1. Le citoyen s'**authentifie** (OTP ou empreinte) → JWT + initialisation du
   wallet SSI (**DID réel + credential signé**).
2. Il **choisit un service** dans le catalogue (chargé dynamiquement).
3. Il **remplit le formulaire**, pré-rempli avec ses données MOSIP, et joint ses
   pièces.
4. Un **dialogue de consentement** affiche les données qui seront partagées.
5. La demande passe par le **Gateway** → **demandes-service**, où un
   **middleware** vérifie le consentement.
6. L'agent **traite** la demande ; à la validation, un **PDF officiel avec QR
   code signé** est généré.
7. Le citoyen est **notifié**, suit l'état et **télécharge** son document.
8. Chaque accès est **journalisé** dans l'historique consultable par le citoyen.

## 9. Sécurité transverse

| Mesure | Mise en œuvre |
|--------|---------------|
| Authentification forte | MOSIP (OTP, biométrie) |
| Sessions | JWT signés, durées limitées, rôles vérifiés |
| Mots de passe | bcrypt |
| OTP | usage unique, TTL 5 min (Redis), 5 demandes/h max |
| Entrées | validation `express-validator` (UIN, OTP, email) |
| Base de données | requêtes **paramétrées** (anti-injection) |
| En-têtes | helmet, CORS maîtrisé |
| Documents | **QR code signé HMAC** (vérification publique) |
| Identité | **credentials signés Ed25519** (vérification publique) |
| Consentement | granulaire, révocable, journalisé |

## 10. Déploiement

- **Développement** : Docker Compose — 6 conteneurs (PostgreSQL, Redis,
  auth, demandes, notification, gateway) + frontend Vite.
- **Production (préparée)** : manifestes **Kubernetes** dans `k8s/`
  (Deployments, StatefulSets, Services, ConfigMap, Secret, Ingress) avec
  réplicas, sondes de vivacité et montée en charge.

## 11. Conclusion

L'intégration de Veramo a fait passer la couche d'identité d'un modèle
**simulé** à une implémentation **cryptographiquement réelle et vérifiable**,
sans réécrire l'architecture — ce qui valide la **modularité** de la conception.

La plateforme, dans son état actuel, réunit : une **identité souveraine**
(MOSIP + Veramo), un **registre central** (RNPP), des **interfaces
dématérialisées par rôle**, un **assistant IA** (RAG) ancré sur les référentiels
officiels, un **serveur MCP** donnant à l'IA un accès outillé et contrôlé, et
une **découverte automatique des services**.

Les perspectives d'industrialisation restent : l'intégration du **vrai MOSIP**
(partenaire et certificats), le déploiement **Kubernetes**, l'activation de
**TLS**, une **gestion des secrets** (Vault), le passage des clés SSI vers un
**wallet détenu par le citoyen**, et l'ajout de **tests automatisés**.
