#!/bin/bash
# Double-cliquer ce fichier pour lancer les 4 tests de charge du Guichet Unique
cd "$(dirname "$0")"
export PATH="/usr/local/bin:/opt/homebrew/bin:/Applications/Docker.app/Contents/Resources/bin:$PATH"
echo "== Démarrage de la plateforme"
(cd ../.. && docker compose up -d)
sleep 15
export NO_OPEN=1
bash lancer-test.sh 100 3002 && bash lancer-test.sh 500 3002 && bash lancer-test.sh 1000 3002 && bash lancer-test.sh 1000 3000
echo
echo "== Tous les tests sont terminés. Rapports dans : $(pwd)/resultats"
open resultats
