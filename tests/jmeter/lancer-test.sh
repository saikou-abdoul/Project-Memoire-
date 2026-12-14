#!/bin/bash
# Test de charge JMeter du Guichet Unique (exécuté dans Docker, rien à installer)
# Usage : ./lancer-test.sh [utilisateurs] [port] [montee_en_charge_s]
#   ./lancer-test.sh 1000 3002   -> service demandes en direct (performance)
#   ./lancer-test.sh 1000 3000   -> via l'API Gateway (limitation de débit)
set -e
THREADS=${1:-1000}
PORT=${2:-3002}
RAMPUP=${3:-60}
DIR="$(cd "$(dirname "$0")" && pwd)"
JM_VERSION=5.6.3
NOM="catalogue-${THREADS}u-port${PORT}-$(date +%Y%m%d-%H%M%S)"

echo "== Vérification que la plateforme répond sur le port $PORT"
CODE=$(curl -s -o /dev/null -w "%{http_code}" "http://localhost:${PORT}/api/demandes/catalogue" || true)
if [ "$CODE" != "200" ]; then
  echo "La plateforme ne répond pas (code: $CODE). Lancez d'abord : docker compose up -d"
  exit 1
fi
echo "   OK (HTTP 200)"

if [ ! -d "$DIR/apache-jmeter-$JM_VERSION" ]; then
  echo "== Téléchargement de JMeter $JM_VERSION (une seule fois)"
  curl -L -o "$DIR/jmeter.tgz" "https://archive.apache.org/dist/jmeter/binaries/apache-jmeter-$JM_VERSION.tgz"
  tar -xzf "$DIR/jmeter.tgz" -C "$DIR" && rm -f "$DIR/jmeter.tgz"
fi

mkdir -p "$DIR/resultats"
echo "== Test : $THREADS utilisateurs, montée en charge ${RAMPUP}s, port $PORT"
docker run --rm -v "$DIR":/work -w /work -e HEAP="-Xms512m -Xmx2g" eclipse-temurin:17-jre \
  ./apache-jmeter-$JM_VERSION/bin/jmeter -n -t catalogue.jmx \
  -Jthreads=$THREADS -Jrampup=$RAMPUP -Jport=$PORT -Jhost=host.docker.internal \
  -l "resultats/$NOM.jtl" -e -o "resultats/$NOM"

echo
echo "== Terminé. Rapport : $DIR/resultats/$NOM/index.html"
[ -z "$NO_OPEN" ] && open "$DIR/resultats/$NOM/index.html" 2>/dev/null || true
