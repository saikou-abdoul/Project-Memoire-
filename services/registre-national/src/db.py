"""Accès à la base du registre.

Un pool de connexions plutôt qu'une connexion par requête : la déduplication
lit la totalité des gabarits actifs, et ouvrir une connexion à chaque appel
coûterait plus cher que la comparaison elle-même.
"""
import json
import pathlib

from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from config import DATABASE_URL

pool = ConnectionPool(DATABASE_URL, min_size=1, max_size=8, open=False)

MIGRATIONS = pathlib.Path(__file__).resolve().parent.parent / "migrations"


def ouvrir() -> None:
    pool.open()
    pool.wait(timeout=30)


def fermer() -> None:
    pool.close()


def migrer() -> list[str]:
    """Rejoue les migrations dans l'ordre. Les scripts sont idempotents."""
    appliquees = []
    for fichier in sorted(MIGRATIONS.glob("*.sql")):
        with pool.connection() as cnx:
            cnx.execute(fichier.read_text(encoding="utf-8"))
        appliquees.append(fichier.name)
    return appliquees


def interroger(sql: str, params: tuple = ()) -> list[dict]:
    with pool.connection() as cnx, cnx.cursor(row_factory=dict_row) as cur:
        cur.execute(sql, params)
        return cur.fetchall() if cur.description else []


def une_ligne(sql: str, params: tuple = ()) -> dict | None:
    lignes = interroger(sql, params)
    return lignes[0] if lignes else None


def journaliser(operation: str, individu_id: str | None = None,
                detail: dict | None = None, acteur: str | None = None,
                ip: str | None = None) -> None:
    """Inscrit une opération au journal.

    Le journal est en insertion seule, garanti par des règles PostgreSQL :
    une contrainte qui ne dépend que du code applicatif n'est pas une garantie.
    """
    interroger(
        """INSERT INTO biometrie.journal (individu_id, operation, detail, acteur, ip_source)
           VALUES (%s, %s, %s, %s, %s)""",
        (individu_id, operation, json.dumps(detail or {}), acteur, ip),
    )
