# Rapport technique — Guichet Unique de l'Identité Souveraine

**Auteur :** (étudiant)
**Projet :** Plateforme numérique d'accès aux services administratifs de la
République de Guinée, fondée sur l'identité souveraine (SSI) et MOSIP.

Dans ce rapport, j'explique **la démarche que j'ai suivie** pour concevoir et
mettre en place la plateforme, **l'architecture de son fonctionnement**, puis le
détail des cinq axes demandés : (1) gestion des identités, (2) RAG en lecture,
(3) MCP pour les données, (4) interfaces d'accès aux services, (5) découverte
automatique des services.

---

## A. Ma démarche de conception

J'ai abordé le projet en partant du besoin réel : permettre à un citoyen
guinéen d'effectuer ses démarches administratives **à distance**, en gardant le
**contrôle de ses données**. J'ai donc procédé par étapes :

1. **Modélisation des données** : j'ai d'abord conçu la base PostgreSQL (le
   registre des citoyens, les services, les demandes, les consentements,
   l'historique). C'est le socle du « RNPP ».
2. **Découpage en microservices** : plutôt qu'une application monolithique, j'ai
   séparé les responsabilités en services indépendants (authentification,
   demandes, notifications) derrière une passerelle (API Gateway). Cela rend
   chaque partie maintenable et déployable séparément.
3. **Authentification souveraine** : j'ai intégré MOSIP (en mode simulé pour le
   prototype) pour l'authentification forte et l'eKYC, puis j'ai ajouté la
   couche SSI (DID, credentials vérifiables, consentement).
4. **Interfaces** : j'ai construit le frontend en React, avec des espaces
   distincts pour le citoyen, l'agent et l'administrateur.
5. **Intelligence** : j'ai ajouté un assistant RAG (recherche + LLM) et un
   serveur MCP pour connecter une IA aux données de façon contrôlée.
6. **Industrialisation** : j'ai préparé la conteneurisation (Docker Compose) et
   les manifestes Kubernetes pour le passage à l'échelle.

---

## B. Architecture de fonctionnement de la plateforme

### B.1 Vue d'ensemble

J'ai choisi une **architecture microservices** : chaque service a une
responsabilité unique, possède son code et communique par API REST. Un **API
Gateway** sert de point d'entrée unique et de routeur. Les données sont
centralisées dans PostgreSQL ; Redis gère les sessions temporaires (OTP).

```
                       Navigateur (Citoyen / Agent / Admin)
                                     │  HTTPS
                          ┌──────────▼───────────┐
                          │   Frontend React/Vite │  (SPA : accueil, espaces par rôle,
                          │                       │   assistant RAG, notifications)
                          └──────────┬───────────┘
                                     │  REST (fetch)
                          ┌──────────▼───────────┐
                          │     API GATEWAY       │  routage, CORS, rate limiting, helmet
                          │      (port 3000)      │
                          └───┬─────────┬─────────┘
              ┌───────────────┘         └───────────────┬─────────────────┐
       ┌──────▼──────┐          ┌────────▼────────┐  ┌──▼───────────────┐
       │ auth-service│          │ demandes-service│  │notification-svc  │
       │  (3001)     │          │   (3002)        │  │   (3003)         │
       │ MOSIP, SSI, │          │ demandes, PDF,  │  │ SMS/email (simulé)│
       │ wallet      │          │ RAG, notif.     │  └──────────────────┘
       └──────┬──────┘          └────────┬────────┘
              └───────────┬──────────────┘
                  ┌───────▼────────┐        ┌──────────────┐      ┌───────────┐
                  │  PostgreSQL    │        │    Redis     │      │ LLM Groq  │
                  │  (RNPP, etc.)  │        │ (sessions OTP)│     │ (RAG)     │
                  └───────▲────────┘        └──────────────┘      └───────────┘
                          │ (lecture sécurisée, stdio JSON-RPC)
                  ┌───────┴────────┐
                  │  Serveur MCP    │ ◄── Assistant IA (Claude…)
                  └────────────────┘
```

### B.2 Les composants et leur rôle

| Composant | Rôle | Technologie |
|-----------|------|-------------|
| **Frontend** | Interfaces utilisateur (accueil public, espaces par rôle, assistant) | React 18 + Vite |
| **API Gateway** | Point d'entrée unique, routage, sécurité (CORS, rate limiting) | Express + http-proxy |
| **auth-service** | Authentification MOSIP (OTP/biométrie), DID, credentials, consentements, wallet | Node.js/Express |
| **demandes-service** | Cycle de vie des demandes, génération PDF (QR code), RAG, notifications | Node.js/Express |
| **notification-service** | Envoi de notifications (SMS/email simulés) | Node.js/Express |
| **PostgreSQL** | Registre central : citoyens, services, demandes, consentements, historique | PostgreSQL 16 |
| **Redis** | Stockage temporaire des transactions OTP (TTL 5 min) | Redis 7 |
| **Serveur MCP** | Expose les données à une IA via outils contrôlés | MCP SDK (stdio) |
| **LLM (Groq)** | Génération de réponses pour l'assistant RAG | Llama 3.3 70B |

### B.3 Cycle de vie d'une demande (bout en bout)

Pour illustrer le fonctionnement, voici ce qui se passe **quand un citoyen
soumet une demande** :

1. Le citoyen s'authentifie (OTP/biométrie) → le frontend reçoit un **JWT**.
2. Il choisit un service ; le frontend charge la **fiche** depuis le catalogue.
3. Il remplit le **formulaire dynamique** (pré-rempli avec ses données MOSIP).
4. Avant l'envoi, j'affiche le **dialogue de consentement** : il voit quelles
   données seront partagées avec le ministère concerné.
5. À la confirmation, le frontend envoie la demande (multipart : champs +
   fichiers) au **Gateway**, qui la route vers le **demandes-service**.
6. Un **middleware de consentement** vérifie l'autorisation ; sinon il bloque
   (403).
7. La demande est enregistrée en base avec un **numéro de suivi**.
8. L'agent la traite : à la validation, je génère un **PDF officiel** avec
   **QR code de vérification signé** (HMAC).
9. Le citoyen est notifié, suit l'état dans « Mes demandes » et **télécharge**
   son document. Chaque accès est **journalisé**.

### B.4 Communication et sécurité

- Les services communiquent par leur **nom de service** (DNS interne Docker),
  jamais par IP en dur.
- Le **JWT** circule du frontend vers les services via le Gateway ; chaque
  service vérifie le token (`verifyToken`) et le rôle.
- Sécurité transverse : **bcrypt** (mots de passe agents), **rate limiting**
  (surtout sur l'OTP), **helmet**, **validation** des entrées, requêtes SQL
  **paramétrées** (anti-injection).

---

## C. Détail des cinq axes

### 1. Gestion des identités — comment je l'ai mise en place

J'ai d'abord créé le **registre central (RNPP)** dans PostgreSQL : la table
`citoyens` (UIN/NIP, nom, prénom, nationalité, DID) entourée de
`verifiable_credentials`, `consentements`, `historique_acces` et
`pre_inscriptions`.

Pour l'**authentification**, j'ai intégré MOSIP via un service dédié
(`mosip.service.js`) avec **deux modalités** :
- **OTP** : je génère un identifiant de transaction que je stocke dans Redis
  (durée de vie 5 min), puis je valide le code et récupère l'identité (eKYC).
- **Empreinte biométrique** : j'utilise la modalité `bio` du protocole MOSIP.

J'ai travaillé en **mode simulé (mock)** pour le prototype : le même code
basculera vers le vrai MOSIP en changeant une variable d'environnement, car
j'ai respecté les **mêmes contrats d'API**.

Pour l'**identité souveraine**, à la première connexion je génère
automatiquement (`_initWallet`) un **DID** conforme W3C, j'émets un
**Verifiable Credential** d'identité **signé**, et j'initialise les
**consentements**. La **nationalité** est un attribut **certifié par l'État
via l'eKYC** : le citoyen ne peut pas la modifier (distinction attribut vérifié
vs auto-déclaré).

J'ai mis l'accent sur le **consentement granulaire** : le citoyen autorise,
**champ par champ et par ministère**, l'accès à ses données. Un **middleware**
bloque toute demande sans consentement actif, et j'affiche un **dialogue**
montrant les données partagées vs non transmises (minimisation). Enfin, je
**journalise chaque accès** dans `historique_acces`, consultable par le citoyen.

### 2. RAG — comment j'ai mis en place l'accès en lecture aux documents

J'ai développé un assistant qui répond aux questions **à partir des référentiels
officiels uniquement**, en lecture seule (`rag.service.js`), selon le schéma
**Retrieval-Augmented Generation** :

1. **Indexation** : je découpe le catalogue (descriptions, prérequis, étapes,
   FAQ, coûts, délais) en passages, enrichis d'un code et de synonymes.
2. **Récupération** : j'ai écrit un moteur de score lexical adapté au français
   (je retire accents et mots vides, je pondère la fréquence et le « sujet ») ;
   j'ai ajouté une **mémoire conversationnelle** pour comprendre les réponses
   courtes (« oui », « la CNI »).
3. **Génération** : j'envoie les passages récupérés comme **contexte** à un LLM
   (**Groq, Llama 3.3 70B**), avec une consigne stricte de ne pas inventer. J'ai
   prévu un **repli** automatique sur une génération par gabarit si le LLM est
   indisponible (la démo marche hors-ligne).

J'ai rendu l'assistant **sourcé** (il cite le service et le ministère),
**conversationnel** et **adapté au rôle** (citoyen → information et parcours en
ligne ; agent → procédures et statistiques en direct).

### 3. MCP — comment j'ai mis en place l'accès aux données par une IA

J'ai créé un **serveur MCP** autonome (`mcp-server/`, transport stdio,
JSON-RPC) qui expose **6 outils** connectés au RNPP : `rechercher_citoyen`,
`verifier_identite`, `statistiques_registre`, `lister_services`,
`consulter_service`, `suivre_demande`.

J'ai délibérément gardé ces outils en **lecture seule** (principe du **moindre
privilège**) : un assistant ne doit pas modifier l'état civil. L'architecture
permet d'ajouter des outils d'**écriture contrôlée** selon les droits ; les
opérations sensibles restent réservées aux agents via l'application. Un client
MCP (Claude) **découvre** automatiquement les outils (`tools/list`) puis les
appelle (`tools/call`).

### 4. Interfaces d'accès aux services — comment je les ai conçues

J'ai développé le frontend en **React 18 + Vite**, en une application monopage
avec **routage par rôle** (`/citoyen`, `/agent`, `/admin`) et une **page
d'accueil publique** moderne avant connexion.

- **Espace citoyen** : wallet d'identité (carte, credentials, profil,
  consentements, historique), catalogue de services, **formulaires dynamiques**
  par service, parcours de demande 100 % en ligne (remplir → consentement →
  soumettre → suivre → télécharger le PDF à QR code).
- **Espace agent/admin** : tableau de bord (KPIs, graphiques), traitement des
  demandes (validation avec PDF / rejet motivé), gestion des agents et des
  pré-inscriptions (assignation d'UIN).
- **Transverse** : cloche de **notifications** adaptée au rôle, **assistant IA**
  flottant, design moderne (palette nationale, police Inter, icônes SVG).

### 5. Découverte automatique des services — comment je l'ai réalisée

J'ai évité tout codage en dur. La découverte se fait à **plusieurs niveaux** :
- **Catalogue dynamique** : le frontend interroge `GET /api/demandes/catalogue` ;
  tout service ajouté en base apparaît automatiquement, et le formulaire s'adapte
  à son code. Le RAG indexe aussi automatiquement les nouveaux services.
- **Capacités IA** : le client MCP découvre les outils via `tools/list`.
- **Réseau** : en développement, découverte par **DNS Docker** ; en production
  **Kubernetes**, par les objets `Service`. La passerelle route les requêtes.
- **Routage RAG** : pour une question, l'assistant **découvre le service
  pertinent** par récupération, sans règle figée.

---

## D. Technologies que j'ai utilisées

| Domaine | Choix |
|---------|-------|
| Frontend | React 18, Vite, react-router |
| Backend | Node.js, Express |
| Base de données | PostgreSQL 16 |
| Cache / sessions | Redis 7 |
| Identité | MOSIP (mock), DID W3C, Verifiable Credentials |
| IA | RAG maison + LLM Groq (Llama 3.3 70B), serveur MCP |
| Documents | PDFKit, QR code signé (HMAC) |
| Conteneurisation | Docker, Docker Compose ; manifestes Kubernetes |
| Sécurité | JWT, bcrypt, helmet, rate limiting, requêtes paramétrées |

---

## E. Synthèse — état d'avancement

| Axe | État | Ce que j'ai mis en place |
|-----|------|--------------------------|
| 1. Gestion des identités | ✅ | MOSIP (OTP+bio), DID, VC, consentement granulaire, traçabilité |
| 2. RAG (lecture) | ✅ | Récupération + LLM Groq, sourcé, conversationnel, lecture seule |
| 3. MCP (données) | ✅ | Serveur 6 outils, lecture sécurisée, extensible en écriture |
| 4. Interfaces d'accès | ✅ | React, accueil public, wallet, catalogue, formulaires, rôles |
| 5. Découverte des services | ✅ | Catalogue dynamique, DNS Docker/K8s, MCP `tools/list` |

---

## F. Conclusion et perspectives

J'ai mis en place une plateforme complète et démontrable couvrant les cinq axes :
une **identité souveraine** fondée sur MOSIP, un **assistant RAG** en lecture
ancré sur les référentiels officiels, un **serveur MCP** donnant à l'IA un accès
outillé et contrôlé aux données, des **interfaces dématérialisées** par rôle, et
une **découverte automatique des services** à plusieurs niveaux.

Pour la **production**, les prochaines étapes que j'ai identifiées sont :
l'intégration du **vrai MOSIP** (enregistrement partenaire + certificats), le
déploiement sur **Kubernetes**, l'activation de **TLS** et une **gestion des
secrets** (Vault), ainsi que l'ajout de **tests automatisés**.
