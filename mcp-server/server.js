// ══════════════════════════════════════════════════════════════
// SERVEUR MCP — Guichet Unique de l'Identité Souveraine
//
// Le Model Context Protocol (MCP) permet à un assistant IA (Claude, etc.)
// d'interagir de façon sécurisée avec les systèmes du guichet. Ce serveur
// expose des OUTILS en lecture seule sur le RNPP (base citoyens) et le
// catalogue de services, que l'IA peut appeler selon les droits autorisés.
//
// Transport : stdio (l'assistant lance ce processus et communique en JSON-RPC).
// ══════════════════════════════════════════════════════════════
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import pg from 'pg';

// ── Connexion au RNPP (PostgreSQL) ────────────────────────────
// Port hôte 5433 → PostgreSQL du conteneur Docker (5432 est pris par un
// PostgreSQL natif sur la machine). Surchargeable via DATABASE_URL.
const pool = new pg.Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgresql://guichet:guichet_password@localhost:5433/guichet_unique',
});

const texte = (t) => ({ content: [{ type: 'text', text: t }] });

// ── Déclaration du serveur ────────────────────────────────────
const server = new McpServer({
  name: 'guichet-unique-identite-souveraine',
  version: '1.0.0',
});

// ── Outil 1 : rechercher un citoyen dans le RNPP ──────────────
server.tool(
  'rechercher_citoyen',
  {
    nom:    z.string().optional().describe('Nom de famille (partiel accepté)'),
    prenom: z.string().optional().describe('Prénom (partiel accepté)'),
    uin:    z.string().optional().describe('Numéro d\'Identité Unique (UIN/NIP)'),
  },
  async ({ nom, prenom, uin }) => {
    const cond = [], params = [];
    if (uin)    { params.push(uin);            cond.push(`uin = $${params.length}`); }
    if (nom)    { params.push(`%${nom}%`);     cond.push(`nom ILIKE $${params.length}`); }
    if (prenom) { params.push(`%${prenom}%`);  cond.push(`prenom ILIKE $${params.length}`); }
    if (!cond.length) return texte('Précisez au moins un critère (nom, prénom ou UIN).');

    const { rows } = await pool.query(
      `SELECT uin, nom, prenom, nationalite, verified, did
       FROM citoyens WHERE ${cond.join(' AND ')} ORDER BY nom LIMIT 10`,
      params
    );
    if (!rows.length) return texte('Aucun citoyen trouvé dans le RNPP.');
    return texte(
      `${rows.length} citoyen(s) trouvé(s) :\n` +
      rows.map((c) => `• ${c.prenom} ${c.nom} — UIN ${c.uin} — ${c.nationalite} — ${c.verified ? 'vérifié ✅' : 'non vérifié'} — DID ${c.did || '—'}`).join('\n')
    );
  }
);

// ── Outil 2 : vérifier une identité (présence + statut) ───────
server.tool(
  'verifier_identite',
  { uin: z.string().describe('Numéro d\'Identité Unique à vérifier') },
  async ({ uin }) => {
    const { rows } = await pool.query(
      `SELECT nom, prenom, nationalite, verified, did FROM citoyens WHERE uin = $1`,
      [uin]
    );
    if (!rows.length) return texte(`❌ UIN ${uin} : aucune identité enregistrée dans le RNPP.`);
    const c = rows[0];
    return texte(
      `✅ Identité confirmée pour UIN ${uin} :\n` +
      `Nom : ${c.prenom} ${c.nom}\nNationalité : ${c.nationalite}\n` +
      `Statut : ${c.verified ? 'vérifiée par MOSIP' : 'non vérifiée'}\nDID : ${c.did || '—'}`
    );
  }
);

// ── Outil 3 : statistiques du registre ────────────────────────
server.tool('statistiques_registre', {}, async () => {
  const { rows: [r] } = await pool.query(`
    SELECT
      (SELECT COUNT(*) FROM citoyens)                              AS citoyens,
      (SELECT COUNT(*) FROM citoyens WHERE verified)               AS verifies,
      (SELECT COUNT(*) FROM demandes)                              AS demandes,
      (SELECT COUNT(*) FROM demandes WHERE statut = 'EN_ATTENTE')  AS en_attente,
      (SELECT COUNT(*) FROM demandes WHERE statut = 'VALIDE')      AS valides,
      (SELECT COUNT(*) FROM pre_inscriptions WHERE statut='EN_ATTENTE') AS preinsc_attente
  `);
  return texte(
    `📊 Registre National des Personnes Physiques (RNPP)\n` +
    `Citoyens enregistrés : ${r.citoyens} (dont ${r.verifies} vérifiés MOSIP)\n` +
    `Demandes : ${r.demandes} (en attente : ${r.en_attente}, validées : ${r.valides})\n` +
    `Pré-inscriptions en attente : ${r.preinsc_attente}`
  );
});

// ── Outil 4 : lister les services administratifs ──────────────
server.tool('lister_services', {}, async () => {
  const { rows } = await pool.query(
    `SELECT code, libelle, ministere, cout, delai_traitement
     FROM types_services WHERE actif = true ORDER BY libelle`
  );
  return texte(
    'Catalogue des services administratifs :\n' +
    rows.map((s) => `• ${s.libelle} (${s.code}) — ${s.ministere} — ${s.cout} — délai ${s.delai_traitement} j`).join('\n')
  );
});

// ── Outil 5 : détail d'un service ─────────────────────────────
server.tool(
  'consulter_service',
  { code: z.string().describe('Code du service : CNI, PASSEPORT, ACTE_NAISSANCE, ATTESTATION_RES, PERMIS_CONDUIRE') },
  async ({ code }) => {
    const { rows } = await pool.query(
      `SELECT libelle, ministere, description_longue, documents_requis, cout, delai_traitement, validite
       FROM types_services WHERE code = $1`,
      [code.toUpperCase()]
    );
    if (!rows.length) return texte(`Service « ${code} » introuvable.`);
    const s = rows[0];
    const docs = (s.documents_requis || []).map((d) => `  - ${d}`).join('\n');
    return texte(
      `${s.libelle} — ${s.ministere}\n\n${s.description_longue || ''}\n\n` +
      `Coût : ${s.cout} · Délai : ${s.delai_traitement} jours · Validité : ${s.validite || '—'}\n` +
      `Documents requis :\n${docs}`
    );
  }
);

// ── Outil 6 : suivre une demande ──────────────────────────────
server.tool(
  'suivre_demande',
  { numero_suivi: z.string().describe('Numéro de suivi (ex : GU-XXXX-XXXX)') },
  async ({ numero_suivi }) => {
    const { rows } = await pool.query(
      `SELECT d.numero_suivi, d.statut, d.date_soumission, d.date_traitement,
              ts.libelle AS service, c.prenom, c.nom
       FROM demandes d
       JOIN types_services ts ON ts.id = d.type_service_id
       JOIN citoyens c        ON c.id  = d.citoyen_id
       WHERE d.numero_suivi = $1`,
      [numero_suivi]
    );
    if (!rows.length) return texte(`Aucune demande avec le numéro ${numero_suivi}.`);
    const d = rows[0];
    return texte(
      `Demande ${d.numero_suivi}\nService : ${d.service}\nDemandeur : ${d.prenom} ${d.nom}\n` +
      `Statut : ${d.statut}\nSoumise le : ${d.date_soumission}\n` +
      `Traitée le : ${d.date_traitement || '— (en cours)'}`
    );
  }
);

// ── Démarrage (transport stdio) ───────────────────────────────
const transport = new StdioServerTransport();
await server.connect(transport);
console.error('[MCP] Serveur Guichet Unique démarré (stdio) — 6 outils exposés');
