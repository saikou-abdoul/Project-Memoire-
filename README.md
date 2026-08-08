# Guichet Unique — Identité Souveraine avec MOSIP

Prototype de mémoire de fin d'études — Bahsaikou Abdoul Goudoussy

## Démarrage rapide

### 1. Prérequis
- Docker Desktop installé et démarré
- Node.js 20+ (pour le développement local)

### 2. Configuration
```bash
cp .env.example .env
# Éditez .env si nécessaire (les valeurs par défaut fonctionnent en dev)
```

### 3. Première installation
```bash
docker compose up --build -d
cd frontend && npm install && npm run build && cd ..
```

### 4. Démarrage quotidien — une seule commande
```bash
python3 demarrer-tout.py
```

La démonstration repose sur **trois briques lancées séparément** : la pile du
guichet, la pile MOSIP e-Signet et le serveur du frontend. Si l'une d'elles est
arrêtée, le parcours casse à un endroit qui ne désigne pas la vraie cause — par
exemple, un frontend éteint fait échouer l'authentification e-Signet *au moment
de l'OTP*, alors que la panne est en aval, sur la redirection.

Le script démarre les trois dans le bon ordre, ne relance que ce qui manque, et
vérifie que chaque service répond avant de rendre la main.

```bash
python3 demarrer-tout.py --etat     # état des services, sans rien changer
```

> Le frontend **doit** être servi sur le port **4000** : c'est l'URL de
> redirection enregistrée auprès d'e-Signet pour le client OIDC
> `guichet-unique-gn`.

### 5. Ouvrir l'interface
http://localhost:4000

## Comptes de test

### Citoyen — parcours interne (MOSIP simulé)
- UIN : n'importe quel nombre de 10 à 20 chiffres (ex: `12345678901234`)
- OTP : **123456** (code fixe en mode développement)

### Citoyen — parcours « Se connecter avec MOSIP e-Signet »
- UIN : un citoyen **enrôlé dans le registre MOSIP** (ex: `96944662741625`)
- OTP : **111111** (code fixe du registre fourni par MOSIP)

> Les deux registres sont distincts : un citoyen de la base du guichet doit être
> enrôlé côté MOSIP pour pouvoir passer par e-Signet, sinon la connexion échoue
> avec `invalid_individual_id`. Voir `esignet/enroler-citoyens.py`.
>
> Aucun OTP n'est réellement envoyé : ni par SMS ni par email. Les coordonnées
> affichées masquées à l'écran ne font que refléter le registre.

### Agent
- Email : `agent1@guichet.gov.gn`
- Mot de passe : `Agent@2026!`

### Administrateur
- Email : `admin@guichet.gov.gn`
- Mot de passe : `Admin@2026!`

## Architecture

```
guichet-unique/
├── services/
│   ├── auth-service/        → Port 3001 — Auth MOSIP + JWT
│   ├── demandes-service/    → Port 3002 — Gestion demandes
│   ├── notification-service/→ Port 3003 — SMS / Email
│   └── api-gateway/         → Port 3000 — Point d'entrée
├── frontend/                → Interface web statique
└── database/migrations/     → Schéma PostgreSQL
```

## APIs principales

| Méthode | Endpoint | Description |
|---------|----------|-------------|
| POST | /api/auth/otp/request | Demande d'OTP MOSIP |
| POST | /api/auth/otp/validate | Validation OTP → JWT |
| POST | /api/auth/login | Login agent/admin |
| GET  | /api/demandes/catalogue | Liste des services |
| POST | /api/demandes | Soumettre une demande |
| GET  | /api/demandes/mes-demandes | Mes demandes (citoyen) |
| PATCH| /api/demandes/:id/traiter | Valider/Rejeter (agent) |
| GET  | /api/demandes/admin/stats | Statistiques (admin) |

## Mode développement (sans Docker)

```bash
# Terminal 1 — Base de données
docker compose up postgres redis -d

# Terminal 2 — Auth service
cd services/auth-service && npm install && npm run dev

# Terminal 3 — Demandes service
cd services/demandes-service && npm install && npm run dev

# Terminal 4 — Notification service
cd services/notification-service && npm install && npm run dev

# Terminal 5 — API Gateway
cd services/api-gateway && npm install && npm run dev

# Terminal 6 — Frontend
npx serve frontend -l 4000
```
