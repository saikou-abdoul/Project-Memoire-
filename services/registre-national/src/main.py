"""Registre national — service d'enrôlement.

Étapes 1 et 2 de l'étude : le squelette, la base, puis la capture du
visage et le contrôle de qualité. Les points d'entrée des étapes suivantes
sont déclarés et répondent 501 plutôt que d'être absents : le contrat est
ainsi lisible dès maintenant, et la documentation OpenAPI le publie.

Ce service est distinct de la plateforme du guichet, et c'est délibéré :
dans un déploiement réel, un registre national relève d'une autre autorité.
"""
import json
import random
from contextlib import asynccontextmanager
from datetime import date

from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

import cv2
import numpy as np

import biometrie
import config
import db
import gabarit


@asynccontextmanager
async def cycle_de_vie(_: FastAPI):
    db.ouvrir()
    db.migrer()
    yield
    db.fermer()


app = FastAPI(
    title="Registre national",
    description="Enrôlement et identité — service souverain du Guichet Unique",
    version="0.1.0",
    lifespan=cycle_de_vie,
    docs_url="/docs",
)

B = config.BASE_URL


# ─── Modèles d'échange ─────────────────────────────────────────────

class DemandeEnrolement(BaseModel):
    nom: str = Field(min_length=1, max_length=100)
    prenom: str = Field(min_length=1, max_length=100)
    date_naissance: date
    lieu_naissance: str | None = Field(default=None, max_length=150)
    sexe: str | None = Field(default=None, pattern="^[MF]$")
    telephone: str | None = Field(default=None, max_length=20)
    email: str | None = Field(default=None, max_length=150)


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


@app.post(f"{B}/individus", status_code=201)
def creer_individu(demande: DemandeEnrolement, requete: Request):
    """Ouvre un dossier d'enrôlement.

    Aucun UIN n'est attribué à ce stade : l'identifiant ne se mérite qu'après
    la déduplication. C'est ce qui distingue une demande d'une identité.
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
                   ip=requete.client.host if requete.client else None)
    return {"id": str(ligne["id"]), "statut": ligne["statut"], "uin": None}


@app.get(f"{B}/individus")
def lister_individus(statut: str | None = None, limite: int = 50):
    if statut:
        return db.interroger(
            """SELECT id, uin, nom, prenom, statut, enrole_le FROM etat_civil.individu
               WHERE statut = %s ORDER BY created_at DESC LIMIT %s""",
            (statut, limite))
    return db.interroger(
        """SELECT id, uin, nom, prenom, statut, enrole_le FROM etat_civil.individu
           ORDER BY created_at DESC LIMIT %s""", (limite,))


@app.get(f"{B}/individus/{{individu_id}}")
def consulter_individu(individu_id: str, requete: Request):
    ligne = db.une_ligne(
        "SELECT * FROM etat_civil.individu WHERE id = %s", (individu_id,))
    if not ligne:
        raise HTTPException(404, "Dossier introuvable")
    db.journaliser("LECTURE", individu_id,
                   ip=requete.client.host if requete.client else None)
    return ligne


@app.get(f"{B}/individus/{{individu_id}}/journal")
def journal_individu(individu_id: str):
    """Le journal est consultable : une traçabilité opaque ne protège personne."""
    return db.interroger(
        """SELECT operation, detail, acteur, created_at FROM biometrie.journal
           WHERE individu_id = %s ORDER BY created_at DESC LIMIT 200""",
        (individu_id,))


@app.get(f"{B}/litiges")
def lister_litiges():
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
def trancher(dedup_id: str, verdict: TrancherLitige):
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


# ─── À venir : étapes 2 à 5 de l'étude ─────────────────────────────
# Déclarés dès maintenant pour que le contrat soit lisible et publié dans
# la documentation OpenAPI. Ils répondent 501 tant que la biométrie n'est
# pas branchée.

_A_VENIR = {
    "deduplication": "Étape 4 — comparaison 1:N et seuils",
}


@app.post(f"{B}/individus/{{individu_id}}/gabarit")
def extraire_gabarit(individu_id: str, requete: Request, agent: str | None = None):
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

    # L'image disparaît ici. La colonne garde la trace de la date d'effacement :
    # pouvoir prouver qu'une donnée a été effacée fait partie de la traçabilité.
    db.interroger(
        """UPDATE biometrie.capture
           SET image_transitoire = NULL, image_effacee_le = NOW() WHERE id = %s""",
        (capture["id"],))

    db.journaliser("EXTRACTION", individu_id,
                   {"modele": gabarit.NOM_MODELE, "dimension": gabarit.DIMENSION,
                    "detecteur": detecteur, "image_effacee": True},
                   acteur=agent, ip=requete.client.host if requete.client else None)

    return {
        "gabarit_id": str(ligne["id"]),
        "modele": gabarit.NOM_MODELE,
        "dimension": gabarit.DIMENSION,
        "detecteur": detecteur,
        "image_effacee": True,
    }


@app.get(f"{B}/individus/{{individu_id}}/gabarits")
def lister_gabarits(individu_id: str):
    """Les gabarits d'un individu — sans les vecteurs, qui ne se publient pas."""
    return db.interroger(
        """SELECT id, modalite, modele, dimension, score_qualite, actif, created_at
           FROM biometrie.gabarit WHERE individu_id = %s ORDER BY created_at DESC""",
        (individu_id,))


@app.post(f"{B}/individus/{{individu_id}}/capture")
async def capturer(individu_id: str, requete: Request,
                   fichier: UploadFile = File(...), agent: str | None = None):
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

    resultat = biometrie.analyser(octets, config.SEUIL_QUALITE)
    accepte = resultat.verdict == "ACCEPTEE"

    ligne = db.une_ligne(
        """INSERT INTO biometrie.capture
             (individu_id, modalite, score_qualite, verdict, motif, agent,
              largeur, hauteur, visages_detectes, detecteur, mesures,
              image_transitoire)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
           RETURNING id, created_at""",
        (individu_id, config.MODALITE, resultat.score, resultat.verdict,
         resultat.motif, agent, resultat.largeur, resultat.hauteur,
         resultat.visages, resultat.detecteur, json.dumps(resultat.mesures),
         # L'image n'est conservée que si elle sert : elle alimentera
         # l'extraction du gabarit, puis sera effacée.
         octets if accepte else None),
    )

    db.journaliser("CAPTURE", individu_id,
                   {"verdict": resultat.verdict, "score": resultat.score,
                    "detecteur": resultat.detecteur, "visages": resultat.visages},
                   acteur=agent,
                   ip=requete.client.host if requete.client else None)

    reponse = {"capture_id": str(ligne["id"]), **resultat.as_dict(),
               "seuil_qualite": config.SEUIL_QUALITE}
    if accepte:
        return reponse
    # 422 plutôt que 400 : la requête est bien formée, c'est l'échantillon
    # qui ne convient pas.
    return JSONResponse(status_code=422, content=reponse)


@app.get(f"{B}/individus/{{individu_id}}/captures")
def lister_captures(individu_id: str):
    """L'historique des captures, sans les images."""
    return db.interroger(
        """SELECT id, verdict, motif, score_qualite, mesures, visages_detectes,
                  detecteur, largeur, hauteur, agent, created_at,
                  (image_transitoire IS NOT NULL) AS image_presente
           FROM biometrie.capture WHERE individu_id = %s
           ORDER BY created_at DESC""", (individu_id,))


@app.post(f"{B}/individus/{{individu_id}}/dedupliquer", status_code=501)
def dedupliquer(individu_id: str):
    raise HTTPException(501, _A_VENIR["deduplication"])


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=config.PORT)
