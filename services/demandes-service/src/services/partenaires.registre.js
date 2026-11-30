// ══════════════════════════════════════════════════════════════
// LE REGISTRE DES AUTORITÉS PARTENAIRES — côté guichet
//
// Qui instruit quelle démarche, à quelle adresse, avec quelles clés : la
// table `partenaires` (migration 023), et non plus le code. Ce module la
// lit, garde ses clés, et parle aux partenaires — remplace les anciens
// mairie.client.js et transport.client.js, qui ne différaient que par
// l'adresse et la clé.
//
// Les clés :
//   partenaire intégré (mairie, transport)  le NOM d'une variable
//     d'environnement, comme avant — rien ne change pour eux ;
//   partenaire raccordé                     générées par le guichet,
//     chiffrées en base (AES-256-GCM) sous PARTENAIRES_CLE_MAITRE, ou à
//     défaut sous SERVICE_SECRET. Jamais renvoyées en clair après leur
//     création.
// ══════════════════════════════════════════════════════════════
const crypto = require('crypto');
const db = require('../config/database');
const { cle: cleEnv, entetes, verifier } = require('./partenaire.signature');

const DOMAINE = () => process.env.DID_WEB_DOMAINE || 'gudustech.com';
// D'où les partenaires lisent les pièces : l'adresse du guichet vue de chez
// eux. Les deux anciennes variables restent honorées pour leur partenaire.
const BASE_PARTENAIRES = () => process.env.GUICHET_PARTENAIRES_URL
  || 'http://demandes-service:3002/api/demandes/partenaires';
const ANCIENNES_BASES_PIECES = {
  MAIRIE: 'GUICHET_PIECES_URL',
  TRANSPORT: 'GUICHET_PIECES_TRANSPORT_URL',
};

// ─── Chiffrement des clés des partenaires raccordés ──────────────────

function cleMaitre() {
  const source = (process.env.PARTENAIRES_CLE_MAITRE || process.env.SERVICE_SECRET || '').trim();
  if (source.length < 32) return null;
  return crypto.createHash('sha256').update(`partenaires:${source}`).digest();
}

function chiffrer(clair) {
  const k = cleMaitre();
  if (!k) throw new Error('Aucune clé maîtresse (PARTENAIRES_CLE_MAITRE ou SERVICE_SECRET) : impossible de garder une clé de partenaire');
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', k, iv);
  const donnees = Buffer.concat([c.update(clair, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), donnees.toString('base64')].join(':');
}

function dechiffrer(enveloppe) {
  const k = cleMaitre();
  if (!k || !enveloppe) return null;
  try {
    const [v, iv, tag, donnees] = enveloppe.split(':');
    if (v !== 'v1') return null;
    const d = crypto.createDecipheriv('aes-256-gcm', k, Buffer.from(iv, 'base64'));
    d.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([d.update(Buffer.from(donnees, 'base64')), d.final()]).toString('utf8');
  } catch {
    // Clé maîtresse changée, ou enveloppe altérée : la clé est perdue, pas
    // devinée. Le partenaire passe pour « non configuré ».
    return null;
  }
}

/** Une clé neuve : 32 octets aléatoires, en hexadécimal (64 caractères). */
const nouvelleCle = () => crypto.randomBytes(32).toString('hex');

// ─── Lecture du registre ─────────────────────────────────────────────

// Un cache court : le transmetteur passe toutes les dix secondes, et chaque
// événement reçu consulte le registre. Toute écriture l'invalide.
const DUREE_CACHE_MS = 15000;
let cache = null;

async function tous() {
  if (cache && Date.now() - cache.le < DUREE_CACHE_MS) return cache.liste;
  const { rows } = await db.query(
    `SELECT p.*, COALESCE(array_agg(ts.code ORDER BY ts.code) FILTER (WHERE ts.code IS NOT NULL), '{}') AS services
       FROM partenaires p LEFT JOIN types_services ts ON ts.partenaire_id = p.id
      GROUP BY p.id ORDER BY p.integre DESC, p.libelle`);
  cache = { le: Date.now(), liste: rows };
  return rows;
}

function invalider() { cache = null; }

/** Le partenaire d'après son nom court, tel qu'il arrive dans l'adresse ou l'en-tête. */
async function parSlug(slug) {
  const code = String(slug || '').toUpperCase();
  return (await tous()).find((p) => p.code === code) || null;
}

/** Le partenaire qui instruit cette démarche, ou null si c'est le guichet. */
async function pourService(serviceCode) {
  return (await tous()).find((p) => p.services.includes(serviceCode)) || null;
}

const slug = (p) => p.code.toLowerCase();
const did = (p) => p.did || `did:web:${DOMAINE()}:${p.did_chemin}`;

/** La clé avec laquelle le guichet signe ce qu'il envoie à ce partenaire. */
const cleSortante = (p) => (p.integre ? cleEnv(p.cle_env_sortante) : dechiffrer(p.cle_sortante_chiffree));
/** La clé avec laquelle ce partenaire signe ce qu'il envoie au guichet. */
const cleEntrante = (p) => (p.integre ? cleEnv(p.cle_env_entrante) : dechiffrer(p.cle_entrante_chiffree));

/** D'où ce partenaire lit les pièces d'un dossier. */
function basePieces(p) {
  const ancienne = ANCIENNES_BASES_PIECES[p.code];
  return (ancienne && process.env[ancienne]) || `${BASE_PARTENAIRES()}/${slug(p)}/pieces`;
}

// ─── Parler au partenaire ────────────────────────────────────────────

async function appeler(p, methode, suffixe, corpsObjet = null) {
  const secret = cleSortante(p);
  if (!secret) return { ok: false, status: 503, data: { message: `Partenariat avec « ${p.libelle} » non configuré` } };

  const url = `${p.api_url.replace(/\/+$/, '')}${suffixe}`;
  const chemin = new URL(url).pathname;
  const corps = corpsObjet ? JSON.stringify(corpsObjet) : '';
  try {
    const reponse = await fetch(url, {
      method: methode,
      headers: entetes(secret, 'guichet', methode, chemin, corps),
      body: corpsObjet ? corps : undefined,
      signal: AbortSignal.timeout(10000),
    });
    const data = await reponse.json().catch(() => ({}));
    return { ok: reponse.ok, status: reponse.status, data };
  } catch (err) {
    return { ok: false, status: 0, data: { message: `${p.libelle} injoignable : ${err.message}` } };
  }
}

/** Dépôt d'un dossier — idempotent chez le partenaire (même référence, même dossier). */
const transmettreDossier = (p, dossier) => appeler(p, 'POST', '/dossiers', dossier);
/** Relecture de l'état d'un dossier, si un événement a manqué. */
const etatDossier = (p, reference) => appeler(p, 'GET', `/dossiers/ref/${encodeURIComponent(reference)}`);

/** Le partenaire répond-il ? Son point de santé n'est pas signé. */
async function sante(p) {
  const debut = Date.now();
  try {
    const r = await fetch(`${p.api_url.replace(/\/+$/, '')}/health`, { signal: AbortSignal.timeout(3000) });
    const data = await r.json().catch(() => ({}));
    return { joignable: r.ok || r.status < 500, base: data?.base || null, latence_ms: Date.now() - debut,
             erreur: r.ok ? undefined : `HTTP ${r.status}` };
  } catch (err) {
    return { joignable: false, base: null, latence_ms: null, erreur: err.cause?.code || err.name || 'injoignable' };
  }
}

/**
 * La requête vient-elle bien de ce partenaire ? Rend true si elle a été
 * refusée (réponse envoyée) — la signature, avant même de lire le contenu.
 */
async function refuser(req, res) {
  const p = await parSlug(req.params.partenaire);
  if (!p || req.headers['x-partenaire'] !== slug(p)) {
    res.status(401).json({ success: false, message: 'Partenaire non reconnu' });
    return { refuse: true };
  }
  const verdict = verifier(cleEntrante(p), {
    horodatage: req.headers['x-horodatage'],
    signature:  req.headers['x-signature'],
    methode:    req.method,
    chemin:     req.originalUrl,
    corps:      req.corpsBrut || '',
  });
  if (!verdict.ok) {
    console.warn(`[partenaire] requête de « ${p.code} » refusée — ${verdict.raison}`);
    res.status(verdict.code).json({ success: false, message: verdict.raison });
    return { refuse: true };
  }
  return { refuse: false, partenaire: p };
}

module.exports = {
  tous, invalider, parSlug, pourService, slug, did, cleSortante, cleEntrante, basePieces,
  transmettreDossier, etatDossier, sante, refuser, chiffrer, nouvelleCle,
};
