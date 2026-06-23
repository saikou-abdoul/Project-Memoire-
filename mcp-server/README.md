# Serveur MCP — Guichet Unique de l'Identité Souveraine

Serveur **Model Context Protocol (MCP)** qui expose le RNPP (Registre National
des Personnes Physiques) et le catalogue de services à un assistant IA
(Claude, etc.). L'IA peut ainsi consulter les données du guichet **en temps
réel et selon les droits autorisés**, sans accès direct à la base.

## Architecture

```
┌────────────┐   JSON-RPC (stdio)   ┌──────────────┐   SQL    ┌──────────────┐
│ Assistant  │ ───────────────────► │ Serveur MCP  │ ───────► │  PostgreSQL  │
│ IA (Claude)│ ◄─────────────────── │ (server.js)  │ ◄─────── │  RNPP (5433) │
└────────────┘   résultats outils   └──────────────┘          └──────────────┘
```

Le MCP est le **3ᵉ pilier** de l'écosystème (avec le RNPP et le RAG) : il donne
à l'IA un accès **outillé et contrôlé** aux systèmes, là où le RAG se limite
à la documentation.

## Outils exposés (lecture seule)

| Outil | Description |
|-------|-------------|
| `rechercher_citoyen` | Recherche dans le RNPP par nom, prénom ou UIN |
| `verifier_identite` | Vérifie la présence et le statut d'un UIN |
| `statistiques_registre` | Compteurs : citoyens, demandes, pré-inscriptions |
| `lister_services` | Catalogue des services administratifs |
| `consulter_service` | Détail d'un service (documents, coût, délai) |
| `suivre_demande` | Statut d'une demande par numéro de suivi |

> Volontairement **en lecture seule** : un assistant ne doit pas modifier
> l'état civil. Les écritures restent réservées aux agents via l'application.

## Prérequis

- Le `docker compose up -d` du projet doit tourner (PostgreSQL exposé sur
  le port hôte **5433**).
- `npm install` dans ce dossier.

## Lancer / tester

```bash
npm install
npm start          # démarre en stdio (attend un client MCP)
```

Connexion personnalisée à la base :
```bash
DATABASE_URL=postgresql://guichet:guichet_password@localhost:5433/guichet_unique npm start
```

## Connexion à Claude Desktop

Ajouter dans `~/Library/Application Support/Claude/claude_desktop_config.json` :

```json
{
  "mcpServers": {
    "guichet-unique": {
      "command": "node",
      "args": ["/Users/bahsaikouabdoulgoudoussy/Desktop/guichet-unique/mcp-server/server.js"]
    }
  }
}
```

Puis redémarrer Claude Desktop : les 6 outils apparaîtront. Exemples de
questions à poser à l'assistant :

- « Combien de citoyens sont enregistrés dans le RNPP ? »
- « Vérifie l'identité de l'UIN 96944662741625 »
- « Quels documents faut-il pour une CNI ? »
- « Quel est le statut de la demande GU-XXXX-XXXX ? »

## Connexion à Claude Code

```bash
claude mcp add guichet-unique -- node /Users/bahsaikouabdoulgoudoussy/Desktop/guichet-unique/mcp-server/server.js
```

## Pour le mémoire

> « Le protocole MCP a été implémenté : un serveur expose six outils sécurisés
> permettant à un assistant IA d'interroger le RNPP et le catalogue de services
> en temps réel, via un protocole standardisé (JSON-RPC sur stdio). Les outils
> sont en lecture seule, matérialisant le principe du moindre privilège. »
