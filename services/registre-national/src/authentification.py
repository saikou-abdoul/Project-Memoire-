"""Authentification des postes d'enrôlement.

Le problème corrigé ici mérite d'être énoncé : le nom de l'agent arrivait
jusqu'à présent dans un paramètre d'URL, et le journal enregistrait ce que
l'appelant voulait bien déclarer. Une traçabilité qui repose sur la bonne
foi de celui qu'elle trace ne trace rien.

Un poste s'authentifie désormais avec sa clé, reçoit un jeton de courte
durée, et c'est le jeton qui porte son identité. Le paramètre n'est plus
lu.

**Ce qui n'est pas protégé, et pourquoi.** La façade e-Signet — les sept
points d'entrée du simulateur — reste ouverte : le greffon de MOSIP
n'envoie aucun en-tête d'authentification, il a été conçu pour un
simulateur local. On ne peut donc pas en exiger sans rompre
l'interopérabilité que le mémoire démontre. Elle est en revanche
restreinte aux adresses déclarées, ce qui est une atténuation, non une
solution. Un déploiement réel emploierait le greffon MOSIP officiel, où
le partenaire s'authentifie par certificat.
"""
import base64
import datetime as dt
import hashlib
import ipaddress
import os
import secrets

import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

import db

SECRET = os.getenv("REGISTRE_SECRET") or secrets.token_urlsafe(48)
DUREE_SESSION = dt.timedelta(hours=int(os.getenv("REGISTRE_DUREE_SESSION_H", "8")))
ITERATIONS = 200_000

# Adresses autorisées à joindre la façade e-Signet. Par défaut, les réseaux
# privés : sur un poste de développement, e-Signet appelle depuis le réseau
# Docker. Vide signifie « aucune restriction ».
RESEAUX_ESIGNET = [r.strip() for r in os.getenv(
    "REGISTRE_RESEAUX_ESIGNET",
    "127.0.0.0/8,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16").split(",") if r.strip()]

bearer = HTTPBearer(auto_error=False)


# ─── Clés ──────────────────────────────────────────────────────────

def _derive(cle: str, sel: str) -> str:
    return base64.b64encode(hashlib.pbkdf2_hmac(
        "sha256", cle.encode(), base64.b64decode(sel), ITERATIONS)).decode()


def creer_poste(identifiant: str, libelle: str, cle: str | None = None,
                droits: list[str] | None = None) -> str:
    """Enregistre un poste et rend sa clé. Elle n'est affichée qu'ici.

    `droits` : un sous-ensemble de ENROLEMENT (tout), CONSULTATION (lire une
    identité par UIN) et DECLARATION (créer un individu, poser sa filiation
    — jamais de biométrie, jamais lire ce qu'on n'a pas soi-même déclaré).
    Voir migrations/009_droits_multiples.sql.
    """
    droits = droits or ["ENROLEMENT"]
    cle = cle or secrets.token_urlsafe(24)
    sel = base64.b64encode(secrets.token_bytes(16)).decode()
    db.interroger(
        """INSERT INTO registre.poste (identifiant, libelle, cle_empreinte, cle_sel, droits, droits_multiples)
           VALUES (%s, %s, %s, %s, %s, %s)
           ON CONFLICT (identifiant) DO UPDATE
             SET cle_empreinte = EXCLUDED.cle_empreinte,
                 cle_sel       = EXCLUDED.cle_sel,
                 libelle       = EXCLUDED.libelle,
                 droits        = EXCLUDED.droits,
                 droits_multiples = EXCLUDED.droits_multiples,
                 actif         = TRUE""",
        (identifiant, libelle, _derive(cle, sel), sel, droits[0], droits))
    return cle


def amorcer() -> None:
    """Crée un poste de démarrage si le registre n'en a aucun.

    La clé est écrite dans le journal du conteneur, une seule fois : sans
    cela, un registre fraîchement déployé serait inutilisable, et coder une
    clé en dur dans l'image serait pire.
    """
    if db.une_ligne("SELECT 1 FROM registre.poste WHERE actif LIMIT 1"):
        return
    identifiant = os.getenv("REGISTRE_POSTE_INITIAL", "poste-1")
    cle = creer_poste(identifiant, "Poste de démarrage",
                      os.getenv("REGISTRE_CLE_INITIALE"))
    print(f"[registre] poste « {identifiant} » créé — clé : {cle}", flush=True)


# ─── Session ───────────────────────────────────────────────────────

def ouvrir_session(identifiant: str, cle: str, ip: str | None) -> dict | None:
    poste = db.une_ligne(
        """SELECT id, identifiant, libelle, cle_empreinte, cle_sel
           FROM registre.poste WHERE identifiant = %s AND actif""", (identifiant,))
    if not poste:
        # On dérive quand même, pour que la réponse prenne le même temps
        # qu'un identifiant existant : sinon la durée trahit l'existence.
        _derive(cle, base64.b64encode(b"0" * 16).decode())
        return None
    if not secrets.compare_digest(_derive(cle, poste["cle_sel"]), poste["cle_empreinte"]):
        return None

    jti = secrets.token_urlsafe(24)
    expire = dt.datetime.now(dt.timezone.utc) + DUREE_SESSION
    db.interroger(
        """INSERT INTO registre.session (poste_id, jti, expire_le, ip_source)
           VALUES (%s, %s, %s, %s)""", (poste["id"], jti, expire, ip))
    db.interroger("UPDATE registre.poste SET derniere_session = NOW() WHERE id = %s",
                  (poste["id"],))

    jeton = jwt.encode({
        "sub": poste["identifiant"], "libelle": poste["libelle"],
        "jti": jti, "exp": expire,
    }, SECRET, algorithm="HS256")
    return {"jeton": jeton, "poste": poste["identifiant"],
            "libelle": poste["libelle"], "expire_le": expire.isoformat()}


def poste_courant(creds: HTTPAuthorizationCredentials = Depends(bearer)) -> dict:
    """Dépendance FastAPI : rend le poste authentifié, ou refuse.

    C'est cette valeur qui alimente le journal — plus un paramètre d'URL.
    """
    if creds is None:
        raise HTTPException(401, "Jeton de poste absent")
    try:
        charge = jwt.decode(creds.credentials, SECRET, algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Session expirée — reconnectez le poste") from None
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Jeton invalide") from None

    # La révocation permet de fermer une session sans changer la clé du
    # poste — un poste volé ne demande pas de réenrôler tous les autres.
    # Les droits sont relus avec la session, et non tirés du jeton : retirer
    # un droit à un poste vaut dès la requête suivante, sans attendre que
    # ses jetons expirent. Un poste désactivé perd l'accès de même.
    session = db.une_ligne(
        """SELECT s.revoquee, p.actif, p.droits_multiples
             FROM registre.session s JOIN registre.poste p ON p.id = s.poste_id
            WHERE s.jti = %s""", (charge.get("jti"),))
    if not session or session["revoquee"] or not session["actif"]:
        raise HTTPException(401, "Session révoquée")

    return {"identifiant": charge["sub"], "libelle": charge.get("libelle"),
            "droits": set(session["droits_multiples"] or [])}


def poste_enrolement(poste: dict = Depends(poste_courant)) -> dict:
    """Dépendance : un poste d'enrôlement — biométrie, déduplication, liste
    de toute la population, purge. Un poste de CONSULTATION ou de
    DECLARATION seuls — comme celui de la mairie — n'y a pas accès."""
    if "ENROLEMENT" not in poste["droits"]:
        raise HTTPException(403, "Ce poste n'a pas les droits d'enrôlement")
    return poste


def poste_avec(*capacites: str):
    """Dépendance paramétrée : exige au moins UNE des capacités données.

    `poste_enrolement("DECLARATION")` : la mairie déclare une naissance ;
    `poste_enrolement("CONSULTATION")` : elle lit une identité par UIN. Un
    poste d'enrôlement satisfait les deux — ENROLEMENT couvre tout.
    """
    def dependance(poste: dict = Depends(poste_courant)) -> dict:
        if "ENROLEMENT" in poste["droits"] or (poste["droits"] & set(capacites)):
            return poste
        raise HTTPException(403, f"Ce poste n'a aucun des droits requis : {', '.join(capacites)}")
    return dependance


# ─── Façade e-Signet : restriction par adresse ─────────────────────

def _autorisee(ip: str) -> bool:
    if not RESEAUX_ESIGNET:
        return True
    try:
        adresse = ipaddress.ip_address(ip)
    except ValueError:
        return False
    return any(adresse in ipaddress.ip_network(r, strict=False) for r in RESEAUX_ESIGNET)


def verifier_origine_esignet(requete: Request) -> None:
    """Restreint la façade aux adresses déclarées.

    C'est une atténuation, pas une authentification : une adresse se
    falsifie. Elle n'existe que parce que le greffon de MOSIP ne sait pas
    s'authentifier, et elle doit être remplacée en production par le
    greffon officiel, où le partenaire présente un certificat.
    """
    ip = requete.client.host if requete.client else ""
    if not _autorisee(ip):
        raise HTTPException(403, "Adresse non autorisée à joindre la façade d'identité")
