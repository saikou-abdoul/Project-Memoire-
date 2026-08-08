#!/usr/bin/env python3
"""
Démarre l'ensemble de la plateforme en une commande.

La démonstration repose sur trois briques lancées séparément — si l'une d'elles
est arrêtée, le parcours casse à un endroit qui ne désigne pas la vraie cause.
Exemple vécu : le serveur du frontend tombé, e-Signet valide l'OTP puis redirige
vers un port 4000 qui ne répond plus, et le symptôme apparaît « au moment de
l'OTP » alors que la panne est en aval.

    1. la pile du Guichet Unique   (PostgreSQL, Redis, microservices, gateway)
    2. la pile MOSIP e-Signet      (voir esignet/redemarrer.py)
    3. le frontend                 (build React servi sur le port 4000)

Le port 4000 n'est pas négociable : c'est l'URL de redirection enregistrée
auprès d'e-Signet pour le client OIDC « guichet-unique-gn ».

Usage :
    python3 demarrer-tout.py            # tout démarrer et vérifier
    python3 demarrer-tout.py --etat     # afficher l'état sans rien changer
"""
import json
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

RACINE = Path(__file__).resolve().parent
sys.path.insert(0, str(RACINE / "esignet"))
import redemarrer as esignet          # noqa: E402  (dépend de sys.path ci-dessus)

# Ordre de démarrage : les dépendances d'abord
GUICHET_SOCLE    = ["guichet_postgres", "guichet_redis"]
GUICHET_SERVICES = ["guichet_auth", "guichet_demandes",
                    "guichet_notifications", "guichet_gateway"]

PORT_FRONTEND = 4000
DIST          = RACINE / "frontend" / "dist"
JOURNAL       = RACINE / "frontend" / "serve.log"

CONTROLES = {
    "gateway du guichet":  "http://localhost:3000/api/auth/health",
    "e-Signet":            "http://localhost:8088/v1/esignet/actuator/health",
    "registre MOSIP":      "http://localhost:8082/v1/mock-identity-system/actuator/health",
    "interface e-Signet":  "http://localhost:3010/",
    "frontend":            f"http://localhost:{PORT_FRONTEND}/",
}


def docker(*args):
    return subprocess.run(["docker", *args], capture_output=True, text=True)


def repond(url, delai=4):
    try:
        with urllib.request.urlopen(url, timeout=delai):
            return True
    except (urllib.error.URLError, OSError):
        return False


def etat_conteneur(nom):
    r = docker("inspect", "-f", "{{.State.Status}}", nom)
    return r.stdout.strip() if r.returncode == 0 else "absent"


def port_occupe(port):
    r = subprocess.run(["lsof", "-ti", f":{port}"], capture_output=True, text=True)
    return bool(r.stdout.strip())


# ── 1. Pile du Guichet Unique ─────────────────────────────────
def demarrer_guichet():
    tous = GUICHET_SOCLE + GUICHET_SERVICES
    absents = [c for c in tous if etat_conteneur(c) == "absent"]
    if absents:
        print(f"  conteneurs absents : {', '.join(absents)}")
        print("  → la pile n'a jamais été construite : docker compose up -d --build")
        return False

    if all(etat_conteneur(c) == "running" for c in tous):
        print("  déjà en marche")
        return True

    # PostgreSQL et Redis d'abord : les services y échouent au démarrage sinon
    for c in GUICHET_SOCLE:
        docker("start", c)
    print(f"  {', '.join(GUICHET_SOCLE)} : démarrés")

    for _ in range(30):
        if docker("inspect", "-f", "{{.State.Health.Status}}",
                  "guichet_postgres").stdout.strip() == "healthy":
            break
        time.sleep(2)

    for c in GUICHET_SERVICES:
        docker("start", c)
    print(f"  {', '.join(GUICHET_SERVICES)} : démarrés")
    return True


# ── 2. Pile MOSIP e-Signet ────────────────────────────────────
def demarrer_esignet():
    services = esignet.A_RECREER + [esignet.BASE_DE_DONNEES, esignet.REDIS]
    absents = [c for c in services if etat_conteneur(c) == "absent"]
    if absents:
        print(f"  conteneurs absents : {', '.join(absents)}")
        print("  → jamais déployée sur cette machine : voir esignet/README.md, section 1")
        return False

    if all(etat_conteneur(c) == "running" for c in services):
        print("  déjà en marche")
        return True

    # Les images MOSIP ne supportent pas « docker start » : il faut recréer les
    # services applicatifs ET purger les références de clés (voir redemarrer.py).
    print("  recréation nécessaire (images MOSIP non relançables)")
    for c in (esignet.BASE_DE_DONNEES, esignet.REDIS):
        docker("start", c)

    commandes = []
    for nom in esignet.A_RECREER:
        info = json.loads(docker("inspect", nom).stdout)[0]
        commandes.append(esignet.commande_run(info))

    esignet.purger_cles()

    for nom, cmd in commandes:
        docker("rm", "-f", nom)
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode:
            print(f"  {nom} : ÉCHEC — {r.stderr.strip()[:200]}")
            return False
        print(f"  {nom} : lancé")
    return True


# ── 3. Frontend ───────────────────────────────────────────────
def demarrer_frontend():
    if port_occupe(PORT_FRONTEND):
        print(f"  déjà servi sur le port {PORT_FRONTEND}")
        return True

    if not DIST.is_dir():
        print("  build absent — npm run build")
        r = subprocess.run(["npm", "run", "build"], cwd=RACINE / "frontend",
                           capture_output=True, text=True)
        if r.returncode:
            print("  ÉCHEC du build :", r.stderr.strip()[-300:])
            return False

    with open(JOURNAL, "w") as sortie:
        subprocess.Popen(
            ["npx", "--yes", "serve", "-s", str(DIST), "-l", str(PORT_FRONTEND)],
            stdout=sortie, stderr=subprocess.STDOUT,
            start_new_session=True,          # survit à la fin de ce script
        )
    print(f"  lancé sur le port {PORT_FRONTEND} (journal : {JOURNAL.name})")
    return True


# ── Vérification finale ───────────────────────────────────────
def verifier(delai=300):
    debut = time.time()
    restants = dict(CONTROLES)
    while restants and time.time() - debut < delai:
        for nom, url in list(restants.items()):
            if repond(url):
                print(f"  {nom:22} OK")
                del restants[nom]
        if restants:
            time.sleep(5)

    if restants:
        print(f"\n  NE RÉPOND PAS : {', '.join(restants)}")
        for nom in ("esignet-esignet-1", "esignet-mock-identity-system-1",
                    "guichet_auth", "guichet_gateway"):
            if etat_conteneur(nom) not in ("running", "absent"):
                print(f"  → docker logs --tail 40 {nom}")
        return False
    return True


def afficher_etat():
    for nom, url in CONTROLES.items():
        print(f"  {nom:22} {'OK' if repond(url, 2) else 'hors service'}")


def main():
    if "--etat" in sys.argv:
        afficher_etat()
        return 0

    for titre, action in (("1. Pile du Guichet Unique", demarrer_guichet),
                          ("2. Pile MOSIP e-Signet",    demarrer_esignet),
                          ("3. Frontend",               demarrer_frontend)):
        print(f"\n{titre}")
        if not action():
            return 1

    print("\n4. Vérification (jusqu'à 5 min — l'émulation amd64 ralentit MOSIP)")
    if not verifier():
        return 1

    print(f"\nTout est opérationnel : http://localhost:{PORT_FRONTEND}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
