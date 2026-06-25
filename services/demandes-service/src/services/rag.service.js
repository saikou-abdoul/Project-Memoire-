// ══════════════════════════════════════════════════════════════
// ASSISTANT RAG — Retrieval-Augmented Generation
// Récupère les passages pertinents du catalogue de services (corpus
// officiel) puis génère une réponse ancrée et sourcée.
//
// Pipeline RAG :
//   1. INDEXATION  : le catalogue est découpé en "chunks" (passages)
//   2. RÉCUPÉRATION : scoring lexical question ↔ chunks (TF + champs pondérés)
//   3. GÉNÉRATION  : réponse composée à partir des passages récupérés,
//                    avec citation de la source (service + ministère)
//
// Conçu pour fonctionner sans LLM externe (démontrable hors-ligne). La
// fonction genererReponse() peut être remplacée par un appel LLM en passant
// les `chunks` récupérés comme contexte (vrai RAG génératif).
// ══════════════════════════════════════════════════════════════
const db    = require('../config/database');
const axios = require('axios');

// ── Configuration LLM (Groq) ──────────────────────────────────
// Si GROQ_API_KEY est défini → génération neuronale (Groq, compatible OpenAI).
// Sinon → repli automatique sur la génération par gabarit (hors-ligne).
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_MODEL   = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
const GROQ_URL     = 'https://api.groq.com/openai/v1/chat/completions';

// ── Outils linguistiques (français) ───────────────────────────
const STOPWORDS = new Set([
  'le','la','les','un','une','des','de','du','d','l','et','ou','a','à','au','aux',
  'en','dans','pour','par','sur','avec','sans','est','sont','ce','cet','cette','ces',
  'je','tu','il','elle','on','nous','vous','ils','mon','ma','mes','votre','vos',
  'que','qui','quoi','quel','quelle','quels','quelles','comment','combien','quand','où',
  'faut','dois','doit','puis','peux','peut','avoir','être','faire','obtenir','besoin',
  'mon','se','sa','son','ses','y','ne','pas','plus','moins','très','si','comme','aussi',
]);

function normaliser(texte) {
  return (texte || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '') // retire les accents
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

// Synonymes / acronymes par service — améliorent la récupération
// (ex. « CNI » n'apparaît pas dans le libellé « Carte Nationale d'Identité »)
const SYNONYMES = {
  CNI:             'cni carte identite piece identite carte nationale',
  PASSEPORT:       'passeport voyage international titre voyage voyager etranger frontiere',
  ACTE_NAISSANCE:  'acte naissance certificat naissance extrait naissance etat civil bebe enfant nouveau ne accouchement naitre declaration',
  ATTESTATION_RES: 'attestation residence domicile justificatif domicile certificat residence habiter loger adresse demenager',
  PERMIS_CONDUIRE: 'permis conduire conduite voiture moto vehicule route auto ecole chauffeur',
};

// ── 1. INDEXATION : construit les chunks depuis le catalogue ───
async function construireCorpus() {
  const { rows } = await db.query(
    `SELECT code, libelle, ministere, description, description_longue,
            documents_requis, prerequis, etapes, faq, cout, validite, delai_traitement
     FROM types_services WHERE actif = true`
  );

  const chunks = [];
  for (const s of rows) {
    // "sujet" = ce qui désigne le service lui-même (libellé + code + synonymes).
    // Un terme qui matche ici est un signal fort que le service EST le sujet,
    // bien plus fiable que le même terme apparaissant dans une liste de documents.
    const sujet = new Set(normaliser(`${s.libelle} ${s.code} ${SYNONYMES[s.code] || ''}`));
    const base = { service_code: s.code, service_libelle: s.libelle, ministere: s.ministere, sujet };

    // Chunk description générale (enrichi du code + synonymes pour la récupération)
    chunks.push({
      ...base, type: 'description',
      texte: `${s.libelle}. ${SYNONYMES[s.code] || ''} ${s.description_longue || s.description || ''} Ministère : ${s.ministere}.`,
    });

    // Chunk infos pratiques (coût, délai, validité)
    chunks.push({
      ...base, type: 'infos',
      texte: `${s.libelle} coût ${s.cout || 'gratuit'} délai ${s.delai_traitement} jours validité ${s.validite || 'non précisée'}`,
    });

    // Chunk documents requis
    const docs = [...(s.documents_requis || []), ...(s.prerequis || [])];
    if (docs.length) {
      chunks.push({ ...base, type: 'documents', liste: docs,
        texte: `Documents requis pour ${s.libelle} : ${docs.join(', ')}` });
    }

    // Chunk étapes
    if ((s.etapes || []).length) {
      chunks.push({ ...base, type: 'etapes', liste: s.etapes,
        texte: `Étapes pour ${s.libelle} : ${s.etapes.map((e) => `${e.titre} ${e.description}`).join('. ')}` });
    }

    // Un chunk par question/réponse de la FAQ (granularité fine)
    for (const f of s.faq || []) {
      chunks.push({ ...base, type: 'faq', question: f.question, reponse: f.reponse,
        texte: `${f.question} ${f.reponse}` });
    }
  }
  return chunks;
}

// ── 2. RÉCUPÉRATION : score lexical question ↔ chunk ──────────
function scorer(tokensQuestion, chunk) {
  const tokensChunk = normaliser(chunk.texte);
  if (!tokensChunk.length) return 0;

  const tf = {};
  for (const t of tokensChunk) tf[t] = (tf[t] || 0) + 1;

  let score = 0;
  for (const q of tokensQuestion) {
    if (tf[q]) score += 1 + Math.log(1 + tf[q]); // présence + fréquence atténuée
  }
  // Bonus FORT si le terme désigne le sujet du service (libellé/code/synonyme)
  // → évite qu'un mot présent dans la liste de documents d'un AUTRE service gagne
  if (chunk.sujet) {
    for (const q of tokensQuestion) if (chunk.sujet.has(q)) score += 3;
  }

  // Légère préférence aux FAQ (réponses directes)
  if (chunk.type === 'faq') score *= 1.1;

  return score;
}

function recuperer(question, corpus, k = 4) {
  const tokens = normaliser(question);
  if (!tokens.length) return [];
  return corpus
    .map((c) => ({ chunk: c, score: scorer(tokens, c) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

// ── 3. GÉNÉRATION : réponse ancrée à partir des passages ──────
function detecterIntention(question) {
  // Détection sur la question brute (accents retirés) — SANS retrait des mots
  // vides, car « comment », « combien »… portent justement l'intention.
  const q = (question || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (/document|piece|fournir|joindre|apporter|dossier/.test(q))      return 'documents';
  if (/cout|prix|gratuit|payer|tarif|montant|cher/.test(q))          return 'cout';
  if (/delai|temps|duree|combien de temps|combien de jour|long/.test(q)) return 'delai';
  if (/etape|procedure|demarche|comment|obtenir|deroule|faire|proceder/.test(q)) return 'etapes';
  return 'general';
}

function genererReponse(question, resultats, corpus = []) {
  if (!resultats.length) {
    return {
      answer: "Je n'ai pas trouvé d'information correspondant à votre question dans le catalogue officiel des services. Reformulez votre question ou consultez la liste des services (CNI, passeport, acte de naissance, attestation de résidence, permis de conduire).",
      sources: [],
      confidence: 'aucune',
    };
  }

  // Service dominant = celui qui cumule le plus de score parmi les top chunks
  const parService = {};
  for (const { chunk, score } of resultats) {
    parService[chunk.service_code] ??= { score: 0, chunks: [], meta: chunk };
    parService[chunk.service_code].score += score;
    parService[chunk.service_code].chunks.push(chunk);
  }
  const dominant = Object.values(parService).sort((a, b) => b.score - a.score)[0];
  const { service_libelle, ministere } = dominant.meta;
  const intention = detecterIntention(question);

  // Génération : l'intention explicite prime ; sinon réponse FAQ directe ; sinon synthèse
  const meilleur = resultats[0].chunk;
  // Tous les passages du service dominant (pas seulement ceux récupérés)
  const serviceChunks = corpus.filter((c) => c.service_code === dominant.meta.service_code);
  const get = (type) => serviceChunks.find((c) => c.type === type);
  let answer;

  if (intention === 'documents' && get('documents')) {
    answer = `Pour « ${service_libelle} », les documents requis sont :\n` +
             get('documents').liste.map((d) => `• ${d}`).join('\n');
  } else if (intention === 'etapes' && get('etapes')) {
    answer = `Voici les étapes pour « ${service_libelle} » :\n` +
             get('etapes').liste.map((e, i) => `${i + 1}. ${e.titre} — ${e.description}`).join('\n');
  } else if ((intention === 'cout' || intention === 'delai') && get('infos')) {
    answer = `Pour « ${service_libelle} » : ${get('infos').texte.replace(service_libelle, '').trim()}.`;
  } else if (meilleur.type === 'faq' && meilleur.service_code === dominant.meta.service_code) {
    // Pas d'intention structurée → la FAQ la plus pertinente répond directement
    answer = `${meilleur.reponse}`;
  } else {
    const desc = get('description');
    answer = desc ? desc.texte : meilleur.texte;
    const docs = get('documents');
    if (docs) answer += `\n\nDocuments requis : ${docs.liste.join(', ')}.`;
  }

  // Sources citées (services référencés dans les top chunks)
  const sources = [...new Set(resultats.map((r) => `${r.chunk.service_libelle} — ${r.chunk.ministere}`))];
  const confidence = resultats[0].score >= 3 ? 'élevée' : resultats[0].score >= 1.5 ? 'moyenne' : 'faible';

  return { answer, sources, confidence, service_code: dominant.meta.service_code };
}

// ── Point d'entrée ────────────────────────────────────────────
// ── 3 bis. GÉNÉRATION NEURONALE (Groq) ────────────────────────
// Même principe RAG : les passages RÉCUPÉRÉS deviennent le contexte du LLM.
// La génération est "augmentée par la récupération" — le modèle ne répond
// qu'à partir du référentiel officiel, pas de ses connaissances générales.
// Guide opérationnel destiné aux AGENTS (ancré dans l'application réelle)
const GUIDE_AGENT =
  "GUIDE AGENT — opérations sur la plateforme :\n" +
  "• Traiter une demande : dans le tableau « Demandes », bouton ✅ pour valider, " +
  "❌ pour rejeter (motif obligatoire), 👁 pour ouvrir le détail (pièces jointes, " +
  "formulaire rempli, historique des actions).\n" +
  "• Valider avec document : joindre le PDF officiel signé rend le document " +
  "téléchargeable par le citoyen ; sans PDF, le citoyen est invité au retrait au guichet.\n" +
  "• Filtrer les demandes par statut (En attente, En cours, Validées, Rejetées) " +
  "via le menu déroulant.\n" +
  "• Pré-inscriptions (ADMIN) : bouton « Pré-inscriptions » → valider assigne " +
  "automatiquement un UIN au citoyen (à lui communiquer par SMS), ou rejeter avec motif.\n" +
  "• Gestion des agents (ADMIN) : créer un compte (génère un mot de passe temporaire), " +
  "activer/désactiver un agent, réinitialiser son mot de passe.\n" +
  "• Tableau de bord : KPIs (total, en attente, en cours, validées, rejetées), " +
  "répartition par service, soumissions des 7 derniers jours.";

// Statistiques EN DIRECT du registre (pour les questions chiffrées des agents)
async function statsEnDirect() {
  const { rows: [r] } = await db.query(`
    SELECT
      (SELECT COUNT(*) FROM citoyens)                                  AS citoyens,
      (SELECT COUNT(*) FROM demandes)                                  AS demandes,
      (SELECT COUNT(*) FROM demandes WHERE statut = 'EN_ATTENTE')      AS en_attente,
      (SELECT COUNT(*) FROM demandes WHERE statut = 'EN_COURS')        AS en_cours,
      (SELECT COUNT(*) FROM demandes WHERE statut = 'VALIDE')          AS valides,
      (SELECT COUNT(*) FROM demandes WHERE statut = 'REJETE')          AS rejetes,
      (SELECT COUNT(*) FROM pre_inscriptions WHERE statut='EN_ATTENTE') AS preinsc_attente
  `);
  return `STATISTIQUES EN DIRECT du registre :\n` +
    `Citoyens enregistrés : ${r.citoyens}\n` +
    `Demandes : ${r.demandes} (en attente ${r.en_attente}, en cours ${r.en_cours}, ` +
    `validées ${r.valides}, rejetées ${r.rejetes})\n` +
    `Pré-inscriptions en attente : ${r.preinsc_attente}`;
}

async function genererReponseLLM(question, resultats, history = [], role = 'CITOYEN') {
  const estAgent = role === 'AGENT' || role === 'ADMIN';

  let contexte = resultats.length
    ? resultats
        .map((r, i) => `[${i + 1}] (${r.chunk.service_libelle} — ${r.chunk.ministere})\n${r.chunk.texte}`)
        .join('\n\n')
    : '(aucun service du catalogue ne correspond à cette question)';

  if (estAgent) {
    // Contexte AGENT : guide opérationnel + statistiques en direct
    contexte += `\n\n${GUIDE_AGENT}`;
    try { contexte += `\n\n${await statsEnDirect()}`; } catch { /* stats indispo */ }
  } else if (resultats.length) {
    // Contexte CITOYEN : parcours numérique sur la plateforme
    const svc = resultats[0].chunk.service_libelle;
    contexte +=
      `\n\nPARCOURS SUR LA PLATEFORME (Guichet Unique numérique) pour « ${svc} » :\n` +
      `1. Ouvrir l'onglet « Services » de la plateforme.\n` +
      `2. Sélectionner « ${svc} », puis cliquer sur « Faire une demande ».\n` +
      `3. Remplir le formulaire en ligne et téléverser les pièces justificatives demandées.\n` +
      `4. Confirmer le partage des données (consentement), puis soumettre.\n` +
      `5. Suivre l'avancement dans « Mes demandes » et télécharger le document une fois validé.`;
  }

  const dejaEngagee = history.some((m) => (m.role === 'assistant' || m.role === 'bot'));
  const rappelConv = dejaEngagee
    ? "La conversation est déjà engagée : NE recommence PAS par « Bonjour », ne te présente pas de nouveau, va droit au but. "
    : "C'est le premier message : tu peux saluer brièvement une seule fois. ";

  const systeme = estAgent
    ? // ── Assistant des AGENTS / ADMINS ──
      "Tu es l'assistant des AGENTS administratifs du Guichet Unique de la République " +
      "de Guinée. Tu aides l'agent dans son travail quotidien : traiter les demandes " +
      "(valider/rejeter), gérer les pré-inscriptions et les comptes agents, et " +
      "interpréter les statistiques du registre. Réponds en français, de façon " +
      "professionnelle et concise. " + rappelConv +
      "Pour les opérations, appuie-toi sur le « GUIDE AGENT » du contexte. " +
      "Pour les questions chiffrées (combien de demandes, en attente…), utilise les " +
      "« STATISTIQUES EN DIRECT » du contexte. Si l'agent pose une question sur un " +
      "service (pour renseigner un citoyen), tu peux aussi répondre à partir du contexte " +
      "service. N'invente jamais de chiffre ni de procédure."
    : // ── Assistant des CITOYENS ──
      "Tu es l'assistant virtuel du Guichet Unique NUMÉRIQUE de la République de Guinée — " +
      "une plateforme en ligne où les citoyens font leurs démarches à distance. " +
      "Réponds en français, de façon claire et concise. " + rappelConv +
      "IMPORTANT : guide TOUJOURS l'usager à effectuer sa démarche EN LIGNE sur la " +
      "plateforme en suivant le « PARCOURS SUR LA PLATEFORME » fourni dans le contexte " +
      "(onglet Services → Faire une demande → soumettre les pièces en ligne → suivre dans " +
      "Mes demandes). Ne mentionne un déplacement physique QUE s'il est réellement " +
      "indispensable (ex. prise d'empreintes biométriques pour la CNI ou le passeport). " +
      "Pour toute question portant sur un service, réponds UNIQUEMENT à partir du " +
      "CONTEXTE officiel fourni ; si l'information ne s'y trouve pas, dis-le honnêtement. " +
      "N'invente jamais de procédure, de coût ou de délai.";

  // Messages = system + historique récent + contexte récupéré + question courante
  const messages = [{ role: 'system', content: systeme }];
  for (const m of history.slice(-8)) {
    messages.push({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text });
  }
  messages.push({ role: 'user', content: `CONTEXTE OFFICIEL (pour ma question) :\n${contexte}\n\nMA QUESTION : ${question}` });

  const { data } = await axios.post(
    GROQ_URL,
    { model: GROQ_MODEL, temperature: 0.2, max_tokens: 400, messages },
    { headers: { Authorization: `Bearer ${GROQ_API_KEY}`, 'Content-Type': 'application/json' }, timeout: 15000 }
  );

  const answer = data.choices?.[0]?.message?.content?.trim();
  if (!answer) throw new Error('Réponse LLM vide');

  // Sources : citées seulement pour les citoyens et si des passages service
  // ont réellement été récupérés (côté agent, la réponse est opérationnelle).
  // `estAgent` est déjà défini en haut de la fonction.
  const sources = (!estAgent && resultats.length)
    ? [...new Set(resultats.map((r) => `${r.chunk.service_libelle} — ${r.chunk.ministere}`))]
    : [];
  return { answer, sources, confidence: 'LLM (Groq)', generateur: GROQ_MODEL };
}

// ── Point d'entrée ────────────────────────────────────────────
async function repondre(question, history = [], role = 'CITOYEN') {
  const corpus = await construireCorpus();

  // Récupération CONTEXTUELLE : pour les réponses courtes (« oui », « la CNI »),
  // on enrichit la requête avec les derniers messages utilisateur pour retrouver
  // le bon service même si la question seule ne contient pas de mot-clé.
  const recentUser = history.filter((m) => m.role === 'user').slice(-2).map((m) => m.text).join(' ');
  const requete    = `${recentUser} ${question}`.trim();
  const resultats  = recuperer(requete, corpus, 4);

  // Avec clé Groq : le LLM gère tout (salutations + questions, ancrées dans le
  // contexte récupéré, adapté au rôle). Repli sur gabarit en cas d'erreur.
  if (GROQ_API_KEY) {
    try {
      return await genererReponseLLM(question, resultats, history, role);
    } catch (err) {
      console.error('[RAG] Groq indisponible, repli sur gabarit :', err.message);
    }
  }
  return genererReponse(question, resultats, corpus);
}

module.exports = { repondre, construireCorpus, recuperer, normaliser };
