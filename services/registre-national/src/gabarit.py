"""Extraction du gabarit facial.

Étape 3 de l'étude. Elle s'écarte de la bibliothèque annoncée, et il faut
le dire.

L'étude retenait **DeepFace**. À la mise en œuvre, il est apparu qu'OpenCV
embarque déjà **SFace** — l'un des onze modèles que DeepFace encapsule —
accessible via `cv2.FaceRecognizerSF` sans dépendre de TensorFlow. Le même
algorithme est donc obtenu par un chemin nettement plus léger : 37 Mo de
modèle contre plus d'un gigaoctet de dépendances, et aucun risque lié au
support de TensorFlow sur architecture ARM.

Ce que la substitution coûte : DeepFace permettait de comparer onze modèles
entre eux. Cette comparaison reste possible, mais demanderait de le
réintroduire — ce qui est noté comme perspective plutôt que fait ici.

SFace produit un vecteur de **128 nombres**. Les seuils recommandés par
OpenCV sont 0,363 en similarité cosinus et 1,128 en distance L2 ; ils
servent de point de départ à l'étape 4, qui doit les mesurer et non les
recopier.
"""
import os
import pathlib

import cv2
import numpy as np

MODELE_SFACE = pathlib.Path(
    os.getenv("SFACE_MODELE", "/app/modeles/face_recognition_sface.onnx"))

NOM_MODELE = "SFace"
DIMENSION = 128

_sface = None


def disponible() -> bool:
    return MODELE_SFACE.exists()


def _moteur():
    global _sface
    if _sface is None:
        if not disponible():
            raise RuntimeError("Modèle SFace absent — extraction impossible")
        _sface = cv2.FaceRecognizerSF.create(str(MODELE_SFACE), "")
    return _sface


def extraire(image: np.ndarray, ligne, detecteur: str) -> np.ndarray:
    """Aligne le visage puis en extrait le gabarit.

    L'alignement redresse le visage à partir des cinq points de repère de
    YuNet — un visage penché produirait sinon un gabarit différent du même
    visage droit. Le classifieur de Haar ne fournit pas ces repères : on se
    rabat alors sur un simple recadrage, moins fidèle, ce qui est une raison
    de plus de préférer YuNet.
    """
    moteur = _moteur()

    if detecteur == "yunet":
        visage = moteur.alignCrop(image, np.asarray(ligne, dtype=np.float32))
    else:
        x, y, lv, hv = (int(v) for v in ligne[:4])
        x, y = max(0, x), max(0, y)
        decoupe = image[y:y + hv, x:x + lv]
        if decoupe.size == 0:
            raise ValueError("Découpe vide — boîte hors de l'image")
        visage = cv2.resize(decoupe, (112, 112))

    vecteur = moteur.feature(visage).flatten().astype(np.float32)
    if vecteur.size != DIMENSION:
        raise ValueError(f"Gabarit de dimension inattendue : {vecteur.size}")
    return vecteur


# ─── Sérialisation ─────────────────────────────────────────────────
# Le vecteur est stocké en binaire brut. Le nom du modèle et la dimension
# l'accompagnent en base : sans eux, un vecteur n'est qu'une suite de
# nombres dont on ignore l'échelle et l'origine.

def vers_octets(vecteur: np.ndarray) -> bytes:
    return vecteur.astype(np.float32).tobytes()


def depuis_octets(donnees: bytes) -> np.ndarray:
    return np.frombuffer(donnees, dtype=np.float32)


# ─── Comparaison ───────────────────────────────────────────────────

class ModelesIncompatibles(RuntimeError):
    """Deux gabarits issus de modèles différents ne se comparent pas.

    Cette erreur doit être bruyante. Un vecteur produit par SFace et un
    vecteur produit par un autre modèle n'habitent pas le même espace :
    leur distance a l'apparence d'un nombre et n'a aucun sens. Renvoyer
    silencieusement un score serait le pire des comportements — c'est la
    même famille de défaut que la couverture de signature incomplète du
    chapitre 5, qui produisait un verdict faux sans rien signaler.
    """


def distance_cosinus(a: np.ndarray, b: np.ndarray) -> float:
    """Distance cosinus, dans [0, 2]. Zéro signifie identique.

    OpenCV expose une similarité ; on en prend le complément pour parler en
    distance, comme le fait l'étude — plus la valeur est faible, plus les
    visages se ressemblent.
    """
    if a.shape != b.shape:
        raise ModelesIncompatibles(
            f"Dimensions différentes : {a.shape[0]} contre {b.shape[0]}")
    na, nb = np.linalg.norm(a), np.linalg.norm(b)
    if na == 0 or nb == 0:
        return 2.0
    return float(1.0 - np.dot(a, b) / (na * nb))


def comparer(reference: dict, candidat: dict) -> float:
    """Compare deux gabarits en vérifiant d'abord qu'ils sont comparables."""
    if reference["modele"] != candidat["modele"]:
        raise ModelesIncompatibles(
            f"Modèles différents : « {reference['modele']} » contre "
            f"« {candidat['modele']} » — aucune comparaison possible")
    if reference["modalite"] != candidat["modalite"]:
        raise ModelesIncompatibles(
            f"Modalités différentes : {reference['modalite']} contre "
            f"{candidat['modalite']}")
    return distance_cosinus(depuis_octets(reference["vecteur"]),
                            depuis_octets(candidat["vecteur"]))


def decider(distance: float, seuil_doublon: float, seuil_nouveau: float) -> str:
    """Trois issues, et non deux.

    La zone intermédiaire n'est pas une faiblesse : c'est la reconnaissance
    qu'un système biométrique ne décide pas seul. MOSIP l'appelle
    adjudication manuelle et en fait un composant à part entière.
    """
    if distance <= seuil_doublon:
        return "DOUBLON"
    if distance >= seuil_nouveau:
        return "NOUVEAU"
    return "LITIGE"
