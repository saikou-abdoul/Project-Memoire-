"""Détection du visage et évaluation de la qualité.

Étape 2 de l'étude. Volontairement sans TensorFlow : la détection et la
mesure de qualité ne demandent qu'OpenCV. Les modèles lourds n'arriveront
qu'à l'étape 3, quand il faudra extraire un gabarit.

Deux détecteurs sont prévus. YuNet, réseau de neurones léger fourni par le
zoo OpenCV, est préféré ; le classifieur de Haar, livré avec OpenCV, sert de
repli si le modèle n'a pas pu être téléchargé à la construction de l'image.
Le détecteur employé est inscrit dans chaque capture : une mesure dont on
ignore l'instrument n'est pas une mesure.
"""
import os
import pathlib

import cv2
import numpy as np

import vivacite

MODELE_YUNET = pathlib.Path(
    os.getenv("YUNET_MODELE", "/app/modeles/face_detection_yunet.onnx"))

# Référence de netteté : variance du laplacien correspondant au score 100.
#
# La première valeur, 400, avait été calée sur UNE image fixe. Un flux
# webcam est systématiquement plus doux — compression, réduction de bruit,
# mise au point lente — et la même personne y obtenait 2 sur 100. Une
# référence établie sur un seul échantillon n'est pas une référence.
#
# Elle est donc paramétrable, et le point d'entrée d'étalonnage permet de
# la fixer par mesure sur la caméra réellement employée.
REF_NETTETE = float(os.getenv("BIO_REF_NETTETE", "120"))

# Barème de qualité, sur l'échelle 0-100 de MOSIP. Les poids sont
# explicites pour pouvoir être discutés — et corrigés par mesure.
POIDS = {
    "nettete":     0.30,   # une image floue ne produit pas de gabarit stable
    "luminosite":  0.20,
    "contraste":   0.15,
    "taille":      0.25,   # critère ICAO : le visage doit occuper le cadre
    "centrage":    0.10,
}

# Planchers par critère, en complément du score global.
#
# La première version ne retenait que la moyenne pondérée, et une image
# franchement floue passait : avec une netteté de 0,3 sur 100, la taille et
# le centrage suffisaient à porter le total au-dessus du seuil. Une moyenne
# masque toujours un effondrement isolé.
#
# Un échantillon doit donc satisfaire le score global **et** chaque plancher.
# Ces valeurs sont des points de départ, à confirmer par mesure.
PLANCHERS = {
    "nettete":     25.0,
    "luminosite":  30.0,
    "contraste":   20.0,
    "taille":      15.0,
}


class ResultatCapture:
    """Ce qu'une capture produit, succès comme échec."""

    def __init__(self, verdict: str, motif: str | None = None, **details):
        self.vivant = details.get("vivant")
        self.score_vivacite = details.get("score_vivacite")
        self.indicateurs = details.get("indicateurs", {})
        self.verdict_passif = details.get("verdict_passif")
        self.verdict = verdict
        self.motif = motif
        self.visages = details.get("visages", 0)
        self.score = details.get("score")
        self.mesures = details.get("mesures", {})
        self.boite = details.get("boite")
        self.largeur = details.get("largeur")
        self.hauteur = details.get("hauteur")
        self.detecteur = details.get("detecteur")

    def as_dict(self) -> dict:
        return {
            "verdict": self.verdict, "motif": self.motif,
            "visages_detectes": self.visages, "score_qualite": self.score,
            "mesures": self.mesures, "detecteur": self.detecteur,
            "vivant": self.vivant, "score_vivacite": self.score_vivacite,
            "indicateurs_vivacite": self.indicateurs,
            "verdict_passif": self.verdict_passif,
        }


# ─── Détection ─────────────────────────────────────────────────────

_yunet = None


def _detecteur_disponible() -> str:
    return "yunet" if MODELE_YUNET.exists() else "haar"


def _detecter_yunet(image: np.ndarray) -> np.ndarray:
    """Renvoie les lignes brutes de YuNet.

    Chaque ligne porte la boîte englobante *et* cinq points de repère —
    yeux, nez, coins de la bouche. Ces repères servent à l'alignement du
    visage avant l'extraction du gabarit : un visage penché produit un
    gabarit différent du même visage droit.
    """
    global _yunet
    h, w = image.shape[:2]
    if _yunet is None:
        _yunet = cv2.FaceDetectorYN.create(
            str(MODELE_YUNET), "", (w, h), score_threshold=0.7)
    _yunet.setInputSize((w, h))
    _, visages = _yunet.detect(image)
    return visages if visages is not None else np.empty((0, 15), np.float32)


def _detecter_haar(image: np.ndarray) -> np.ndarray:
    """Repli sans points de repère : seule la boîte est connue."""
    cascade = cv2.CascadeClassifier(
        cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    gris = cv2.equalizeHist(cv2.cvtColor(image, cv2.COLOR_BGR2GRAY))
    trouves = cascade.detectMultiScale(gris, scaleFactor=1.1, minNeighbors=6,
                                       minSize=(80, 80))
    lignes = np.zeros((len(trouves), 15), np.float32)
    for i, (x, y, lv, hv) in enumerate(trouves):
        lignes[i, :4] = (x, y, lv, hv)
    return lignes


def boite(ligne) -> tuple[int, int, int, int]:
    return tuple(int(v) for v in ligne[:4])


def detecter(image: np.ndarray) -> tuple[np.ndarray, str]:
    detecteur = _detecteur_disponible()
    try:
        lignes = _detecter_yunet(image) if detecteur == "yunet" else _detecter_haar(image)
    except Exception:                                    # noqa: BLE001
        # Un détecteur qui échoue ne doit pas faire passer une capture :
        # on retombe sur Haar, et on le dit.
        lignes, detecteur = _detecter_haar(image), "haar"
    return lignes, detecteur


# ─── Mesures de qualité ────────────────────────────────────────────

def variance_laplacien(visage_gris: np.ndarray) -> float:
    """Mesure brute de netteté, avant toute mise à l'échelle.

    C'est elle qu'il faut regarder pour étalonner : le score sur 100 en
    dépend, et comparer des scores sans connaître la référence n'apprend
    rien.
    """
    return float(cv2.Laplacian(visage_gris, cv2.CV_64F).var())


def _nettete(visage_gris: np.ndarray) -> float:
    variance = variance_laplacien(visage_gris)
    return float(np.clip(variance / REF_NETTETE * 100.0, 0, 100))


def _luminosite(visage_gris: np.ndarray) -> float:
    """Pénalise autant la sous-exposition que la surexposition.

    L'optimum est placé à 128 sur 255 : le score décroît symétriquement
    de part et d'autre.
    """
    moyenne = float(visage_gris.mean())
    return float(np.clip(100.0 - abs(moyenne - 128.0) / 128.0 * 100.0, 0, 100))


def _contraste(visage_gris: np.ndarray) -> float:
    """Écart-type des niveaux de gris ; 64 est retenu comme confortable."""
    return float(np.clip(float(visage_gris.std()) / 64.0 * 100.0, 0, 100))


def _taille(cadre, forme) -> float:
    """Part de l'image occupée par le visage — critère ICAO.

    Un visage occupant moins de 8 % de l'image est trop petit pour un
    gabarit fiable ; au-delà de 40 %, le gain est nul.
    """
    _, _, lv, hv = cadre
    part = (lv * hv) / float(forme[0] * forme[1])
    return float(np.clip((part - 0.08) / (0.40 - 0.08) * 100.0, 0, 100))


def _centrage(cadre, forme) -> float:
    """Écart du centre du visage au centre de l'image."""
    x, y, lv, hv = cadre
    cx, cy = x + lv / 2.0, y + hv / 2.0
    ecart = np.hypot(cx - forme[1] / 2.0, cy - forme[0] / 2.0)
    diagonale = np.hypot(forme[1], forme[0]) / 2.0
    return float(np.clip(100.0 - ecart / diagonale * 200.0, 0, 100))


def evaluer(image: np.ndarray, cadre) -> tuple[float, dict]:
    x, y, lv, hv = cadre
    x, y = max(0, x), max(0, y)
    visage = image[y:y + hv, x:x + lv]
    if visage.size == 0:
        return 0.0, {}
    gris = cv2.cvtColor(visage, cv2.COLOR_BGR2GRAY)

    mesures = {
        "nettete":    round(_nettete(gris), 2),
        # Valeurs brutes, pour pouvoir étalonner plutôt que deviner.
        "_variance_laplacien": round(variance_laplacien(gris), 1),
        "_reference_nettete":  REF_NETTETE,
        "_pixels_visage":      int(cadre[2]) * int(cadre[3]),
        "luminosite": round(_luminosite(gris), 2),
        "contraste":  round(_contraste(gris), 2),
        "taille":     round(_taille(cadre, image.shape), 2),
        "centrage":   round(_centrage(cadre, image.shape), 2),
    }
    score = sum(mesures[k] * POIDS[k] for k in POIDS)
    return round(score, 2), mesures


# ─── Enchaînement complet ──────────────────────────────────────────

def analyser(octets: bytes, seuil_qualite: float,
             anti_usurpation: bool = True) -> ResultatCapture:
    """Décode, détecte, mesure, et rend un verdict motivé.

    Chaque refus porte sa raison : un citoyen à qui l'on oppose un score
    sans explication ne peut pas corriger sa posture.
    """
    tableau = np.frombuffer(octets, dtype=np.uint8)
    image = cv2.imdecode(tableau, cv2.IMREAD_COLOR)
    if image is None:
        return ResultatCapture("REJETEE_DETECTION", "Image illisible ou format non reconnu")

    h, w = image.shape[:2]
    commun = {"largeur": w, "hauteur": h}

    if min(h, w) < 200:
        return ResultatCapture("REJETEE_QUALITE",
                               f"Image trop petite ({w}×{h}) — 200 pixels minimum",
                               **commun)

    lignes, detecteur = detecter(image)
    commun["detecteur"] = detecteur
    commun["visages"] = len(lignes)

    if len(lignes) == 0:
        return ResultatCapture("REJETEE_DETECTION", "Aucun visage détecté", **commun)
    if len(lignes) > 1:
        # Deux visages rendent l'enrôlement ambigu : lequel enrôle-t-on ?
        return ResultatCapture("REJETEE_DETECTION",
                               f"{len(lignes)} visages détectés — un seul est attendu",
                               **commun)

    cadre = boite(lignes[0])
    score, mesures = evaluer(image, cadre)
    commun.update({"score": score, "mesures": mesures, "boite": cadre})

    # L'anti-usurpation passe AVANT la qualité : un tirage papier bien
    # éclairé obtient d'excellents scores de qualité. Contrôler la qualité
    # d'abord reviendrait à valider proprement une usurpation.
    if anti_usurpation:
        vivacite_score, indicateurs = vivacite.analyser_passif(image, cadre)
        verdict = vivacite.verdict_passif(vivacite_score)
        commun.update({"score_vivacite": vivacite_score,
                       "indicateurs": indicateurs,
                       "verdict_passif": verdict,
                       "vivant": verdict == "RIEN"})
        if verdict == "REJET":
            faible = min(indicateurs, key=indicateurs.get)
            return ResultatCapture(
                "REJETEE_VIVACITE",
                f"Échantillon jugé non vivant ({vivacite_score} < "
                f"{vivacite.SEUIL_REJET}) — indicateur le plus faible : "
                f"{faible} ({indicateurs[faible]})", **commun)

    # Un critère effondré suffit à rejeter, quel que soit le score global.
    sous_plancher = [(c, mesures[c], p) for c, p in PLANCHERS.items()
                     if mesures.get(c, 0) < p]
    if sous_plancher:
        detail = ", ".join(f"{c} {v} < {p}" for c, v, p in sous_plancher)
        return ResultatCapture(
            "REJETEE_QUALITE", f"Critère sous son plancher : {detail}", **commun)

    if score < seuil_qualite:
        # Les clés préfixées d'un souligné sont des valeurs de diagnostic,
        # pas des critères : elles ne doivent pas être désignées coupables.
        criteres = {k: v for k, v in mesures.items() if not k.startswith("_")}
        faible = min(criteres, key=criteres.get)
        return ResultatCapture(
            "REJETEE_QUALITE",
            f"Qualité insuffisante ({score} < {seuil_qualite}) — "
            f"critère le plus faible : {faible} ({criteres[faible]})",
            **commun)

    return ResultatCapture("ACCEPTEE", None, **commun)
