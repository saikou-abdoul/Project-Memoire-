"""Configuration du registre, lue depuis l'environnement.

Les seuils de déduplication ne sont volontairement pas figés dans le code :
ils devront être établis par mesure (étape 4 de l'étude), et un seuil qu'on
ne peut pas changer sans recompiler est un seuil qu'on ne règle jamais.
"""
import os


def _flottant(nom: str, defaut: float) -> float:
    try:
        return float(os.getenv(nom, defaut))
    except ValueError:
        return defaut


# ─── Service ───────────────────────────────────────────────────────
PORT = int(os.getenv("PORT", 3005))
BASE_URL = os.getenv("BASE_URL", "/v1/registre")

# ─── Base de données ───────────────────────────────────────────────
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://registre:registre_password@registre-postgres:5432/registre_national",
)

# ─── Biométrie ─────────────────────────────────────────────────────
# Le modèle est inscrit dans chaque gabarit : le changer ici n'invalide
# pas les anciens, il rend simplement les nouveaux incomparables avec eux.
# SFace est fourni par OpenCV — voir gabarit.py pour l'écart assumé
# avec DeepFace, que l'étude avait retenu.
MODELE = os.getenv("BIO_MODELE", "SFace")
MODALITE = os.getenv("BIO_MODALITE", "VISAGE")

# Seuil de qualité à l'enrôlement. MOSIP retient 9 sur 100 pour le visage —
# valeur de départ, à confirmer par mesure.
SEUIL_QUALITE = _flottant("BIO_SEUIL_QUALITE", 9.0)

# Zone de décision de la déduplication, exprimée en distance cosinus :
#   distance <= SEUIL_DOUBLON  -> doublon
#   distance >= SEUIL_NOUVEAU  -> nouveau
#   entre les deux             -> litige, tranché par un agent
#
# Les premières valeurs (0,30 et 0,45) avaient été écrites avant de savoir
# quel modèle serait employé : elles ne reposaient sur rien. OpenCV
# recommande pour SFace une similarité cosinus de 0,363, soit une distance
# de 0,637 ; la bande de litige est placée de part et d'autre.
#
# Premières mesures sur ce déploiement : 0,021 entre deux captures d'une
# même personne, 0,97 et 0,99 entre personnes différentes. L'écart est
# large, mais trois gabarits ne font pas un étalonnage — c'est l'objet de
# l'étape 4.
SEUIL_DOUBLON = _flottant("BIO_SEUIL_DOUBLON", 0.55)
SEUIL_NOUVEAU = _flottant("BIO_SEUIL_NOUVEAU", 0.72)

# L'anti-usurpation n'est pas désactivable en dehors des tests : sans elle,
# une photographie présentée à la caméra suffirait à s'enrôler.
ANTI_USURPATION = os.getenv("BIO_ANTI_USURPATION", "true").lower() != "false"
