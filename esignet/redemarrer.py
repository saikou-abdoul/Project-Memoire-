#!/usr/bin/env python3
"""
Redémarre la pile MOSIP e-Signet après un arrêt (redémarrage du Mac, de Docker…).

POURQUOI CE SCRIPT
──────────────────
Les images MOSIP ne supportent pas un simple « docker start » : leurs scripts
d'entrée dézippent des pré-requis et déplacent des dossiers, opérations qui
échouent sur les fichiers laissés par le lancement précédent :

    mv: cannot overwrite 'hsm-client/client': Directory not empty
    can't cd to /usr/share/nginx/html/plugins/temp: No such file or directory

Il faut donc **recréer** les conteneurs pour repartir d'une couche d'écriture
neuve. Mais recréer efface aussi le **keystore PKCS12** qui contient les clés
maîtres — alors que la base, elle, garde leurs références. Au démarrage suivant
l'application réclame une clé absente et s'arrête :

    NoSuchSecurityProviderException: KER-KMA-004 --> No such alias: …

Les deux opérations sont donc indissociables : recréer le conteneur ET purger
les références de clés, pour que les clés soient régénérées ensemble.

CE QUI EST PRÉSERVÉ
───────────────────
La base n'est jamais recréée : le client OIDC « guichet-unique-gn » et les
identités enrôlées (table mock_identity) survivent. Seules les tables de clés
sont vidées, et leur contenu est régénéré au démarrage.

Usage :
    python3 redemarrer.py            # redémarrage complet
    python3 redemarrer.py --etat     # afficher l'état sans rien changer
"""
import json
import subprocess
import sys
import time
import urllib.error
import urllib.request

BASE_DE_DONNEES = "esignet-database-1"
REDIS           = "esignet-redis"

# Conteneurs à recréer, dans l'ordre de démarrage
A_RECREER = [
    "esignet-mock-identity-system-1",
    "esignet-esignet-1",
    "esignet-esignet-ui-1",
]

# Tables de clés à purger : (base, schéma)
SCHEMAS_CLES = [
    ("mosip_esignet",            "esignet"),
    ("mosip_mockidentitysystem", "mockidentitysystem"),
]

SANTE = {
    "esignet":              "http://localhost:8088/v1/esignet/actuator/health",
    "mock-identity-system": "http://localhost:8082/v1/mock-identity-system/actuator/health",
    "esignet-ui":           "http://localhost:3010/",
}


def docker(*args, **kw):
    return subprocess.run(["docker", *args], capture_output=True, text=True, **kw)


def etat():
    r = docker("ps", "-a", "--filter", "name=esignet",
               "--format", "{{.Names}}\t{{.Status}}")
    print(r.stdout.strip() or "(aucun conteneur e-Signet)")


def existe(nom):
    return docker("inspect", nom).returncode == 0


def commande_run(info):
    """Reconstruit le « docker run » équivalent à partir de docker inspect."""
    cfg, hc = info["Config"], info["HostConfig"]
    nom = info["Name"].lstrip("/")
    cmd = ["docker", "run", "-d", "--name", nom, "--platform", "linux/amd64"]

    for reseau, params in info["NetworkSettings"]["Networks"].items():
        cmd += ["--network", reseau]
        for alias in params.get("Aliases") or []:
            if alias != nom:
                cmd += ["--network-alias", alias]

    for var in cfg.get("Env") or []:
        cmd += ["--env", var]

    for port, liaisons in (hc.get("PortBindings") or {}).items():
        for l in liaisons:
            hote = f"{l['HostIp']}:{l['HostPort']}" if l.get("HostIp") else l["HostPort"]
            cmd += ["-p", f"{hote}:{port.split('/')[0]}"]

    for m in info.get("Mounts") or []:
        if m["Type"] == "bind":
            cmd += ["-v", f"{m['Source']}:{m['Destination']}"
                          f"{'' if m.get('RW', True) else ':ro'}"]
        elif m["Type"] == "volume":
            cmd += ["-v", f"{m['Name']}:{m['Destination']}"]

    for h in hc.get("ExtraHosts") or []:
        cmd += ["--add-host", h]
    if cfg.get("WorkingDir"):
        cmd += ["-w", cfg["WorkingDir"]]
    if cfg.get("User"):
        cmd += ["-u", cfg["User"]]

    entree = cfg.get("Entrypoint") or []
    if entree:
        cmd += ["--entrypoint", entree[0]]
    cmd.append(cfg["Image"])
    cmd += entree[1:] + (cfg.get("Cmd") or [])
    return nom, cmd


def purger_cles():
    """Vide les références de clés, orphelines après recréation des conteneurs."""
    for base, schema in SCHEMAS_CLES:
        r = docker("exec", BASE_DE_DONNEES, "psql", "-U", "postgres", "-d", base,
                   "-c", f"DELETE FROM {schema}.key_store; DELETE FROM {schema}.key_alias;")
        print(f"  {base:26} {'purgé' if r.returncode == 0 else 'ÉCHEC : ' + r.stderr.strip()[:120]}")


def attendre(delai=300):
    """Attend que les trois services répondent, ou signale celui qui a planté."""
    debut = time.time()
    restants = dict(SANTE)
    while restants and time.time() - debut < delai:
        for nom, url in list(restants.items()):
            try:
                with urllib.request.urlopen(url, timeout=4):
                    print(f"  {nom} : UP")
                    del restants[nom]
            except (urllib.error.URLError, OSError):
                pass

        sortis = docker("ps", "-a", "--filter", "name=esignet", "--filter",
                        "status=exited", "--format", "{{.Names}}").stdout.split()
        if sortis:
            print(f"\n  ARRÊT INATTENDU : {', '.join(sortis)}")
            print(f"  → docker logs --tail 40 {sortis[0]}")
            return False
        if restants:
            time.sleep(5)

    if restants:
        print(f"\n  DÉLAI DÉPASSÉ pour : {', '.join(restants)}")
        return False
    return True


def main():
    if "--etat" in sys.argv:
        etat()
        return 0

    manquants = [c for c in A_RECREER + [BASE_DE_DONNEES, REDIS] if not existe(c)]
    if manquants:
        print("Conteneurs absents :", ", ".join(manquants))
        print("La pile n'a jamais été déployée sur cette machine — voir README.md, section 1.")
        return 1

    print("1. Démarrage de la base et du cache")
    for c in (BASE_DE_DONNEES, REDIS):
        docker("start", c)
        print(f"  {c} : démarré")

    print("\n2. Recréation des services (couche d'écriture neuve)")
    commandes = []
    for nom in A_RECREER:
        info = json.loads(docker("inspect", nom).stdout)[0]
        commandes.append(commande_run(info))

    print("\n3. Purge des références de clés devenues orphelines")
    purger_cles()

    print("\n4. Lancement")
    for nom, cmd in commandes:
        docker("rm", "-f", nom)
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode:
            print(f"  {nom} : ÉCHEC — {r.stderr.strip()[:200]}")
            return 1
        print(f"  {nom} : lancé")

    print("\n5. Attente de disponibilité (jusqu'à 5 min, émulation amd64)")
    if not attendre():
        return 1

    print("\nLa pile e-Signet est opérationnelle.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
