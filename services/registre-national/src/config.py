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
MODELE = os.getenv("BIO_MODELE", "Facenet512")
MODALITE = os.getenv("BIO_MODALITE", "VISAGE")

# Seuil de qualité à l'enrôlement. MOSIP retient 9 sur 100 pour le visage —
# valeur de départ, à confirmer par mesure.
SEUIL_QUALITE = _flottant("BIO_SEUIL_QUALITE", 9.0)

# Zone de décision de la déduplication, exprimée en distance cosinus :
#   distance <= seuil_haut  -> doublon
#   distance >= seuil_bas   -> nouveau
#   entre les deux          -> litige, tranché par un agent
# Les valeurs ci-dessous sont des points de départ. L'étape 4 les mesure.
SEUIL_DOUBLON = _flottant("BIO_SEUIL_DOUBLON", 0.30)
SEUIL_NOUVEAU = _flottant("BIO_SEUIL_NOUVEAU", 0.45)

# L'anti-usurpation n'est pas désactivable en dehors des tests : sans elle,
# une photographie présentée à la caméra suffirait à s'enrôler.
ANTI_USURPATION = os.getenv("BIO_ANTI_USURPATION", "true").lower() != "false"
