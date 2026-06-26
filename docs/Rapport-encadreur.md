# Rapport technique — Guichet Unique de l'Identité Souveraine

**Projet :** Plateforme numérique d'accès aux services administratifs de la
République de Guinée, fondée sur l'identité souveraine (SSI) et MOSIP.
**Architecture :** microservices (Node.js/Express), PostgreSQL, Redis,
frontend React/Vite, assistant IA (RAG + LLM Groq), serveur MCP.

Ce rapport couvre les cinq axes demandés :

1. Gestion des identités
2. RAG — accès en lecture à des documents
3. MCP — manipulation des données
4. Conception d'interfaces d'accès aux services
5. Découverte automatique des services

---

## 1. Gestion des identités

### Objectif
Garantir une identité **unique, vérifiée et souveraine** pour chaque citoyen,
où l'usager reste **propriétaire et contrôleur** de ses données.

### Réalisation

**Registre central (RNPP).** La base PostgreSQL centralise l'état civil : table
`citoyens` (UIN/NIP, nom, prénom, nationalité, DID), `verifiable_credentials`,
`consentements`, `historique_acces`, `pre_inscriptions`.

**Authentification MOSIP (deux modalités).**
- **OTP** : `requestOtp` → génération d'un `transactionId` stocké dans Redis
  (TTL 5 min) → `validateOtpAndGetKyc` (eKYC).
- **Biométrie (empreinte)** : `validateBiometricAndGetKyc`, modalité
  `requestedAuth.bio = true` du protocole MOSIP.
- Fichier : `services/auth-service/src/services/mosip.service.js`.
- Mode *mock* en développement (sans MOSIP réel) ; bascule en production par
  simple variable d'environnement (`NODE_ENV`, `MOSIP_BASE_URL`…).

**Identité souveraine (SSI).** À la première connexion (`_initWallet`) :
- génération d'un **DID** conforme W3C : `did:mosip:GN…` ;
- émission d'un **Verifiable Credential** d'identité signé (HMAC-SHA256),
  stocké dans `verifiable_credentials` ;
- la **nationalité** est un attribut **certifié par l'État via l'eKYC**, non
  auto-déclaré (principe SSI : attribut vérifié vs déclaré).

**Consentement granulaire.** Le citoyen autorise, **champ par champ et par
ministère**, l'accès à ses données (table `consentements`,
`donnees_autorisees`). Un middleware bloque toute soumission sans consentement
actif (`services/demandes-service/src/middlewares/consent.js`). Avant chaque
demande, un **dialogue de consentement** affiche les données partagées vs non
transmises (principe de minimisation).

**Traçabilité.** Chaque accès aux données est journalisé dans
`historique_acces`, consultable par le citoyen dans son wallet.

**Sécurité de session.** JWT (2 h citoyen / 8 h agent-admin), bcrypt pour les
mots de passe agents, rate limiting, validation des entrées, requêtes SQL
paramétrées.

### Concepts démontrés
eKYC, DID (W3C DID Core), Verifiable Credentials, consentement révocable et
granulaire, minimisation, traçabilité, biométrie (modalité MOSIP).

---

## 2. RAG — accès en lecture à des documents

### Objectif
Permettre à un assistant intelligent de **rechercher dans les référentiels
officiels** (procédures, services, FAQ) avant de répondre, en **lecture seule**,
avec des réponses fiables et sourcées.

### Réalisation
Fichier : `services/demandes-service/src/services/rag.service.js`.
Pipeline **Retrieval-Augmented Generation** en trois étapes :

1. **Indexation** — le catalogue officiel (`types_services` : descriptions,
   prérequis, étapes, FAQ, coûts, délais) est découpé en *chunks* (passages),
   enrichis d'un code et de synonymes.
2. **Récupération** — scoring lexical français (suppression des accents et mots
   vides, fréquence des termes, bonus « sujet ») ; récupération **contextuelle**
   tenant compte des messages précédents (mémoire conversationnelle).
3. **Génération** — un **LLM (Groq, Llama 3.3 70B)** reçoit les passages
   récupérés comme **contexte** et génère une réponse en langage naturel,
   strictement ancrée dans le référentiel (interdiction d'inventer) ; **repli**
   automatique sur une génération par gabarit si le LLM est indisponible.

**Caractéristiques.**
- Réponses **sourcées** (service + ministère cités).
- **Adaptation au rôle** : citoyen (information + parcours en ligne) vs agent
  (procédures opérationnelles + statistiques en direct).
- **Conversationnel** (suivi du contexte, pas de répétition).
- Accès **strictement en lecture** : le RAG ne modifie aucune donnée.

### Interface
Assistant flottant (composant React `ChatAssistant`) disponible pour tous les
utilisateurs connectés.

### Concepts démontrés
RAG, ancrage documentaire (*grounding*), citation des sources, séparation
récupération/génération, intégration LLM avec repli, lecture seule.

---

## 3. MCP — manipulation des données

### Objectif
Exposer les systèmes du guichet à un assistant IA via un **protocole
standardisé et sécurisé** (Model Context Protocol), pour consulter et manipuler
les données **selon les droits autorisés**.

### Réalisation
Dossier : `mcp-server/` (serveur autonome, transport stdio, JSON-RPC).
Serveur `guichet-unique-identite-souveraine` exposant **6 outils** connectés au
RNPP (PostgreSQL) :

| Outil | Fonction |
|-------|----------|
| `rechercher_citoyen` | recherche dans le registre (nom, prénom, UIN) |
| `verifier_identite` | vérifie la présence et le statut d'un UIN |
| `statistiques_registre` | compteurs citoyens / demandes / pré-inscriptions |
| `lister_services` | catalogue des services |
| `consulter_service` | détail d'un service |
| `suivre_demande` | statut d'une demande par numéro de suivi |

**Sécurité / gouvernance.** Les outils sont volontairement en **lecture seule**
(principe du *moindre privilège*) : un assistant ne doit pas modifier l'état
civil. L'architecture permet d'ajouter des outils d'**écriture contrôlée**
(ex. créer une demande, valider un dossier) selon les droits ; les opérations
sensibles restent réservées aux agents via l'application.

**Connexion.** Le serveur s'intègre à un client MCP (Claude Desktop, Claude
Code) qui découvre automatiquement les outils (`tools/list`) puis les appelle
(`tools/call`). Voir `mcp-server/README.md`.

### Concepts démontrés
Model Context Protocol, accès outillé et contrôlé aux données, moindre
privilège, interopérabilité IA ↔ systèmes d'information.

> Remarque : un second serveur MCP plus complet existe en dehors du dépôt
> principal (`Documents/guichet-unique-mcp`) avec des outils d'écriture
> (enregistrement, validation, génération de documents, cyberdéfense OpenClaw) ;
> le serveur du dépôt de mémoire privilégie la lecture sécurisée.

---

## 4. Conception d'interfaces d'accès aux services

### Objectif
Offrir des interfaces modernes, ergonomiques et **dématérialisées** permettant
aux citoyens et aux agents d'accéder aux services à distance.

### Réalisation
Frontend **React 18 + Vite** (`frontend/`), application monopage (SPA) avec
routage par rôle (`#/citoyen`, `#/agent`, `#/admin`) et gardes de navigation.

**Espace citoyen.**
- **Wallet d'identité numérique** : carte d'identité, credentials (VC), profil,
  consentements granulaires, historique des accès.
- **Catalogue de services** et **fiches détaillées** (description, prérequis,
  processus, FAQ, services liés).
- **Formulaire dynamique par service** (généré selon le code du service) avec
  préremplissage MOSIP et téléversement de pièces.
- **Parcours de demande** entièrement en ligne : remplir → consentement →
  soumettre → suivre dans « Mes demandes » → télécharger le document validé
  (PDF officiel avec **QR code de vérification** signé).

**Espace agent / admin.**
- **Tableau de bord** : KPIs, répartition par service, soumissions sur 7 jours.
- **Traitement des demandes** : validation (avec PDF officiel) / rejet motivé,
  détail complet (pièces, formulaire, historique).
- **Administration** : gestion des comptes agents, validation des
  pré-inscriptions (assignation d'UIN).

**Transverse.**
- **Cloche de notifications** adaptée au rôle.
- **Assistant IA** (RAG) flottant.
- **Design moderne** : palette nationale, typographie Inter, jeu d'icônes SVG
  cohérent, composants accessibles.

### Concepts démontrés
Dématérialisation, ergonomie centrée usager, séparation des espaces par rôle,
formulaires adaptatifs, sécurité documentaire (QR code signé).

---

## 5. Découverte automatique des services

### Objectif
Éviter tout codage en dur : les services et capacités doivent être **découverts
dynamiquement** par les composants qui les consomment.

### Réalisation

**a) Découverte du catalogue par le frontend.**
Le frontend ne code pas la liste des services : il l'**interroge dynamiquement**
via `GET /api/demandes/catalogue`. Tout service ajouté en base (`types_services`)
apparaît automatiquement dans l'interface, et le **formulaire** s'adapte au code
du service. Le RAG indexe lui aussi automatiquement les nouveaux services.

**b) Découverte des outils par l'IA (MCP).**
Le client MCP découvre automatiquement les outils disponibles via l'appel
standard `tools/list`, sans configuration manuelle : ajouter un outil au serveur
le rend immédiatement utilisable par l'assistant.

**c) Découverte des microservices (réseau).**
- En développement, les services se découvrent par **DNS interne Docker**
  (noms de services : `auth-service`, `demandes-service`…), et l'**API Gateway**
  route les requêtes (`/api/auth`, `/api/demandes`, `/api/notifications`).
- En production **Kubernetes**, la découverte se fait par les objets `Service`
  (DNS du cluster) ; les manifestes existent dans `k8s/`.

**d) Routage dynamique du RAG.**
Pour une question donnée, l'assistant **découvre le service pertinent** par
récupération sémantique/lexicale, sans règle figée.

### Concepts démontrés
Service discovery (DNS Docker/Kubernetes), API Gateway, catalogue dynamique,
découverte de capacités via MCP, configuration over hard-coding.

---

## Synthèse — état d'avancement

| Axe | État | Éléments clés |
|-----|------|---------------|
| 1. Gestion des identités | ✅ Réalisé | MOSIP (OTP+bio), DID, VC, consentement granulaire, traçabilité |
| 2. RAG (lecture) | ✅ Réalisé | retrieval + LLM Groq, sourcé, conversationnel, lecture seule |
| 3. MCP (données) | ✅ Réalisé | serveur 6 outils, lecture sécurisée, extensible en écriture |
| 4. Interfaces d'accès | ✅ Réalisé | React, wallet, catalogue, formulaires, espaces par rôle |
| 5. Découverte des services | ✅ Réalisé | catalogue dynamique, DNS Docker/K8s, MCP `tools/list` |

**Architecture d'ensemble**

```
        Citoyen / Agent / Admin
                 │  (HTTPS)
          ┌──────▼───────┐
          │ Frontend React│  catalogue dynamique + assistant RAG + notifications
          └──────┬───────┘
                 │  REST
          ┌──────▼───────┐
          │  API Gateway  │  routage, rate limiting, CORS
          └──────┬───────┘
     ┌───────────┼───────────────┬──────────────┐
┌────▼────┐ ┌────▼─────┐ ┌───────▼──────┐ ┌─────▼──────┐
│  auth   │ │ demandes │ │ notification │ │  RAG/Groq  │
│ (MOSIP) │ │ (+RAG)   │ │              │ │  (LLM)     │
└────┬────┘ └────┬─────┘ └──────────────┘ └────────────┘
     └─────┬─────┘
   ┌───────▼────────┐         ┌──────────────┐
   │ PostgreSQL RNPP│◄────────┤ Serveur MCP  │ (IA ↔ données, lecture sécurisée)
   └────────────────┘         └──────────────┘
   Redis : sessions OTP
```

---

## Conclusion
Les cinq axes demandés sont **implémentés et démontrables** dans le prototype :
une gestion d'identité souveraine fondée sur MOSIP, un assistant RAG en lecture
ancré sur les référentiels officiels, un serveur MCP donnant à l'IA un accès
outillé et contrôlé aux données, des interfaces dématérialisées par rôle, et une
découverte automatique des services à plusieurs niveaux (catalogue, réseau, IA).
Le passage à l'échelle de production (vrai MOSIP, Kubernetes, TLS, gestion des
secrets) constitue la phase d'industrialisation suivante.
