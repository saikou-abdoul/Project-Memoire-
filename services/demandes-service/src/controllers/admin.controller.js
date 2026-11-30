// ══════════════════════════════════════════════════════════════
// L'ADMINISTRATION DU GUICHET — le catalogue et les partenaires
//
// Le catalogue : l'administrateur ajuste ce que le citoyen lit (libellé,
// description, délai, coût…) et peut retirer une démarche du catalogue.
// Il n'en crée pas : chaque code de service est câblé ailleurs (formulaire,
// transmission à l'autorité, gabarit du document) — un code nouveau
// n'aurait rien derrière lui.
//
// Les partenaires : les autorités qui instruisent et signent pour le
// guichet, inscrites au registre (migration 023). L'administrateur les
// ajoute, les modifie, les suspend ; leurs clés ne s'affichent qu'à leur
// création ou leur renouvellement, jamais ensuite.
// ══════════════════════════════════════════════════════════════
const db = require('../config/database');

const COLONNES_SERVICE = `id, code, libelle, description, ministere, delai_traitement,
  cout, validite, mode_retrait, actif, vues, created_at`;

exports.listerServices = async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT ${COLONNES_SERVICE},
              (SELECT count(*)::int FROM demandes d WHERE d.type_service_id = ts.id) AS demandes,
              (SELECT count(*)::int FROM demandes d WHERE d.type_service_id = ts.id
                 AND d.statut IN ('EN_ATTENTE', 'TRANSMISE', 'EN_COURS')) AS en_cours
         FROM types_services ts ORDER BY libelle`);
    return res.json({ success: true, services: rows });
  } catch (err) {
    console.error('[admin] catalogue :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// La fiche complète d'une démarche, telle que le citoyen la lit — retirée
// ou non, et sans compter la consultation dans les vues du catalogue.
exports.detailService = async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT ${COLONNES_SERVICE}, description_longue, documents_requis, prerequis,
              etapes, faq, services_lies, taux_reussite,
              (SELECT count(*)::int FROM demandes d WHERE d.type_service_id = ts.id) AS demandes,
              (SELECT count(*)::int FROM demandes d WHERE d.type_service_id = ts.id
                 AND d.statut IN ('EN_ATTENTE', 'TRANSMISE', 'EN_COURS')) AS en_cours,
              (SELECT count(*)::int FROM demandes d WHERE d.type_service_id = ts.id
                 AND d.statut = 'VALIDE') AS delivrees,
              (SELECT count(*)::int FROM demandes d WHERE d.type_service_id = ts.id
                 AND d.statut = 'REJETE') AS rejetees
         FROM types_services ts WHERE code = $1`, [req.params.code]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Service introuvable' });
    return res.json({ success: true, service: rows[0] });
  } catch (err) {
    console.error('[admin] détail de service :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// Les champs que l'administrateur peut retoucher, et leur longueur maximale
// (celle des colonnes). null : texte libre.
const CHAMPS_TEXTE = { libelle: 200, description: null, ministere: 150, cout: 100, validite: 100 };

exports.modifierService = async (req, res) => {
  const corps = req.body || {};
  const sets = [];
  const valeurs = [];
  const erreurs = [];

  for (const [champ, max] of Object.entries(CHAMPS_TEXTE)) {
    if (!(champ in corps)) continue;
    const v = String(corps[champ] ?? '').trim();
    if (champ === 'libelle' && !v) { erreurs.push('libellé requis'); continue; }
    if (max && v.length > max) { erreurs.push(`${champ} : ${max} caractères au plus`); continue; }
    valeurs.push(v || null);
    sets.push(`${champ} = $${valeurs.length}`);
  }
  if ('delai_traitement' in corps) {
    const n = Number(corps.delai_traitement);
    if (!Number.isInteger(n) || n < 0 || n > 365) erreurs.push('délai : nombre de jours entre 0 et 365');
    else { valeurs.push(n); sets.push(`delai_traitement = $${valeurs.length}`); }
  }
  if (erreurs.length) return res.status(400).json({ success: false, message: erreurs.join(' ; ') });
  if (!sets.length) return res.status(400).json({ success: false, message: 'Aucun champ à modifier' });

  try {
    valeurs.push(req.params.code);
    const { rows } = await db.query(
      `UPDATE types_services SET ${sets.join(', ')} WHERE code = $${valeurs.length}
       RETURNING ${COLONNES_SERVICE}`, valeurs);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Service introuvable' });
    return res.json({ success: true, service: rows[0] });
  } catch (err) {
    console.error('[admin] modification de service :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// Retirer une démarche du catalogue : plus de nouvelle demande (le dépôt
// exige un service actif). Les demandes déjà déposées suivent leur cours.
exports.basculerService = async (req, res) => {
  try {
    const { rows } = await db.query(
      `UPDATE types_services SET actif = NOT COALESCE(actif, true) WHERE code = $1
       RETURNING ${COLONNES_SERVICE}`, [req.params.code]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Service introuvable' });
    return res.json({ success: true, service: rows[0] });
  } catch (err) {
    console.error('[admin] bascule de service :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ── LES PARTENAIRES ───────────────────────────────────────────
// Le registre (table `partenaires`, voir partenaires.registre.js). Deux
// sortes de partenaires :
//   intégré   la mairie et le centre SIGPC : leur format de dossier est dans
//             le code, leurs clés dans la configuration du serveur. On n'en
//             change que le nom, le rôle et l'adresse ;
//   raccordé  ajouté ici : clés générées par le guichet, montrées UNE fois,
//             gardées chiffrées ; dossier au format générique.
// Chaque changement est inscrit au journal (journal_partenaires).
const registre = require('../services/partenaires.registre');

// Les consentements que le citoyen peut donner (auth-service,
// SERVICES_CONSENTEMENTS) — hors celui du guichet lui-même.
const CONSENTEMENTS = {
  MAIRIE: 'Mairie',
  MINISTERE_INTERIEUR: "Ministère de l'Intérieur",
  MINISTERE_JUSTICE: 'Ministère de la Justice',
  MINISTERE_AFF_ETRANGERES: 'Ministère des Affaires Étrangères',
  MINISTERE_TRANSPORTS: 'Ministère des Transports',
};

// D'où un partenaire joint le guichet : l'adresse publique de la passerelle.
const GUICHET_PUBLIC = () => (process.env.GUICHET_URL_PUBLIQUE || 'http://localhost:3000').replace(/\/+$/, '');

/** Ce qu'un partenaire doit savoir pour se raccorder — jamais ses clés. */
function raccordement(p) {
  const base = `${GUICHET_PUBLIC()}/api/demandes/partenaires/${registre.slug(p)}`;
  return {
    en_tete_partenaire: registre.slug(p),
    url_evenements: `${base}/evenements`,
    url_pieces: `${base}/pieces/{reference}/{fichier}`,
    url_depot: `${p.api_url.replace(/\/+$/, '')}/dossiers`,
    signature: 'HMAC-SHA256 de « horodatage \\n MÉTHODE \\n chemin \\n corps », en-têtes X-Partenaire, X-Horodatage, X-Signature (sha256=…)',
  };
}

async function journal(client, p, action, details, adminId) {
  await client.query(
    `INSERT INTO journal_partenaires (partenaire_id, code, action, details, admin_id)
     VALUES ($1, $2, $3, $4::jsonb, $5)`,
    [p.id || null, p.code, action, details ? JSON.stringify(details) : null, adminId || null]);
}

exports.partenaires = async (req, res) => {
  try {
    registre.invalider();
    const liste = await registre.tous();
    const resultats = await Promise.all(liste.map(async (p) => {
      const [etat, demandes, evenements, services, historique] = await Promise.all([
        registre.sante(p),
        db.query(
          `SELECT count(*) FILTER (WHERE d.statut = 'EN_ATTENTE')::int               AS a_transmettre,
                  count(*) FILTER (WHERE d.statut IN ('TRANSMISE', 'EN_COURS'))::int AS chez_le_partenaire,
                  count(*) FILTER (WHERE d.statut = 'VALIDE')::int                   AS delivrees,
                  count(*) FILTER (WHERE d.statut = 'REJETE')::int                   AS rejetees
             FROM demandes d JOIN types_services ts ON ts.id = d.type_service_id
            WHERE ts.partenaire_id = $1
              -- Un partenaire raccordé ne compte que ce qui a été déposé
              -- depuis son ajout : avant, le guichet traitait ces démarches.
              AND ($2 OR d.date_soumission >= $3)`, [p.id, p.integre, p.cree_le]),
        db.query(
          `SELECT count(*)::int AS total,
                  count(*) FILTER (WHERE recu_le >= NOW() - INTERVAL '7 days')::int AS sept_jours,
                  max(recu_le) AS dernier
             FROM evenement_partenaire_recu WHERE partenaire = $1`, [p.code]),
        db.query('SELECT code, libelle, actif FROM types_services WHERE partenaire_id = $1 ORDER BY libelle', [p.id]),
        db.query(
          `SELECT action, details, cree_le FROM journal_partenaires
            WHERE code = $1 ORDER BY id DESC LIMIT 5`, [p.code]),
      ]);
      return {
        id: p.id,
        code: p.code,
        libelle: p.libelle,
        role: p.role,
        api: p.api_url,
        did: registre.did(p),
        did_saisi: p.did,
        integre: p.integre,
        actif: p.actif,
        consentement_code: p.consentement_code,
        types_documents: p.types_documents,
        // Supprimable tant qu'il n'a jamais rien reçu ni envoyé
        supprimable: !p.integre && !p.premiere_transmission && evenements.rows[0].total === 0,
        // Seulement si la clé est utilisable — jamais sa valeur.
        cles: [
          { sens: 'guichet vers partenaire', definie: Boolean(registre.cleSortante(p)) },
          { sens: 'partenaire vers guichet', definie: Boolean(registre.cleEntrante(p)) },
        ],
        cles_env: p.integre ? [p.cle_env_sortante, p.cle_env_entrante] : null,
        sante: etat,
        services: services.rows,
        demandes: demandes.rows[0],
        evenements: evenements.rows[0],
        journal: historique.rows,
        raccordement: raccordement(p),
      };
    }));
    // Les démarches qu'un nouveau partenaire peut se voir confier : celles
    // que le guichet traite encore lui-même.
    const { rows: libres } = await db.query(
      'SELECT code, libelle FROM types_services WHERE partenaire_id IS NULL ORDER BY libelle');
    return res.json({ success: true, genere_le: new Date().toISOString(), partenaires: resultats,
                      services_disponibles: libres, consentements: CONSENTEMENTS });
  } catch (err) {
    console.error('[admin] partenaires :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};

// ─── Saisie d'un partenaire ──────────────────────────────────────────

const RE_CODE = /^[A-Z][A-Z0-9_]{1,19}$/;
const RE_TYPE = /^[A-Z][A-Za-z0-9]{2,49}$/;
const RE_DID = /^did:[a-z0-9]+:[A-Za-z0-9._:%-]+$/;

function urlValide(u) {
  try { const x = new URL(u); return ['http:', 'https:'].includes(x.protocol); } catch { return false; }
}

/**
 * Lit et vérifie les champs d'un partenaire. `existant` : le partenaire
 * modifié (null à la création). Rend { valeurs } ou { erreur }.
 */
async function lireSaisie(corps, existant) {
  const v = {};
  const erreurs = [];
  const texte = (k) => (k in corps ? String(corps[k] ?? '').trim() : undefined);

  if (!existant) {
    v.code = String(corps.code || '').trim().toUpperCase();
    if (!RE_CODE.test(v.code)) erreurs.push('code : 2 à 20 lettres majuscules, chiffres ou _, commençant par une lettre');
    if (v.code === 'GUICHET') erreurs.push('code : « GUICHET » est réservé');
  }
  const libelle = texte('libelle');
  if (libelle !== undefined || !existant) {
    if (!libelle || libelle.length > 150) erreurs.push('nom : requis, 150 caractères au plus');
    else v.libelle = libelle;
  }
  const role = texte('role');
  if (role !== undefined) v.role = role ? role.slice(0, 500) : null;
  const apiUrl = texte('api_url');
  if (apiUrl !== undefined || !existant) {
    if (!apiUrl || !urlValide(apiUrl)) erreurs.push('adresse de l\'API : une URL http(s) complète');
    else v.api_url = apiUrl.replace(/\/+$/, '');
  }

  // Ce qui suit ne se change pas sur un partenaire intégré : son format de
  // dossier, ses clés et son vérificateur en dépendent dans le code.
  const verrouille = existant?.integre;
  const did = texte('did');
  if (did !== undefined && !verrouille) {
    if (!RE_DID.test(did) || did.length > 255) erreurs.push('DID : de la forme did:web:domaine:chemin');
    else v.did = did;
  } else if (!existant) erreurs.push('DID : requis — celui sous lequel le partenaire signe ses documents');

  const consentement = texte('consentement_code');
  if (consentement !== undefined && !verrouille) {
    if (!CONSENTEMENTS[consentement]) erreurs.push('consentement : choisir parmi la liste');
    else v.consentement_code = consentement;
  } else if (!existant) erreurs.push('consentement : requis');

  if ('types_documents' in corps && !verrouille) {
    const types = (Array.isArray(corps.types_documents) ? corps.types_documents : String(corps.types_documents).split(','))
      .map((t) => String(t).trim()).filter(Boolean);
    if (!types.length || types.some((t) => !RE_TYPE.test(t))) {
      erreurs.push('types de document : au moins un, en CamelCase (ex. CarteIdentite)');
    } else v.types_documents = [...new Set(types)];
  } else if (!existant) erreurs.push('types de document : au moins un');

  if ('services' in corps && !verrouille) {
    const codes = [...new Set((corps.services || []).map(String))];
    const { rows } = await db.query(
      'SELECT code, partenaire_id FROM types_services WHERE code = ANY($1)', [codes]);
    if (rows.length !== codes.length) erreurs.push('démarches : code inconnu');
    const prises = rows.filter((r) => r.partenaire_id && r.partenaire_id !== existant?.id);
    if (prises.length) erreurs.push(`démarches déjà confiées à un autre partenaire : ${prises.map((r) => r.code).join(', ')}`);
    v.services = codes;
  }

  return erreurs.length ? { erreur: erreurs.join(' ; ') } : { valeurs: v };
}

async function confierServices(client, partenaireId, codes) {
  await client.query(
    'UPDATE types_services SET partenaire_id = NULL WHERE partenaire_id = $1 AND NOT (code = ANY($2))',
    [partenaireId, codes]);
  await client.query(
    'UPDATE types_services SET partenaire_id = $1 WHERE code = ANY($2) AND partenaire_id IS NULL',
    [partenaireId, codes]);
}

async function chargerPartenaire(code) {
  const { rows } = await db.query('SELECT * FROM partenaires WHERE code = $1', [String(code).toUpperCase()]);
  return rows[0] || null;
}

exports.creerPartenaire = async (req, res) => {
  const { valeurs: v, erreur } = await lireSaisie(req.body || {}, null);
  if (erreur) return res.status(400).json({ success: false, message: erreur });

  let cles;
  try {
    cles = { sortante: registre.nouvelleCle(), entrante: registre.nouvelleCle() };
    cles.sortanteChiffree = registre.chiffrer(cles.sortante);
    cles.entranteChiffree = registre.chiffrer(cles.entrante);
  } catch (err) {
    return res.status(503).json({ success: false, message: err.message });
  }

  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO partenaires (code, libelle, role, api_url, did, consentement_code, types_documents,
                                integre, cle_sortante_chiffree, cle_entrante_chiffree)
       VALUES ($1, $2, $3, $4, $5, $6, $7, FALSE, $8, $9) RETURNING *`,
      [v.code, v.libelle, v.role || null, v.api_url, v.did, v.consentement_code, v.types_documents,
       cles.sortanteChiffree, cles.entranteChiffree]);
    const p = rows[0];
    if (v.services?.length) await confierServices(client, p.id, v.services);
    await journal(client, p, 'CREE', { libelle: p.libelle, api_url: p.api_url, did: p.did,
                                       services: v.services || [] }, req.user?.id);
    await client.query('COMMIT');
    registre.invalider();
    // Les clés, cette fois seulement : le guichet ne les montrera plus.
    return res.status(201).json({ success: true, partenaire: { code: p.code, libelle: p.libelle },
      cles: { guichet_vers_partenaire: cles.sortante, partenaire_vers_guichet: cles.entrante },
      raccordement: raccordement(p) });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.code === '23505') return res.status(409).json({ success: false, message: 'Ce code est déjà pris' });
    console.error('[admin] création de partenaire :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  } finally {
    client.release();
  }
};

exports.modifierPartenaire = async (req, res) => {
  const p = await chargerPartenaire(req.params.code);
  if (!p) return res.status(404).json({ success: false, message: 'Partenaire introuvable' });
  const { valeurs: v, erreur } = await lireSaisie(req.body || {}, p);
  if (erreur) return res.status(400).json({ success: false, message: erreur });

  // Changer l'adresse détourne les dossiers des citoyens — identité, pièces
  // — vers une autre machine : il faut le confirmer en retapant le code.
  if (v.api_url && v.api_url !== p.api_url && req.body?.confirmation !== p.code) {
    return res.status(428).json({ success: false, confirmation_requise: true,
      message: `Changer l'adresse de « ${p.libelle} » : retapez son code (${p.code}) pour confirmer` });
  }

  const champs = ['libelle', 'role', 'api_url', 'did', 'consentement_code', 'types_documents']
    .filter((k) => k in v && JSON.stringify(v[k]) !== JSON.stringify(p[k]));
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    if (champs.length) {
      await client.query(
        `UPDATE partenaires SET ${champs.map((k, i) => `${k} = $${i + 2}`).join(', ')}, modifie_le = NOW()
          WHERE id = $1`, [p.id, ...champs.map((k) => v[k])]);
    }
    if (v.services) await confierServices(client, p.id, v.services);
    const details = Object.fromEntries(champs.map((k) => [k, { avant: p[k], apres: v[k] }]));
    if (v.services) details.services = v.services;
    if (Object.keys(details).length) await journal(client, p, 'MODIFIE', details, req.user?.id);
    await client.query('COMMIT');
    registre.invalider();
    return res.json({ success: true, modifies: Object.keys(details) });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[admin] modification de partenaire :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  } finally {
    client.release();
  }
};

// Suspendre : plus aucune transmission ; ses événements sur les dossiers
// déjà transmis sont toujours reçus, pour qu'ils puissent aboutir.
exports.basculerPartenaire = async (req, res) => {
  const p = await chargerPartenaire(req.params.code);
  if (!p) return res.status(404).json({ success: false, message: 'Partenaire introuvable' });
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      'UPDATE partenaires SET actif = NOT actif, modifie_le = NOW() WHERE id = $1 RETURNING actif', [p.id]);
    await journal(client, p, rows[0].actif ? 'REACTIVE' : 'SUSPENDU', null, req.user?.id);
    await client.query('COMMIT');
    registre.invalider();
    return res.json({ success: true, actif: rows[0].actif });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[admin] bascule de partenaire :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  } finally {
    client.release();
  }
};

// Nouvelles clés : les anciennes cessent de valoir à l'instant. Le
// partenaire doit installer les nouvelles avant son prochain échange.
exports.renouvelerCles = async (req, res) => {
  const p = await chargerPartenaire(req.params.code);
  if (!p) return res.status(404).json({ success: false, message: 'Partenaire introuvable' });
  if (p.integre) {
    return res.status(409).json({ success: false,
      message: `Les clés de « ${p.libelle} » sont dans la configuration du serveur (${p.cle_env_sortante}, ${p.cle_env_entrante})` });
  }
  let cles;
  try {
    cles = { sortante: registre.nouvelleCle(), entrante: registre.nouvelleCle() };
    cles.sortanteChiffree = registre.chiffrer(cles.sortante);
    cles.entranteChiffree = registre.chiffrer(cles.entrante);
  } catch (err) {
    return res.status(503).json({ success: false, message: err.message });
  }
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `UPDATE partenaires SET cle_sortante_chiffree = $2, cle_entrante_chiffree = $3, modifie_le = NOW()
        WHERE id = $1`, [p.id, cles.sortanteChiffree, cles.entranteChiffree]);
    await journal(client, p, 'CLES_RENOUVELEES', null, req.user?.id);
    await client.query('COMMIT');
    registre.invalider();
    return res.json({ success: true,
      cles: { guichet_vers_partenaire: cles.sortante, partenaire_vers_guichet: cles.entrante },
      raccordement: raccordement(p) });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[admin] renouvellement des clés :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  } finally {
    client.release();
  }
};

// Supprimer : seulement un partenaire raccordé qui n'a jamais rien reçu ni
// envoyé. Au-delà, il a des dossiers, un historique, peut-être des documents
// signés que des vérificateurs doivent pouvoir reconnaître : on le suspend.
// Ses démarches reviennent au guichet.
exports.supprimerPartenaire = async (req, res) => {
  const p = await chargerPartenaire(req.params.code);
  if (!p) return res.status(404).json({ success: false, message: 'Partenaire introuvable' });
  if (p.integre) {
    return res.status(409).json({ success: false, message: `« ${p.libelle} » est un partenaire intégré : il se suspend, il ne se supprime pas` });
  }
  const { rows: ev } = await db.query(
    'SELECT count(*)::int AS n FROM evenement_partenaire_recu WHERE partenaire = $1', [p.code]);
  if (p.premiere_transmission || ev[0].n > 0) {
    return res.status(409).json({ success: false,
      message: `« ${p.libelle} » a déjà échangé des dossiers avec le guichet : suspendez-le plutôt` });
  }
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('UPDATE types_services SET partenaire_id = NULL WHERE partenaire_id = $1', [p.id]);
    await client.query('DELETE FROM partenaires WHERE id = $1', [p.id]);
    await journal(client, p, 'SUPPRIME', { libelle: p.libelle, api_url: p.api_url, did: p.did }, req.user?.id);
    await client.query('COMMIT');
    registre.invalider();
    return res.json({ success: true });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[admin] suppression de partenaire :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  } finally {
    client.release();
  }
};
