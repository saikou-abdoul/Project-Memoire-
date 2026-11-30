"""Registre national — service d'enrôlement.

Étapes 1 à 4 de l'étude : le squelette et la base, la capture du visage et
le contrôle de qualité, l'extraction du gabarit, puis la déduplication 1:N.
Reste l'anti-usurpation (étape 5) et le raccordement à e-Signet (étape 6).

Ce service est distinct de la plateforme du guichet, et c'est délibéré :
dans un déploiement réel, un registre national relève d'une autre autorité.
"""
import asyncio
import base64
import json
import os
import pathlib
import random
from contextlib import asynccontextmanager
from datetime import date

from fastapi import Depends, FastAPI, File, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from psycopg.errors import UniqueViolation
from pydantic import BaseModel, Field

import cv2
import numpy as np

import authentification as auth
import biometrie
import config
import db
import esignet
import gabarit
import portrait
import purge
import vivacite


@asynccontextmanager
async def cycle_de_vie(_: FastAPI):
    db.ouvrir()
    db.migrer()
    auth.amorcer()
    # La purge tourne aussi longtemps que le service : une rétention qui
    # dépend d'une intervention manuelle n'est pas une rétention.
    tache = asyncio.create_task(purge.boucle())
    yield
    tache.cancel()
    db.fermer()


app = FastAPI(
    title="Registre national",
    description="Enrôlement et identité — service souverain du Guichet Unique",
    version="0.1.0",
    lifespan=cycle_de_vie,
    docs_url="/docs",
)

# Le poste d'enrôlement peut être servi par le registre lui-même ou par
# l'interface React du guichet. Dans les deux cas, c'est le NAVIGATEUR qui
# parle au registre : l'image du visage ne transite jamais par les serveurs
# de la plateforme, qui n'ont aucune raison de la voir.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in os.getenv(
        "ORIGINES_AUTORISEES",
        "http://localhost:4000,http://localhost:5173,http://localhost:3000").split(",")],
    allow_credentials=False,
    # PUT : poser la filiation depuis le navigateur, à l'enrôlement.
    allow_methods=["GET", "POST", "PUT"],
    allow_headers=["*"],
)

B = config.BASE_URL

# Le poste d'enrôlement est servi par le registre lui-même, non par le
# guichet : un centre d'enrôlement relève du registre, et les images de
# visages n'ont aucune raison de transiter par la plateforme.
STATIQUE = pathlib.Path(__file__).resolve().parent.parent / "static"
if STATIQUE.exists():
    app.mount("/static", StaticFiles(directory=STATIQUE), name="static")


@app.get("/poste", include_in_schema=False)
def poste_enrolement():
    return FileResponse(STATIQUE / "poste.html")


# ─── Modèles d'échange ─────────────────────────────────────────────

class DemandeEnrolement(BaseModel):
    nom: str = Field(min_length=1, max_length=100)
    prenom: str = Field(min_length=1, max_length=100)
    date_naissance: date
    lieu_naissance: str | None = Field(default=None, max_length=150)
    sexe: str | None = Field(default=None, pattern="^[MF]$")
    telephone: str | None = Field(default=None, max_length=20)
    email: str | None = Field(default=None, max_length=150)


class OuvertureSession(BaseModel):
    identifiant: str = Field(min_length=1, max_length=60)
    cle: str = Field(min_length=8, max_length=200)


class Parent(BaseModel):
    """Un père, une mère ou un déclarant.

    Presque tout y est facultatif, et c'est délibéré : dans une population
    qui s'enrôle, un parent n'a souvent ni identifiant national, ni date de
    naissance connue. Exiger ces champs reviendrait à refuser un acte de
    naissance aux enfants dont les parents n'en ont pas eux-mêmes — soit
    exactement ceux que l'enrôlement doit atteindre.
    """
    role: str = Field(pattern="^(PERE|MERE|DECLARANT)$")
    nom: str = Field(min_length=1, max_length=100)
    prenom: str | None = Field(default=None, max_length=100)
    date_naissance: date | None = None
    nationalite: str | None = Field(default=None, max_length=60)
    profession: str | None = Field(default=None, max_length=100)
    numero_identification: str | None = Field(default=None, max_length=40)
    region: str | None = Field(default=None, max_length=100)
    prefecture: str | None = Field(default=None, max_length=100)
    sous_prefecture: str | None = Field(default=None, max_length=100)
    quartier: str | None = Field(default=None, max_length=100)
    secteur: str | None = Field(default=None, max_length=60)
    lien_parente: str | None = Field(default=None, max_length=60)


class Filiation(BaseModel):
    """L'acte de naissance d'un individu : son lieu détaillé et ses parents."""
    heure_naissance: str | None = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    region_naissance: str | None = Field(default=None, max_length=100)
    prefecture_naissance: str | None = Field(default=None, max_length=100)
    sous_prefecture_naissance: str | None = Field(default=None, max_length=100)
    numero_acte: str | None = Field(default=None, max_length=40)
    acte_dresse_le: date | None = None
    officier_etat_civil: str | None = Field(default=None, max_length=150)
    parents: list[Parent] = Field(default_factory=list, max_length=3)


class Temoin(BaseModel):
    nom: str = Field(min_length=1, max_length=100)
    prenom: str | None = Field(default=None, max_length=100)


class Mariage(BaseModel):
    """L'union de deux identités déjà enrôlées. Le registre revalide tout —
    âge, parenté, statut matrimonial — il ne se fie pas aux contrôles déjà
    faits à la mairie : c'est lui qui a le dernier mot, pas elle."""
    epoux_uin: str = Field(pattern=r"^\d{10,20}$")
    epouse_uin: str = Field(pattern=r"^\d{10,20}$")
    date_mariage: date
    lieu_mariage: str | None = Field(default=None, max_length=150)
    region_mariage: str | None = Field(default=None, max_length=100)
    prefecture_mariage: str | None = Field(default=None, max_length=100)
    sous_prefecture_mariage: str | None = Field(default=None, max_length=100)
    regime: str = Field(pattern="^(MONOGAME|POLYGAME)$")
    # Recueilli déclarativement à la mairie (case à cocher) : le registre ne
    # vérifie aucune pièce, il exige seulement que la case ait été cochée
    # quand elle est requise.
    consentement_polygame: bool = False
    temoin_epoux: Temoin | None = None
    temoin_epouse: Temoin | None = None
    numero_acte: str = Field(min_length=1, max_length=40)
    officier_etat_civil: str = Field(min_length=1, max_length=150)


class Deces(BaseModel):
    """Les circonstances d'un décès — rien d'autre : ni cause détaillée, ni
    mention médicale, qui n'ont pas leur place dans un acte d'état civil."""
    date_deces: date
    heure_deces: str | None = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    lieu_deces: str = Field(min_length=1, max_length=150)


class TrancherLitige(BaseModel):
    decision: str = Field(pattern="^(NOUVEAU|DOUBLON)$")
    agent: str = Field(min_length=1, max_length=150)


# ─── Attribution de l'UIN ──────────────────────────────────────────

def _uin_libre() -> str:
    """Tire un identifiant de 14 chiffres non encore attribué.

    Le tirage aléatoire ne porte aucune information — ni date, ni lieu, ni
    rang d'enrôlement. Un identifiant qui se décode est un identifiant qui
    renseigne sur son porteur.
    """
    for _ in range(50):
        uin = "".join(str(random.randint(0, 9)) for _ in range(14))
        if not db.une_ligne("SELECT 1 FROM etat_civil.individu WHERE uin = %s", (uin,)):
            return uin
    raise HTTPException(500, "Impossible d'attribuer un identifiant libre")


def _age(naissance: date | None) -> int | None:
    """Âge en années révolues à la date du jour — None si la naissance est
    inconnue, ce qui compte comme « pas prouvé majeur », pas comme majeur."""
    if not naissance:
        return None
    aujourdhui = date.today()
    age = aujourdhui.year - naissance.year
    if (aujourdhui.month, aujourdhui.day) < (naissance.month, naissance.day):
        age -= 1
    return age


# ─── Points d'entrée ───────────────────────────────────────────────

@app.get("/health")
def sante():
    try:
        db.une_ligne("SELECT 1 AS ok")
        base = "up"
    except Exception as err:                       # noqa: BLE001
        return JSONResponse(status_code=503,
                            content={"statut": "degrade", "base": str(err)[:120]})
    return {
        "statut": "up",
        "service": "registre-national",
        "version": app.version,
        "base": base,
        "biometrie": {
            "modalite": config.MODALITE,
            "anti_usurpation": config.ANTI_USURPATION,
            "detection": True,            # étape 2
            "gabarit": gabarit.disponible(),
            "modele_gabarit": gabarit.NOM_MODELE,
        },
    }


@app.post(f"{B}/session")
def ouvrir_session(demande: OuvertureSession, requete: Request):
    """Un poste échange sa clé contre un jeton de courte durée."""
    ip = requete.client.host if requete.client else None
    session = auth.ouvrir_session(demande.identifiant, demande.cle, ip)
    if not session:
        # Message identique que l'identifiant existe ou non : distinguer
        # les deux permettrait d'énumérer les postes.
        raise HTTPException(401, "Identifiant ou clé incorrects")
    db.journaliser("SESSION_OUVERTE", None,
                   {"poste": demande.identifiant}, acteur=demande.identifiant, ip=ip)
    return session


@app.post(f"{B}/individus", status_code=201)
def creer_individu(demande: DemandeEnrolement, requete: Request,
                   poste: dict = Depends(auth.poste_avec("DECLARATION"))):
    """Ouvre un dossier — d'enrôlement biométrique, ou de déclaration de
    naissance (lot 8) : les deux commencent de la même façon, par une
    identité civile sans preuve encore attachée.

    Aucun UIN n'est attribué à ce stade. Pour un enrôlement, il se mérite
    après la déduplication biométrique. Pour une déclaration de naissance,
    il n'y a pas de biométrie à attendre — un nouveau-né n'en a pas — et le
    dossier reste EN_COURS jusqu'à ce que l'enfant soit un jour enrôlé,
    des années plus tard : l'acte que la mairie dresse ne dépend pas de
    cette échéance.
    """
    ligne = db.une_ligne(
        """INSERT INTO etat_civil.individu
             (nom, prenom, date_naissance, lieu_naissance, sexe, telephone, email)
           VALUES (%s, %s, %s, %s, %s, %s, %s)
           RETURNING id, statut, created_at""",
        (demande.nom, demande.prenom, demande.date_naissance, demande.lieu_naissance,
         demande.sexe, demande.telephone, demande.email),
    )
    db.journaliser("DOSSIER_OUVERT", ligne["id"],
                   {"nom": demande.nom, "prenom": demande.prenom},
                   acteur=poste["identifiant"],
                   ip=requete.client.host if requete.client else None)
    return {"id": str(ligne["id"]), "statut": ligne["statut"], "uin": None}


@app.get(f"{B}/identite/{{uin}}")
def identite_par_uin(uin: str, requete: Request,
                     poste: dict = Depends(auth.poste_avec("ENROLEMENT", "CONSULTATION"))):
    """Rend l'identité civile attachée à un identifiant national.

    Réservé aux services qui connaissent déjà l'UIN parce que le citoyen
    le leur a présenté — le parcours de connexion directe par code à usage
    unique, notamment. Un service qui passe par e-Signet n'en a pas besoin
    et ne doit pas l'utiliser : il reçoit un pseudonyme, et c'est le but.

    Chaque consultation est journalisée avec son demandeur : savoir qui a
    interrogé le registre, et sur qui, fait partie de la traçabilité.
    """
    ligne = db.une_ligne(
        """SELECT id, uin, nom, prenom, date_naissance, lieu_naissance, sexe,
                  telephone, email, enrole_le, portrait, portrait_maj_le,
                  heure_naissance, region_naissance, prefecture_naissance,
                  sous_prefecture_naissance, numero_acte, acte_dresse_le,
                  officier_etat_civil, statut, date_deces, heure_deces, lieu_deces
           FROM etat_civil.individu WHERE uin = %s AND statut IN ('ENROLE', 'DECEDE')""",
        (uin,))
    if not ligne:
        raise HTTPException(404, "Aucun citoyen enrôlé sous cet identifiant")

    # Le portrait part encodé, comme les autres attributs d'état civil : le
    # demandeur connaît déjà l'identifiant que le citoyen lui a présenté, et
    # une attestation d'identité sans visage n'aide personne à vérifier
    # qu'elle appartient bien à qui la présente.
    vignette = ligne.pop("portrait", None)
    ligne["portrait"] = (
        "data:image/jpeg;base64," + base64.b64encode(bytes(vignette)).decode()
        if vignette else None)

    # La filiation part avec l'identité : c'est elle qui permet au guichet
    # de délivrer un acte de naissance et non un simple extrait. Le
    # demandeur connaît déjà l'identifiant que le citoyen lui a présenté.
    ligne["filiation"] = db.interroger(
        """SELECT role, nom, prenom, date_naissance, nationalite, profession,
                  numero_identification, region, prefecture, sous_prefecture,
                  quartier, secteur, lien_parente
             FROM etat_civil.filiation WHERE individu_id = %s
            ORDER BY CASE role WHEN 'PERE' THEN 1 WHEN 'MERE' THEN 2 ELSE 3 END""",
        (ligne["id"],))

    # Le statut matrimonial part avec l'identité, pour le même motif que la
    # filiation : c'est ce qui permet à la mairie de contrôler les
    # conditions d'un mariage (Code civil) sans un second aller-retour.
    ligne["mariages_actifs"] = len(db.interroger(
        """SELECT id FROM etat_civil.mariage
            WHERE (epoux_id = %s OR epouse_id = %s) AND statut = 'ACTIF'""",
        (ligne["id"], ligne["id"])))

    db.journaliser("CONSULTATION_IDENTITE", ligne["id"],
                   {"uin": uin, "demandeur": poste["identifiant"],
                    "portrait_transmis": bool(vignette),
                    "filiation_transmise": len(ligne["filiation"])},
                   acteur=poste["identifiant"],
                   ip=requete.client.host if requete.client else None)
    return ligne


@app.put(f"{B}/individus/{{individu_id}}/filiation")
def poser_filiation(individu_id: str, demande: Filiation, requete: Request,
                    poste: dict = Depends(auth.poste_avec("DECLARATION"))):
    """Enregistre la filiation et le lieu de naissance détaillé.

    C'est ce qui distingue un acte de naissance d'un extrait d'identité :
    sans père, mère et déclarant, le document dit plus que la donnée ne
    permet. Le remplacement est complet — reposer la filiation efface la
    précédente plutôt que de l'accumuler, car un individu n'a qu'un père.
    """
    individu = db.une_ligne(
        "SELECT id FROM etat_civil.individu WHERE id = %s", (individu_id,))
    if not individu:
        raise HTTPException(404, "Dossier introuvable")

    db.interroger(
        """UPDATE etat_civil.individu
              SET heure_naissance = COALESCE(%s, heure_naissance),
                  region_naissance = COALESCE(%s, region_naissance),
                  prefecture_naissance = COALESCE(%s, prefecture_naissance),
                  sous_prefecture_naissance = COALESCE(%s, sous_prefecture_naissance),
                  numero_acte = COALESCE(%s, numero_acte),
                  acte_dresse_le = COALESCE(%s, acte_dresse_le),
                  officier_etat_civil = COALESCE(%s, officier_etat_civil),
                  -- Le lieu libre suit la sous-préfecture, seule source de
                  -- vérité. Les laisser diverger produisait un acte qui se
                  -- contredisait : « né à SABADOU-BARANAMA » sous un bandeau
                  -- annonçant Conakry.
                  lieu_naissance = COALESCE(%s, sous_prefecture_naissance, lieu_naissance),
                  updated_at = NOW()
            WHERE id = %s""",
        (demande.heure_naissance, demande.region_naissance,
         demande.prefecture_naissance, demande.sous_prefecture_naissance,
         demande.numero_acte, demande.acte_dresse_le,
         demande.officier_etat_civil,
         demande.sous_prefecture_naissance, individu_id))

    for parent in demande.parents:
        db.interroger(
            """INSERT INTO etat_civil.filiation
                 (individu_id, role, nom, prenom, date_naissance, nationalite,
                  profession, numero_identification, region, prefecture,
                  sous_prefecture, quartier, secteur, lien_parente)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
               ON CONFLICT (individu_id, role) DO UPDATE SET
                 nom = EXCLUDED.nom, prenom = EXCLUDED.prenom,
                 date_naissance = EXCLUDED.date_naissance,
                 nationalite = EXCLUDED.nationalite,
                 profession = EXCLUDED.profession,
                 numero_identification = EXCLUDED.numero_identification,
                 region = EXCLUDED.region, prefecture = EXCLUDED.prefecture,
                 sous_prefecture = EXCLUDED.sous_prefecture,
                 quartier = EXCLUDED.quartier, secteur = EXCLUDED.secteur,
                 lien_parente = EXCLUDED.lien_parente,
                 updated_at = NOW()""",
            (individu_id, parent.role, parent.nom, parent.prenom,
             parent.date_naissance, parent.nationalite, parent.profession,
             parent.numero_identification, parent.region, parent.prefecture,
             parent.sous_prefecture, parent.quartier, parent.secteur,
             parent.lien_parente))

    db.journaliser("FILIATION_POSEE", individu_id,
                   {"roles": [p.role for p in demande.parents]},
                   acteur=poste["identifiant"],
                   ip=requete.client.host if requete.client else None)

    return {"filiation_posee": True, "roles": [p.role for p in demande.parents]}


@app.put(f"{B}/individus/{{individu_id}}/deces")
def declarer_deces(individu_id: str, demande: Deces, requete: Request,
                   poste: dict = Depends(auth.poste_avec("DECES"))):
    """Clôture une identité par un décès — ne la supprime pas, ne la modifie
    pas : elle garde son nom, sa filiation, son UIN s'il en avait un. Seul
    le statut change, et devient terminal — un individu DECEDE ne repasse
    plus ENROLE.

    Refuse un individu déjà décédé : un second acte de décès sur la même
    personne serait une déclaration en doublon, pas une correction (qui
    passerait par un autre canal, hors du périmètre de ce prototype).
    """
    ligne = db.une_ligne(
        "SELECT id, statut FROM etat_civil.individu WHERE id = %s", (individu_id,))
    if not ligne:
        raise HTTPException(404, "Dossier introuvable")
    if ligne["statut"] == "DECEDE":
        raise HTTPException(409, "Cette personne est déjà déclarée décédée")
    if ligne["statut"] != "ENROLE":
        raise HTTPException(409, "Seule une personne enrôlée peut être déclarée décédée")

    db.interroger(
        """UPDATE etat_civil.individu
              SET statut = 'DECEDE', date_deces = %s, heure_deces = %s, lieu_deces = %s,
                  updated_at = NOW()
            WHERE id = %s""",
        (demande.date_deces, demande.heure_deces, demande.lieu_deces, individu_id))

    db.journaliser("DECES_DECLARE", individu_id,
                   {"date_deces": str(demande.date_deces), "lieu_deces": demande.lieu_deces},
                   acteur=poste["identifiant"],
                   ip=requete.client.host if requete.client else None)

    return {"deces_declare": True}


@app.post(f"{B}/mariages", status_code=201)
def creer_mariage(demande: Mariage, requete: Request,
                  poste: dict = Depends(auth.poste_avec("MARIAGE"))):
    """Enregistre l'union de deux identités déjà enrôlées.

    Ne touche à aucune des deux identités — ni l'époux ni l'épouse ne
    changent de statut, seule une ligne apparaît dans `etat_civil.mariage`.
    C'est ce qui distingue le mariage de la naissance (crée une identité)
    et du décès (clôt une identité) : ici, les deux identités existaient
    déjà et continuent d'exister, inchangées, après l'opération.

    Revalide tout côté serveur — âge, lien de parenté, statut matrimonial —
    comme pour le décès : la mairie a pu déjà contrôler ces conditions
    (Code civil), mais le registre ne lui fait pas confiance. C'est lui qui
    a le dernier mot, pas elle.
    """
    if demande.epoux_uin == demande.epouse_uin:
        raise HTTPException(409, "L'époux et l'épouse ne peuvent être la même personne")

    epoux = db.une_ligne(
        """SELECT id, date_naissance FROM etat_civil.individu
           WHERE uin = %s AND statut = 'ENROLE'""", (demande.epoux_uin,))
    if not epoux:
        raise HTTPException(404, "L'époux n'est pas enrôlé sous cet identifiant")

    epouse = db.une_ligne(
        """SELECT id, date_naissance FROM etat_civil.individu
           WHERE uin = %s AND statut = 'ENROLE'""", (demande.epouse_uin,))
    if not epouse:
        raise HTTPException(404, "L'épouse n'est pas enrôlée sous cet identifiant")

    if (_age(epoux["date_naissance"]) or 0) < 18:
        raise HTTPException(409, "L'époux n'a pas l'âge matrimonial légal (18 ans, Code civil)")
    if (_age(epouse["date_naissance"]) or 0) < 18:
        raise HTTPException(409, "L'épouse n'a pas l'âge matrimonial légal (18 ans, Code civil)")

    # Lien de parenté : direct (l'un est père ou mère de l'autre) ou par un
    # parent commun (frère ou sœur) — le Code civil interdit les deux, et
    # le registre est le seul endroit où la filiation des deux côtés est
    # réunie pour pouvoir le vérifier.
    filiation_epoux = db.interroger(
        """SELECT role, numero_identification FROM etat_civil.filiation
           WHERE individu_id = %s""", (epoux["id"],))
    filiation_epouse = db.interroger(
        """SELECT role, numero_identification FROM etat_civil.filiation
           WHERE individu_id = %s""", (epouse["id"],))
    parents_epoux = {f["numero_identification"] for f in filiation_epoux
                      if f["role"] in ("PERE", "MERE") and f["numero_identification"]}
    parents_epouse = {f["numero_identification"] for f in filiation_epouse
                       if f["role"] in ("PERE", "MERE") and f["numero_identification"]}

    if demande.epouse_uin in parents_epoux or demande.epoux_uin in parents_epouse:
        raise HTTPException(409, "Lien de parenté directe entre les deux identités — mariage interdit")
    if parents_epoux & parents_epouse:
        raise HTTPException(409, "Parent commun entre les deux identités — mariage interdit")

    # Statut matrimonial : l'épouse ne peut avoir qu'un mariage actif, quel
    # que soit le régime choisi par l'époux — contrainte posée aussi en
    # base (index unique), mais vérifiée ici d'abord pour un message clair.
    if db.une_ligne(
            "SELECT 1 FROM etat_civil.mariage WHERE epouse_id = %s AND statut = 'ACTIF'",
            (epouse["id"],)):
        raise HTTPException(409, "L'épouse est déjà mariée")

    mariages_epoux = len(db.interroger(
        "SELECT id FROM etat_civil.mariage WHERE epoux_id = %s AND statut = 'ACTIF'",
        (epoux["id"],)))
    if demande.regime == "MONOGAME" and mariages_epoux > 0:
        raise HTTPException(
            409, "L'époux est déjà marié — un nouveau mariage suppose le régime polygame")
    if demande.regime == "POLYGAME":
        if mariages_epoux >= 4:
            raise HTTPException(409, "L'époux a atteint le maximum de quatre épouses (Code civil)")
        if mariages_epoux > 0 and not demande.consentement_polygame:
            raise HTTPException(
                409, "Le consentement de la ou des épouse(s) actuelle(s) est requis")

    try:
        ligne = db.une_ligne(
            """INSERT INTO etat_civil.mariage
                 (epoux_id, epouse_id, date_mariage, lieu_mariage, region_mariage,
                  prefecture_mariage, sous_prefecture_mariage, regime, temoin_epoux,
                  temoin_epouse, numero_acte, officier_etat_civil)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
               RETURNING id""",
            (epoux["id"], epouse["id"], demande.date_mariage, demande.lieu_mariage,
             demande.region_mariage, demande.prefecture_mariage,
             demande.sous_prefecture_mariage, demande.regime,
             json.dumps(demande.temoin_epoux.model_dump()) if demande.temoin_epoux else None,
             json.dumps(demande.temoin_epouse.model_dump()) if demande.temoin_epouse else None,
             demande.numero_acte, demande.officier_etat_civil))
    except UniqueViolation:
        # Une autre déclaration a marié la même épouse entre notre lecture
        # et notre écriture — l'index unique en base a tranché, pas nous.
        raise HTTPException(409, "L'épouse vient d'être mariée par une autre déclaration") from None

    detail = {"epoux_uin": demande.epoux_uin, "epouse_uin": demande.epouse_uin,
               "regime": demande.regime, "numero_acte": demande.numero_acte}
    db.journaliser("MARIAGE_ENREGISTRE", epoux["id"], detail, acteur=poste["identifiant"],
                   ip=requete.client.host if requete.client else None)
    db.journaliser("MARIAGE_ENREGISTRE", epouse["id"], detail, acteur=poste["identifiant"],
                   ip=requete.client.host if requete.client else None)

    return {"mariage_enregistre": True, "id": str(ligne["id"])}


@app.get(f"{B}/individus/{{individu_id}}/filiation")
def lire_filiation(individu_id: str, poste: dict = Depends(auth.poste_enrolement)):
    """La filiation d'un individu, telle qu'elle figurera sur son acte."""
    return db.interroger(
        """SELECT role, nom, prenom, date_naissance, nationalite, profession,
                  numero_identification, region, prefecture, sous_prefecture,
                  quartier, secteur, lien_parente
             FROM etat_civil.filiation WHERE individu_id = %s
            ORDER BY CASE role WHEN 'PERE' THEN 1 WHEN 'MERE' THEN 2 ELSE 3 END""",
        (individu_id,))


@app.get(f"{B}/individus")
def lister_individus(statut: str | None = None, limite: int = 50,
                     poste: dict = Depends(auth.poste_enrolement)):
    if statut:
        return db.interroger(
            """SELECT id, uin, nom, prenom, statut, enrole_le FROM etat_civil.individu
               WHERE statut = %s ORDER BY created_at DESC LIMIT %s""",
            (statut, limite))
    return db.interroger(
        """SELECT id, uin, nom, prenom, statut, enrole_le FROM etat_civil.individu
           ORDER BY created_at DESC LIMIT %s""", (limite,))


@app.get(f"{B}/individus/{{individu_id}}")
def consulter_individu(individu_id: str, requete: Request,
                       poste: dict = Depends(auth.poste_enrolement)):
    ligne = db.une_ligne(
        "SELECT * FROM etat_civil.individu WHERE id = %s", (individu_id,))
    if not ligne:
        raise HTTPException(404, "Dossier introuvable")
    db.journaliser("LECTURE", individu_id, acteur=poste["identifiant"],
                   ip=requete.client.host if requete.client else None)
    return ligne


@app.get(f"{B}/individus/{{individu_id}}/journal")
def journal_individu(individu_id: str, poste: dict = Depends(auth.poste_enrolement)):
    """Le journal est consultable : une traçabilité opaque ne protège personne."""
    return db.interroger(
        """SELECT operation, detail, acteur, created_at FROM biometrie.journal
           WHERE individu_id = %s ORDER BY created_at DESC LIMIT 200""",
        (individu_id,))


@app.get(f"{B}/litiges")
def lister_litiges(poste: dict = Depends(auth.poste_enrolement)):
    """Les rapprochements tombés dans la zone intermédiaire.

    Ils attendent qu'un agent tranche — ce que MOSIP appelle l'adjudication
    manuelle, et qu'il laisse explicitement à l'implémenteur.
    """
    return db.interroger(
        """SELECT d.id, d.score, d.seuil_bas, d.seuil_haut, d.created_at,
                  c.nom AS candidat_nom, c.prenom AS candidat_prenom, c.id AS candidat_id,
                  r.nom AS rapproche_nom, r.prenom AS rapproche_prenom, r.uin AS rapproche_uin
           FROM biometrie.deduplication d
           JOIN etat_civil.individu c ON c.id = d.individu_id
           LEFT JOIN etat_civil.individu r ON r.id = d.individu_rapproche
           WHERE d.decision = 'LITIGE' AND d.decision_agent IS NULL
           ORDER BY d.created_at""")


@app.post(f"{B}/litiges/{{dedup_id}}/trancher")
def trancher(dedup_id: str, verdict: TrancherLitige,
             poste: dict = Depends(auth.poste_enrolement)):
    """Un agent tranche un litige. Sa décision est inscrite, avec son nom."""
    litige = db.une_ligne(
        "SELECT * FROM biometrie.deduplication WHERE id = %s AND decision = 'LITIGE'",
        (dedup_id,))
    if not litige:
        raise HTTPException(404, "Litige introuvable ou déjà tranché")

    db.interroger(
        """UPDATE biometrie.deduplication
           SET decision_agent = %s, agent = %s, tranche_le = NOW() WHERE id = %s""",
        (verdict.decision, verdict.agent, dedup_id))

    individu_id = litige["individu_id"]
    if verdict.decision == "DOUBLON":
        db.interroger(
            """UPDATE etat_civil.individu
               SET statut = 'REJETE', motif_rejet = 'Doublon confirmé par un agent'
               WHERE id = %s""", (individu_id,))
        resultat = {"statut": "REJETE", "uin": None}
    else:
        uin = _uin_libre()
        db.interroger(
            """UPDATE etat_civil.individu
               SET statut = 'ENROLE', uin = %s, enrole_le = NOW() WHERE id = %s""",
            (uin, individu_id))
        resultat = {"statut": "ENROLE", "uin": uin}

    db.journaliser("LITIGE_TRANCHE", individu_id,
                   {"decision": verdict.decision, "score": float(litige["score"])},
                   acteur=verdict.agent)
    return resultat


# ─── Étape 4 : la déduplication ────────────────────────────────────

@app.post(f"{B}/individus/{{individu_id}}/dedupliquer")
def dedupliquer(individu_id: str, requete: Request, poste: dict = Depends(auth.poste_enrolement)):
    """Compare le candidat à tous les gabarits enregistrés, puis tranche.

    C'est la fonction qui donne son sens au registre : sans elle, une même
    personne peut obtenir deux identités, et l'unicité de l'identifiant
    national — le fondement de tout le dispositif — s'effondre.
    """
    individu = db.une_ligne(
        "SELECT id, statut, uin FROM etat_civil.individu WHERE id = %s", (individu_id,))
    if not individu:
        raise HTTPException(404, "Dossier introuvable")
    if individu["statut"] == "ENROLE":
        raise HTTPException(409, f"Déjà enrôlé sous l'identifiant {individu['uin']}")

    candidat = db.une_ligne(
        """SELECT id, modele, modalite, dimension, vecteur FROM biometrie.gabarit
           WHERE individu_id = %s AND actif ORDER BY created_at DESC LIMIT 1""",
        (individu_id,))
    if not candidat:
        raise HTTPException(409, "Aucun gabarit — extraction préalable requise")

    # On ne compare qu'à des gabarits du même modèle et de la même modalité.
    # Le filtre est dans la requête, et la comparaison le revérifie : une
    # garantie qui ne tient qu'à une clause SQL se perd au premier refactor.
    references = db.interroger(
        """SELECT g.id, g.individu_id, g.modele, g.modalite, g.vecteur,
                  i.nom, i.prenom, i.uin, i.statut
           FROM biometrie.gabarit g JOIN etat_civil.individu i ON i.id = g.individu_id
           WHERE g.actif AND g.individu_id <> %s
             AND g.modele = %s AND g.modalite = %s
             AND i.statut IN ('ENROLE', 'EN_COURS', 'LITIGE')""",
        (individu_id, candidat["modele"], candidat["modalite"]))

    # Les gabarits d'un autre modèle sont signalés, jamais comparés en douce.
    autres = db.une_ligne(
        """SELECT count(*) AS n FROM biometrie.gabarit
           WHERE actif AND individu_id <> %s AND modele <> %s""",
        (individu_id, candidat["modele"]))

    rapprochements = []
    for ref in references:
        try:
            d = gabarit.comparer(ref, candidat)
        except gabarit.ModelesIncompatibles as err:
            # Ne devrait pas arriver vu le filtre : si cela arrive, c'est un
            # défaut, et il doit s'entendre.
            raise HTTPException(500, f"Comparaison impossible : {err}") from err
        rapprochements.append({"individu_id": str(ref["individu_id"]),
                               "nom": ref["nom"], "prenom": ref["prenom"],
                               "uin": ref["uin"], "distance": round(d, 4)})
    rapprochements.sort(key=lambda r: r["distance"])

    meilleur = rapprochements[0] if rapprochements else None
    distance = meilleur["distance"] if meilleur else 2.0
    decision = gabarit.decider(distance, config.SEUIL_DOUBLON, config.SEUIL_NOUVEAU)

    db.interroger(
        """INSERT INTO biometrie.deduplication
             (individu_id, individu_rapproche, score, seuil_bas, seuil_haut, decision)
           VALUES (%s, %s, %s, %s, %s, %s)""",
        (individu_id, meilleur["individu_id"] if meilleur else None, distance,
         config.SEUIL_NOUVEAU, config.SEUIL_DOUBLON, decision))

    if decision == "NOUVEAU":
        uin = _uin_libre()
        db.interroger(
            """UPDATE etat_civil.individu
               SET statut = 'ENROLE', uin = %s, enrole_le = NOW() WHERE id = %s""",
            (uin, individu_id))
        resultat = {"statut": "ENROLE", "uin": uin}
    elif decision == "DOUBLON":
        db.interroger(
            """UPDATE etat_civil.individu SET statut = 'REJETE',
               motif_rejet = %s WHERE id = %s""",
            (f"Doublon de {meilleur['prenom']} {meilleur['nom']} "
             f"(distance {distance})", individu_id))
        resultat = {"statut": "REJETE", "uin": None}
    else:
        db.interroger("UPDATE etat_civil.individu SET statut = 'LITIGE' WHERE id = %s",
                      (individu_id,))
        resultat = {"statut": "LITIGE", "uin": None}

    db.journaliser("COMPARAISON_1N", individu_id,
                   {"compares": len(references), "distance": distance,
                    "decision": decision, "modele": candidat["modele"],
                    "gabarits_autre_modele_ignores": autres["n"]},
                   acteur=poste["identifiant"], ip=requete.client.host if requete.client else None)

    return {
        "decision": decision, **resultat,
        "distance": distance,
        "rapproche": meilleur,
        "compares": len(references),
        "gabarits_autre_modele_ignores": autres["n"],
        "seuils": {"doublon": config.SEUIL_DOUBLON, "nouveau": config.SEUIL_NOUVEAU},
        "candidats": rapprochements[:5],
    }


@app.get(f"{B}/images-en-attente")
def images_en_attente(poste: dict = Depends(auth.poste_enrolement)):
    """Les images encore conservées, avec leur âge.

    C'est la mesure à surveiller : elle doit rester basse. Une valeur qui
    monte signale des enrôlements abandonnés, donc des photographies qui
    dorment en attendant la purge.
    """
    lignes = purge.en_attente()
    return {"retention_minutes": purge.RETENTION_MIN,
            "intervalle_secondes": purge.INTERVALLE_S,
            "en_attente": len(lignes), "captures": lignes}


@app.post(f"{B}/purger")
def declencher_purge(poste: dict = Depends(auth.poste_enrolement),
                     retention_min: int | None = None):
    """Déclenche la purge sans attendre le prochain passage."""
    n = purge.purger(retention_min)
    return {"effacees": n,
            "retention_minutes": retention_min if retention_min is not None
                                 else purge.RETENTION_MIN}


@app.get(f"{B}/etalonnage")
def etalonnage(poste: dict = Depends(auth.poste_enrolement)):
    """Toutes les distances deux à deux, pour régler les seuils par mesure.

    L'étude le demande explicitement : les seuils doivent être établis en
    mesurant, non en recopiant une valeur trouvée dans une documentation.
    Ce point d'entrée fournit la matière de cette mesure.
    """
    lignes = db.interroger(
        """SELECT g.individu_id, g.modele, g.modalite, g.vecteur, i.nom, i.prenom
           FROM biometrie.gabarit g JOIN etat_civil.individu i ON i.id = g.individu_id
           WHERE g.actif ORDER BY g.created_at""")
    paires, distances = [], []
    for i in range(len(lignes)):
        for j in range(i + 1, len(lignes)):
            a, b = lignes[i], lignes[j]
            if a["modele"] != b["modele"] or a["modalite"] != b["modalite"]:
                continue
            d = round(gabarit.comparer(a, b), 4)
            distances.append(d)
            paires.append({"a": f"{a['prenom']} {a['nom']}",
                           "b": f"{b['prenom']} {b['nom']}",
                           "meme_dossier": str(a["individu_id"]) == str(b["individu_id"]),
                           "distance": d})
    paires.sort(key=lambda p: p["distance"])
    return {
        "gabarits": len(lignes),
        "paires_comparables": len(paires),
        "distance_min": min(distances) if distances else None,
        "distance_max": max(distances) if distances else None,
        "seuils_actuels": {"doublon": config.SEUIL_DOUBLON,
                           "nouveau": config.SEUIL_NOUVEAU},
        "paires": paires,
    }


@app.post(f"{B}/individus/{{individu_id}}/gabarit")
def extraire_gabarit(individu_id: str, requete: Request, poste: dict = Depends(auth.poste_enrolement)):
    """Extrait le gabarit de la dernière capture acceptée, puis efface l'image.

    L'effacement fait partie de l'opération, il n'est pas différé : un
    gabarit ne permet pas de reconstituer un visage exploitable, une
    photographie si. C'est l'application du principe de minimisation.
    """
    if not gabarit.disponible():
        raise HTTPException(503, "Modèle d'extraction absent du conteneur")

    capture = db.une_ligne(
        """SELECT id, image_transitoire, detecteur FROM biometrie.capture
           WHERE individu_id = %s AND verdict = 'ACCEPTEE'
             AND image_transitoire IS NOT NULL
           ORDER BY created_at DESC LIMIT 1""", (individu_id,))
    if not capture:
        raise HTTPException(409, "Aucune capture acceptée en attente d'extraction")

    octets = bytes(capture["image_transitoire"])
    image = cv2.imdecode(np.frombuffer(octets, np.uint8), cv2.IMREAD_COLOR)
    lignes, detecteur = biometrie.detecter(image)
    if len(lignes) != 1:
        raise HTTPException(422, f"{len(lignes)} visages à l'extraction — un seul est attendu")

    try:
        vecteur = gabarit.extraire(image, lignes[0], detecteur)
    except Exception as err:                              # noqa: BLE001
        raise HTTPException(422, f"Extraction impossible : {err}") from err

    ligne = db.une_ligne(
        """INSERT INTO biometrie.gabarit
             (individu_id, capture_id, modalite, modele, dimension, vecteur, score_qualite)
           VALUES (%s, %s, %s, %s, %s, %s,
                   (SELECT score_qualite FROM biometrie.capture WHERE id = %s))
           RETURNING id, created_at""",
        (individu_id, capture["id"], config.MODALITE, gabarit.NOM_MODELE,
         gabarit.DIMENSION, gabarit.vers_octets(vecteur), capture["id"]))

    # Le portrait est dérivé AVANT l'effacement — c'est la dernière occasion,
    # l'image n'existera plus après. Il est recadré et réduit : ce n'est pas
    # la capture qu'on garde, c'est la photographie d'un document d'identité,
    # que sa taille rend impropre à une reconnaissance automatique fine.
    vignette = portrait.derive(image, lignes[0])
    if vignette:
        db.interroger(
            """UPDATE etat_civil.individu
                  SET portrait = %s, portrait_maj_le = NOW(), updated_at = NOW()
                WHERE id = %s""", (vignette, individu_id))

    # L'image disparaît ici. La colonne garde la trace de la date d'effacement :
    # pouvoir prouver qu'une donnée a été effacée fait partie de la traçabilité.
    db.interroger(
        """UPDATE biometrie.capture
              SET image_transitoire = NULL, image_effacee_le = NOW(),
                  image_effacee_motif = 'EXTRACTION'
            WHERE id = %s""", (capture["id"],))

    db.journaliser("EXTRACTION", individu_id,
                   {"modele": gabarit.NOM_MODELE, "dimension": gabarit.DIMENSION,
                    "detecteur": detecteur, "image_effacee": True,
                    "portrait_pose": bool(vignette),
                    "portrait_octets": len(vignette) if vignette else 0},
                   acteur=poste["identifiant"], ip=requete.client.host if requete.client else None)

    return {
        "gabarit_id": str(ligne["id"]),
        "modele": gabarit.NOM_MODELE,
        "dimension": gabarit.DIMENSION,
        "detecteur": detecteur,
        "image_effacee": True,
        "portrait_pose": bool(vignette),
    }


@app.post(f"{B}/individus/{{individu_id}}/portrait")
def poser_portrait(individu_id: str, requete: Request,
                   poste: dict = Depends(auth.poste_enrolement)):
    """Pose ou remplace le portrait depuis la dernière capture acceptée.

    L'extraction du gabarit pose déjà le portrait. Ce point d'entrée sert
    aux dossiers enrôlés avant qu'il existe — leur capture ayant été
    effacée, il faut en reprendre une — et au cas ordinaire d'un portrait
    à refaire : un visage change, et une photographie d'identité se
    renouvelle sans qu'on redéduplique la personne.
    """
    capture = db.une_ligne(
        """SELECT id, image_transitoire FROM biometrie.capture
           WHERE individu_id = %s AND verdict = 'ACCEPTEE'
             AND image_transitoire IS NOT NULL
           ORDER BY created_at DESC LIMIT 1""", (individu_id,))
    if not capture:
        raise HTTPException(409, "Aucune capture acceptée disponible — "
                                 "reprenez une photographie au poste")

    octets = bytes(capture["image_transitoire"])
    image = cv2.imdecode(np.frombuffer(octets, np.uint8), cv2.IMREAD_COLOR)
    lignes, detecteur = biometrie.detecter(image)
    if len(lignes) != 1:
        raise HTTPException(422, f"{len(lignes)} visages — un seul est attendu")

    vignette = portrait.derive(image, lignes[0])
    if not vignette:
        raise HTTPException(422, "Cadrage du portrait impossible")

    db.interroger(
        """UPDATE etat_civil.individu
              SET portrait = %s, portrait_maj_le = NOW(), updated_at = NOW()
            WHERE id = %s""", (vignette, individu_id))

    # La capture ayant servi au portrait est effacée comme les autres : la
    # garder « au cas où » recréerait exactement ce que la purge évite.
    db.interroger(
        """UPDATE biometrie.capture
              SET image_transitoire = NULL, image_effacee_le = NOW(),
                  image_effacee_motif = 'EXTRACTION'
            WHERE id = %s""", (capture["id"],))

    db.journaliser("PORTRAIT_POSE", individu_id,
                   {"detecteur": detecteur, "octets": len(vignette)},
                   acteur=poste["identifiant"],
                   ip=requete.client.host if requete.client else None)

    return {"portrait_pose": True, "octets": len(vignette), "detecteur": detecteur}


@app.get(f"{B}/individus/{{individu_id}}/portrait")
def lire_portrait(individu_id: str, poste: dict = Depends(auth.poste_enrolement)):
    """Le portrait d'un individu, en JPEG."""
    ligne = db.une_ligne(
        "SELECT portrait FROM etat_civil.individu WHERE id = %s", (individu_id,))
    if not ligne or not ligne["portrait"]:
        raise HTTPException(404, "Aucun portrait pour cet individu")
    return Response(content=bytes(ligne["portrait"]), media_type="image/jpeg")


@app.get(f"{B}/individus/{{individu_id}}/gabarits")
def lister_gabarits(individu_id: str, poste: dict = Depends(auth.poste_enrolement)):
    """Les gabarits d'un individu — sans les vecteurs, qui ne se publient pas."""
    return db.interroger(
        """SELECT id, modalite, modele, dimension, score_qualite, actif, created_at
           FROM biometrie.gabarit WHERE individu_id = %s ORDER BY created_at DESC""",
        (individu_id,))


@app.post(f"{B}/individus/{{individu_id}}/capture")
async def capturer(individu_id: str, requete: Request,
                   fichier: UploadFile = File(...),
                   poste: dict = Depends(auth.poste_enrolement)):
    """Capture un visage, mesure sa qualité, et rend un verdict motivé.

    La capture est enregistrée **même lorsqu'elle échoue** : c'est ce qui
    permet d'expliquer un refus à un citoyen, et de constater après coup
    qu'un poste d'enrôlement produit des images inexploitables.
    """
    individu = db.une_ligne(
        "SELECT id, statut FROM etat_civil.individu WHERE id = %s", (individu_id,))
    if not individu:
        raise HTTPException(404, "Dossier introuvable")
    if individu["statut"] not in ("EN_COURS", "LITIGE"):
        raise HTTPException(409, f"Dossier au statut « {individu['statut']} » — "
                                 "aucune capture n'est attendue")

    octets = await fichier.read()
    if not octets:
        raise HTTPException(400, "Fichier vide")

    resultat = biometrie.analyser(octets, config.SEUIL_QUALITE,
                                  anti_usurpation=config.ANTI_USURPATION)
    accepte = resultat.verdict == "ACCEPTEE"

    ligne = db.une_ligne(
        """INSERT INTO biometrie.capture
             (individu_id, modalite, score_qualite, verdict, motif, agent,
              largeur, hauteur, visages_detectes, detecteur, mesures,
              vivant, score_vivacite, image_transitoire)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
           RETURNING id, created_at""",
        (individu_id, config.MODALITE, resultat.score, resultat.verdict,
         resultat.motif, poste["identifiant"], resultat.largeur, resultat.hauteur,
         resultat.visages, resultat.detecteur, json.dumps(resultat.mesures),
         resultat.vivant, resultat.score_vivacite,
         # L'image n'est conservée que si elle sert : elle alimentera
         # l'extraction du gabarit, puis sera effacée.
         octets if accepte else None),
    )

    db.journaliser("CAPTURE", individu_id,
                   {"verdict": resultat.verdict, "score": resultat.score,
                    "detecteur": resultat.detecteur, "visages": resultat.visages,
                    "vivant": resultat.vivant,
                    "score_vivacite": resultat.score_vivacite},
                   acteur=poste["identifiant"],
                   ip=requete.client.host if requete.client else None)

    reponse = {"capture_id": str(ligne["id"]), **resultat.as_dict(),
               "seuil_qualite": config.SEUIL_QUALITE}
    if accepte:
        return reponse
    # 422 plutôt que 400 : la requête est bien formée, c'est l'échantillon
    # qui ne convient pas.
    return JSONResponse(status_code=422, content=reponse)


@app.get(f"{B}/vivacite/defi")
def defi_vivacite(poste: dict = Depends(auth.poste_enrolement)):
    """Tire au hasard le mouvement à demander au citoyen.

    Le tirage doit être fait par le serveur, juste avant la capture : un
    mouvement connu à l'avance se prépare, et une séquence enregistrée se
    rejoue.
    """
    return {"mouvement": random.choice(vivacite.MOUVEMENTS),
            "images_minimum": 3,
            "consigne": "Tourner lentement la tête dans le sens indiqué"}


@app.post(f"{B}/individus/{{individu_id}}/capture-vivante")
async def capturer_vivant(individu_id: str, requete: Request,
                          mouvement: str, fichiers: list[UploadFile] = File(...),
                          poste: dict = Depends(auth.poste_enrolement)):
    """Capture avec vérification active — plusieurs images, un mouvement imposé.

    C'est le seul des deux contrôles à opposer une vraie difficulté à un
    tirage papier : une photographie ne tourne pas la tête. L'analyse
    passive, elle, ne tranche que les cas nets.
    """
    if mouvement not in vivacite.MOUVEMENTS:
        raise HTTPException(400, f"Mouvement inconnu — attendu {vivacite.MOUVEMENTS}")
    individu = db.une_ligne(
        "SELECT id, statut FROM etat_civil.individu WHERE id = %s", (individu_id,))
    if not individu:
        raise HTTPException(404, "Dossier introuvable")
    if len(fichiers) < 2:
        raise HTTPException(400, "Au moins deux images sont nécessaires")

    lignes_suivies, meilleure, meilleur_score = [], None, -1.0
    for fichier in fichiers:
        octets = await fichier.read()
        image = cv2.imdecode(np.frombuffer(octets, np.uint8), cv2.IMREAD_COLOR)
        if image is None:
            raise HTTPException(422, "Une des images est illisible")
        lignes, detecteur = biometrie.detecter(image)
        if len(lignes) != 1:
            raise HTTPException(422, f"{len(lignes)} visages sur une image — "
                                     "un seul est attendu sur chacune")
        if detecteur != "yunet":
            # Sans les points de repère, le mouvement n'est pas mesurable.
            raise HTTPException(503, "Vérification active indisponible sans YuNet")
        lignes_suivies.append(lignes[0])
        cadre = biometrie.boite(lignes[0])
        score, _ = biometrie.evaluer(image, cadre)
        if score > meilleur_score:
            meilleur_score, meilleure = score, (octets, image, lignes[0])

    vivant, detail = vivacite.verifier_actif(lignes_suivies, mouvement)
    octets, image, ligne = meilleure
    score_passif, indicateurs = vivacite.analyser_passif(image, biometrie.boite(ligne))
    detail["passif"] = {"score": score_passif, "indicateurs": indicateurs}

    verdict = "ACCEPTEE" if vivant else "REJETEE_VIVACITE"
    ligne_bd = db.une_ligne(
        """INSERT INTO biometrie.capture
             (individu_id, modalite, score_qualite, verdict, motif, agent,
              detecteur, visages_detectes, mesures, vivant, score_vivacite,
              image_transitoire)
           VALUES (%s, %s, %s, %s, %s, %s, 'yunet', 1, %s, %s, %s, %s)
           RETURNING id""",
        (individu_id, config.MODALITE, meilleur_score, verdict,
         None if vivant else detail.get("motif"), poste["identifiant"],
         json.dumps(detail), vivant, score_passif,
         octets if vivant else None))

    db.journaliser("CAPTURE_VIVANTE", individu_id,
                   {"mouvement": mouvement, "images": len(fichiers),
                    "vivant": vivant, "amplitude": detail.get("amplitude")},
                   acteur=poste["identifiant"], ip=requete.client.host if requete.client else None)

    reponse = {"capture_id": str(ligne_bd["id"]), "verdict": verdict,
               "vivant": vivant, "score_qualite": meilleur_score, **detail}
    return reponse if vivant else JSONResponse(status_code=422, content=reponse)


@app.get(f"{B}/individus/{{individu_id}}/captures")
def lister_captures(individu_id: str, poste: dict = Depends(auth.poste_enrolement)):
    """L'historique des captures, sans les images."""
    return db.interroger(
        """SELECT id, verdict, motif, score_qualite, mesures, visages_detectes,
                  detecteur, largeur, hauteur, agent, created_at,
                  (image_transitoire IS NOT NULL) AS image_presente
           FROM biometrie.capture WHERE individu_id = %s
           ORDER BY created_at DESC""", (individu_id,))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=config.PORT)


# ═══════════════════════════════════════════════════════════════════
# Façade e-Signet — étape 6
#
# Ces chemins reproduisent le contrat du simulateur de MOSIP. Les deux
# paramètres du chemin — partenaire et client — ne sont pas décoratifs :
# le pseudonyme dépend du premier, et c'est ce qui empêche deux
# administrations de recouper leurs fichiers.
# ═══════════════════════════════════════════════════════════════════

M = "/v1/mock-identity-system"


@app.get(f"{M}/keys.json")
def esignet_keys(_: None = Depends(auth.verifier_origine_esignet)):
    return esignet.envelopper(esignet.certificats())


@app.post(f"{M}/send-otp/{{relying_party}}/{{client_id}}")
async def esignet_send_otp(relying_party: str, client_id: str, requete: Request,
                           _: None = Depends(auth.verifier_origine_esignet)):
    corps = await requete.json()
    demande = corps.get("request", corps)
    resultat = esignet.envoyer_code(demande.get("transactionId"),
                                    demande.get("individualId"),
                                    demande.get("otpChannels") or [])
    if resultat is None:
        return JSONResponse(status_code=200,
                            content=esignet.erreur("invalid_individual_id",
                                                   "Identifiant inconnu du registre"))
    return esignet.envelopper(resultat)


@app.post(f"{M}/kyc-auth/{{relying_party}}/{{client_id}}")
@app.post(f"{M}/v2/kyc-auth/{{relying_party}}/{{client_id}}")
async def esignet_kyc_auth(relying_party: str, client_id: str, requete: Request,
                           _: None = Depends(auth.verifier_origine_esignet)):
    corps = await requete.json()
    demande = corps.get("request", corps)
    resultat = esignet.authentifier(relying_party, client_id, demande)
    if resultat is None:
        return JSONResponse(status_code=200,
                            content=esignet.erreur("auth_failed",
                                                   "Authentification refusée"))
    return esignet.envelopper(resultat)


@app.post(f"{M}/kyc-exchange/{{relying_party}}/{{client_id}}")
@app.post(f"{M}/v2/kyc-exchange/{{relying_party}}/{{client_id}}")
@app.post(f"{M}/v3/kyc-exchange/{{relying_party}}/{{client_id}}")
async def esignet_kyc_exchange(relying_party: str, client_id: str, requete: Request,
                               _: None = Depends(auth.verifier_origine_esignet)):
    corps = await requete.json()
    demande = corps.get("request", corps)
    resultat = esignet.echanger(relying_party, client_id, demande)
    if resultat is None:
        return JSONResponse(status_code=200,
                            content=esignet.erreur("mock-ida-006",
                                                   "Jeton d\'échange invalide ou expiré"))
    return esignet.envelopper(resultat)
