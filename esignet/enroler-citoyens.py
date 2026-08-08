#!/usr/bin/env python3
"""
Enrôle les citoyens du Guichet Unique dans le registre MOSIP d'e-Signet.

Contexte : la plateforme et e-Signet possèdent chacun leur registre. Un citoyen
présent dans la base du guichet n'existe pas pour autant dans le registre MOSIP,
et e-Signet refuse alors l'authentification avec « invalid_individual_id ».

Ce script lit les citoyens de la base du guichet et les enregistre dans le
mock-identity-system fourni par MOSIP, en reproduisant l'enrôlement qui serait
fait dans un centre. Il est idempotent : une identité déjà présente est ignorée.

Usage :
    python3 enroler-citoyens.py            # tous les citoyens
    python3 enroler-citoyens.py 12345678901234 11122233344455
"""
import json
import subprocess
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone

MOCK_URL  = "http://localhost:8082/v1/mock-identity-system/identity"
CONTENEUR = "guichet_postgres"
BASE      = "guichet_unique"
UTILISATEUR = "guichet"


def horodatage():
    """MOSIP exige un horodatage proche de l'heure courante (anti-rejeu)."""
    n = datetime.now(timezone.utc)
    return n.strftime("%Y-%m-%dT%H:%M:%S.") + f"{n.microsecond // 1000:03d}Z"


def multilingue(valeur):
    return [{"language": "eng", "value": valeur},
            {"language": "fra", "value": valeur}]


def citoyens(filtre_uins):
    """Lit les citoyens depuis la base du guichet."""
    sql = ("SELECT uin, nom, prenom, COALESCE(telephone,''), COALESCE(email,'') "
           "FROM citoyens WHERE uin ~ '^[0-9]{10,20}$' ORDER BY created_at")
    out = subprocess.run(
        ["docker", "exec", CONTENEUR, "psql", "-U", UTILISATEUR, "-d", BASE,
         "-t", "-A", "-F", "|", "-c", sql],
        capture_output=True, text=True, check=True).stdout

    for ligne in out.strip().split("\n"):
        if not ligne.strip():
            continue
        uin, nom, prenom, tel, email = ligne.split("|")
        if filtre_uins and uin not in filtre_uins:
            continue
        yield uin, nom, prenom, tel, email


def charge_utile(uin, nom, prenom, tel, email):
    complet = f"{prenom} {nom}".strip()
    # Le téléphone doit être au format international pour l'envoi d'OTP
    if tel and not tel.startswith("+"):
        tel = "+224" + tel.lstrip("0")
    return {
        "requestTime": horodatage(),
        "request": {
            "individualId": uin,
            # Le PIN sert à l'authentification par mot de passe d'e-Signet ;
            # l'OTP du mock reste 111111 quelle que soit sa valeur.
            "pin": "545411",
            "email": email or f"{prenom.lower().replace(' ', '.')}.{nom.lower()}@guichet.gn",
            "phone": tel or "+224600000000",
            "fullName":          multilingue(complet),
            "givenName":         multilingue(prenom),
            "familyName":        multilingue(nom),
            "nickName":          multilingue(prenom.split(" ")[0]),
            "preferredUsername": multilingue(f"{prenom.lower().replace(' ', '.')}.{nom.lower()}"),
            "middleName":        multilingue(prenom),
            "gender":            multilingue("Male"),
            "dateOfBirth":  "1990/01/01",
            "streetAddress": multilingue("Quartier Madina"),
            "locality":      multilingue("Conakry"),
            "region":        multilingue("Conakry"),
            "country":       multilingue("Guinee"),
            "postalCode":   "00224",
            "zoneInfo":     "Conakry",
            "password":     "Guichet@2026",
            "preferredLang": "eng",
            "locale":        "en",
            "encodedPhoto":  "",
        },
    }


def enroler(corps):
    requete = urllib.request.Request(
        MOCK_URL, data=json.dumps(corps).encode(),
        headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(requete, timeout=20) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        return json.loads(e.read().decode() or "{}")


def main():
    filtre = set(sys.argv[1:])
    ajoutes = ignores = echecs = 0

    for uin, nom, prenom, tel, email in citoyens(filtre):
        reponse = enroler(charge_utile(uin, nom, prenom, tel, email))
        erreurs = reponse.get("errors") or []

        if not erreurs:
            print(f"  enrôlé   {uin}  {prenom} {nom}")
            ajoutes += 1
        elif any(mot in json.dumps(erreurs).lower()
                 for mot in ("duplicate", "already", "exist")):
            print(f"  déjà là  {uin}  {prenom} {nom}")
            ignores += 1
        else:
            print(f"  ÉCHEC    {uin}  {prenom} {nom} → {erreurs}")
            echecs += 1

    print(f"\n{ajoutes} enrôlé(s), {ignores} déjà présent(s), {echecs} échec(s).")
    return 1 if echecs else 0


if __name__ == "__main__":
    sys.exit(main())
