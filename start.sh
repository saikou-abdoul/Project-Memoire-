#!/bin/bash
set -e

echo "🏛  Guichet Unique — Démarrage..."
echo ""

# Vérification Docker
if ! docker info > /dev/null 2>&1; then
  echo "❌  Docker n'est pas démarré. Lancez Docker Desktop et réessayez."
  exit 1
fi

# Copie du .env si absent
if [ ! -f .env ]; then
  cp .env.example .env
  echo "✅  Fichier .env créé depuis .env.example"
fi

# Lancement des services
echo "🚀  Démarrage des conteneurs..."
docker compose up --build -d

echo ""
echo "⏳  Attente que PostgreSQL soit prêt..."
sleep 8

# Rattachement du registre au réseau d'e-Signet.
#
# e-Signet joignait le registre par « host.docker.internal », c'est-à-dire
# par le port publié. Toutes les requêtes arrivaient alors sous une seule
# et même adresse, celle du redirecteur de Docker : la restriction par
# adresse de la façade d'identité ne distinguait plus e-Signet de
# n'importe quel autre appelant, et finissait par refuser les deux.
#
# En plaçant le registre sur le réseau d'e-Signet sous ce même nom, l'appel
# devient direct, de conteneur à conteneur, et la façade voit enfin la
# véritable adresse de son appelant.
#
# Conditionnel à dessein : le guichet doit pouvoir démarrer seul, sans
# qu'une pile tierce soit exigée.
if docker network inspect esignet_default > /dev/null 2>&1; then
  # L'alias porte un tiret : e-Signet échoue sur « Illegal character in
  # hostname » avec l'underscore du nom de conteneur, l'analyseur d'URI de
  # Java le refusant.
  if docker network connect --alias registre-national \
       esignet_default guichet_registre > /dev/null 2>&1; then
    echo "🔗  Registre rattaché au réseau d'e-Signet"
  else
    echo "🔗  Registre déjà rattaché au réseau d'e-Signet"
  fi
else
  echo "ℹ️   Réseau d'e-Signet absent — connexion par e-Signet indisponible"
fi

# Test de santé
echo ""
echo "🔍  Vérification des services..."
for port in 3001 3002 3003 3000; do
  if curl -s "http://localhost:$port/health" > /dev/null 2>&1 || \
     curl -s "http://localhost:$port/api/auth/health" > /dev/null 2>&1 || \
     curl -s "http://localhost:$port/api/demandes/health" > /dev/null 2>&1; then
    echo "  ✅  Service sur port $port : OK"
  else
    echo "  ⏳  Service sur port $port : démarrage en cours..."
  fi
done

echo ""
echo "════════════════════════════════════════════"
echo "✅  Guichet Unique est prêt !"
echo ""
echo "  Frontend :   cd frontend && npm run dev   → http://localhost:4000"
echo "               (le port 4000 est l'adresse de retour déclarée à"
echo "                e-Signet : servir ailleurs donne une page blanche)"
echo "  API Gateway: http://localhost:3000"
echo "  Auth:        http://localhost:3001"
echo "  Demandes:    http://localhost:3002"
echo ""
echo "  OTP de test (mode dev) : 123456"
echo "  Admin : admin@guichet.gov.gn / Admin@2026!"
echo "════════════════════════════════════════════"
