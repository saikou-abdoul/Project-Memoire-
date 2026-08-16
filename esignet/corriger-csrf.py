#!/usr/bin/env python3
"""
Ajoute /authorization/** aux chemins dispensés de contrôle CSRF dans e-Signet.

Pourquoi : l'interface e-Signet lit le cookie XSRF-TOKEN et l'envoie en en-tête,
mais le backend n'accepte que le jeton renvoyé par /csrf/token — que l'interface
n'appelle pas. Toute demande d'autorisation est donc refusée par un 403.

La liste « ignore-csrf-urls » livrée par MOSIP dispense déjà /oidc/**, /oauth/**,
/client-mgmt/** et l'ensemble des /linked-authorization/*, mais pas
/authorization/*. On l'y ajoute par variable d'environnement, sans toucher à
l'image.

Le conteneur doit être recréé pour prendre la variable, ce qui impose de purger
les références de clés en base — même contrainte que redemarrer.py.
"""
import json
import subprocess
import sys
import time
import urllib.error
import urllib.request

CONTENEUR = "esignet-esignet-1"
BASE      = "esignet-database-1"

CHEMINS = [
    "/oidc/**", "/oauth/**", "/actuator/**", "/favicon.ico", "/error",
    "/swagger-ui/**", "/v3/api-docs/**",
    "/linked-authorization/link-transaction",
    "/linked-authorization/authenticate",
    "/linked-authorization/consent",
    "/binding/**", "/client-mgmt/**", "/system-info/**",
    "/linked-authorization/v2/link-transaction",
    "/linked-authorization/v2/authenticate",
    "/linked-authorization/v2/consent",
    "/authorization/**",          # ← l'ajout
]


def docker(*a):
    return subprocess.run(["docker", *a], capture_output=True, text=True)


def commande_run(info, env_sup):
    cfg, hc = info["Config"], info["HostConfig"]
    nom = info["Name"].lstrip("/")
    cmd = ["docker", "run", "-d", "--name", nom, "--platform", "linux/amd64"]

    for reseau, params in info["NetworkSettings"]["Networks"].items():
        cmd += ["--network", reseau]
        for alias in params.get("Aliases") or []:
            if alias != nom:
                cmd += ["--network-alias", alias]

    for var in cfg.get("Env") or []:
        if not var.startswith(("MOSIP_ESIGNET_SECURITY_IGNORE_CSRF_URLS=",
                               "MOSIP_ESIGNET_TOKEN_ENDPOINT=")):
            cmd += ["--env", var]
    for k, v in env_sup.items():
        cmd += ["--env", f"{k}={v}"]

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


def main():
    valeur = ",".join(CHEMINS)
    print("1. Lecture de la configuration du conteneur")
    info = json.loads(docker("inspect", CONTENEUR).stdout)[0]
    # L'audience attendue pour l'assertion cliente. Par défaut e-Signet exige
    # « localhost:8088 », adresse qu'aucun conteneur ne peut joindre. On l'aligne
    # sur celle de l'hôte, la seule que le guichet ET le portefeuille atteignent.
    nom, cmd = commande_run(info, {
        "MOSIP_ESIGNET_SECURITY_IGNORE_CSRF_URLS": valeur,
        "MOSIP_ESIGNET_TOKEN_ENDPOINT": "http://host.docker.internal:8088/v1/esignet/oauth/v2/token",
    })

    print("2. Purge des références de clés (obligatoire après recréation)")
    r = docker("exec", BASE, "psql", "-U", "postgres", "-d", "mosip_esignet",
               "-c", "DELETE FROM esignet.key_store; DELETE FROM esignet.key_alias;")
    print("  ", r.stdout.strip().replace("\n", " · ") or r.stderr.strip()[:120])

    print("3. Recréation avec la dispense de CSRF sur /authorization/**")
    docker("rm", "-f", nom)
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode:
        print("   ÉCHEC :", res.stderr.strip()[:300]); return 1
    print("   lancé :", res.stdout.strip()[:12])

    print("4. Attente du service")
    for _ in range(60):
        try:
            with urllib.request.urlopen(
                    "http://localhost:8088/v1/esignet/actuator/health", timeout=4):
                print("   e-Signet : UP")
                break
        except (urllib.error.URLError, OSError):
            if docker("ps", "-a", "--filter", f"name={nom}", "--filter",
                      "status=exited", "--format", "{{.Names}}").stdout.strip():
                print("   ARRÊT INATTENDU —", f"docker logs --tail 40 {nom}")
                return 1
            time.sleep(5)
    else:
        print("   délai dépassé"); return 1

    print("\n5. Vérification de la propriété appliquée")
    try:
        with urllib.request.urlopen(
                "http://localhost:8088/v1/esignet/actuator/env", timeout=20) as r:
            d = json.load(r)
        for src in d.get("propertySources", []):
            v = (src.get("properties") or {}).get("mosip.esignet.security.ignore-csrf-urls")
            if v:
                ok = "/authorization/**" in str(v.get("value"))
                print(f"   /authorization/** présent : {ok}   (source : {src.get('name','?')[:40]})")
                break
    except Exception as e:
        print("   vérification impossible :", e)
    return 0


if __name__ == "__main__":
    sys.exit(main())
