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

### 3. Lancer tous les services
```bash
docker compose up --build -d
```

### 4. Vérifier que tout tourne
```bash
docker compose ps
```

### 5. Ouvrir l'interface
Ouvrez `frontend/index.html` dans votre navigateur, ou lancez :
```bash
npx serve frontend -l 4000
```
Puis allez sur http://localhost:4000

## Comptes de test

### Citoyen (via MOSIP mock)
- UIN : n'importe quel nombre de 10 à 20 chiffres (ex: `12345678901234`)
- OTP : **123456** (code fixe en mode développement)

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
