# Registre national

Service d'enrôlement et d'identité, **distinct de la plateforme du guichet** :
dans un déploiement réel, un registre national relève d'une autre autorité.

| | |
|---|---|
| Service | `guichet_registre` · port **3005** · Python / FastAPI |
| Base | `registre_postgres` · port **5436** · PostgreSQL 15 |
| Documentation | http://localhost:3005/docs |

## Schéma

Deux schémas plutôt qu'un seul — l'état civil et la biométrie sont séparés
pour qu'un accès à l'un ne livre pas l'autre. La séparation est **logique**
(deux schémas) et non physique (deux serveurs) : c'est une limite à énoncer.

| Schéma | Tables |
|---|---|
| `etat_civil` | `individu` |
| `biometrie` | `capture`, `gabarit`, `deduplication`, `journal` |

Le journal est en **insertion seule**, garanti par des règles PostgreSQL —
`UPDATE` et `DELETE` sont sans effet. Une contrainte qui ne dépend que du code
applicatif n'est pas une garantie.

## Avancement

| Étape | État |
|---|---|
| 1 — squelette et base | **fait** |
| 2 — capture et qualité | **fait** |
| 3 — extraction du gabarit | **fait** (SFace, 128 dimensions) |
| 4 — déduplication 1:N | **fait** |
| 5 — anti-usurpation | **fait** (passif + actif) |
| 6 — raccordement à e-Signet | **fait** |

## Démarrer

```bash
cd ~/Desktop/guichet-unique && docker compose up -d --build registre-postgres registre-national
```

## Vérifier

```bash
curl -s http://localhost:3005/health
```
