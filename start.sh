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
echo "  Frontend :   ouvrez frontend/index.html"
echo "  API Gateway: http://localhost:3000"
echo "  Auth:        http://localhost:3001"
echo "  Demandes:    http://localhost:3002"
echo ""
echo "  OTP de test (mode dev) : 123456"
echo "  Admin : admin@guichet.gov.gn / Admin@2026!"
echo "════════════════════════════════════════════"
