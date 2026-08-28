"""Purge des images de capture restées sans suite.

Une capture acceptée conserve sa photographie jusqu'à l'extraction du
gabarit, qui l'efface dans la même opération. Mais rien n'obligeait cette
extraction à avoir lieu : un dossier abandonné en cours de route — l'agent
change d'écran, le citoyen s'en va — gardait son image indéfiniment.

Le défaut n'était pas dans le code d'effacement, qui fonctionne. Il était
dans l'absence de limite : une donnée qu'on ne conserve « que le temps
nécessaire » a besoin qu'on dise combien de temps.

La purge tourne en tâche de fond et efface les images dont la capture
dépasse le délai de rétention sans avoir produit de gabarit. Le motif est
inscrit : savoir qu'une donnée a disparu ne suffit pas, il faut pouvoir
dire si c'est parce qu'elle avait servi ou parce qu'elle avait trop attendu.
"""
import asyncio
import os

import db

# Délai au-delà duquel une image non extraite est effacée. Trente minutes
# laissent largement le temps d'un enrôlement, y compris repris.
RETENTION_MIN = int(os.getenv("REGISTRE_RETENTION_IMAGE_MIN", "30"))
INTERVALLE_S = int(os.getenv("REGISTRE_PURGE_INTERVALLE_S", "300"))


def purger(retention_min: int | None = None) -> int:
    """Efface les images en attente au-delà du délai. Rend le nombre effacé."""
    minutes = retention_min if retention_min is not None else RETENTION_MIN
    lignes = db.interroger(
        """UPDATE biometrie.capture
              SET image_transitoire = NULL,
                  image_effacee_le = NOW(),
                  image_effacee_motif = 'PURGE'
            WHERE image_transitoire IS NOT NULL
              AND created_at < NOW() - make_interval(mins => %s)
        RETURNING id, individu_id, verdict,
                  EXTRACT(EPOCH FROM (NOW() - created_at))::int AS age_s""",
        (minutes,))

    for l in lignes:
        # Journalisé par capture, et non en bloc : c'est la trace de
        # l'effacement d'une donnée particulière qui a une valeur.
        db.journaliser("IMAGE_PURGEE", l["individu_id"],
                       {"capture": str(l["id"]), "verdict": l["verdict"],
                        "age_secondes": l["age_s"], "retention_min": minutes},
                       acteur="purge-automatique")
    return len(lignes)


def en_attente() -> list[dict]:
    """Les images encore conservées, avec leur âge — pour surveiller."""
    return db.interroger(
        """SELECT c.id, c.verdict, c.created_at,
                  EXTRACT(EPOCH FROM (NOW() - c.created_at))::int AS age_secondes,
                  i.nom, i.prenom, i.statut
             FROM biometrie.capture c
             JOIN etat_civil.individu i ON i.id = c.individu_id
            WHERE c.image_transitoire IS NOT NULL
            ORDER BY c.created_at""")


async def boucle() -> None:
    """Tâche de fond. Une purge qui exige une intervention n'en est pas une."""
    while True:
        try:
            n = purger()
            if n:
                print(f"[registre] purge : {n} image(s) effacée(s) "
                      f"après {RETENTION_MIN} min", flush=True)
        except Exception as err:                              # noqa: BLE001
            # Un échec de purge ne doit pas arrêter le service, mais il
            # doit s'entendre : sans cela, des images s'accumuleraient en
            # silence, ce qui est exactement le défaut qu'on corrige.
            print(f"[registre] purge en échec : {err}", flush=True)
        await asyncio.sleep(INTERVALLE_S)
