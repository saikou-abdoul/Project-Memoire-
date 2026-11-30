// ══════════════════════════════════════════════════════════════
// L'INSTRUCTION D'UN DOSSIER — le poste de la mairie
//
//   RECU ──instruire──▶ EN_INSTRUCTION ──transmettre──▶ A_SIGNER
//                            │    ▲                         │
//                         rejeter └────────renvoyer─────────┤
//                            ▼                           rejeter
//                         REJETE ◀──────────────────────────┘
//
// Chaque transition est une seule transaction : l'état, la ligne de
// journal et l'événement pour le guichet s'écrivent ensemble ou pas du tout.
// Et chaque transition part d'un état attendu (… WHERE statut = …) : deux
// agents qui cliquent en même temps ne peuvent pas faire avancer le même
// dossier deux fois.
// ══════════════════════════════════════════════════════════════
const db = require('../config/database');
const { enfiler } = require('../services/evenements');
const { controler } = require('../services/controle209');
const { controlerMariage } = require('../services/controleMariage');
const { controlerDelai, controlerDelaiDeces } = require('../services/controleDelai');
const { identiteParUin, RegistreIndisponible, IDENTIFIANT } = require('../services/registre');
const { communeDeNaissance } = require('../services/territoire');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUTS = ['RECU', 'EN_INSTRUCTION', 'A_SIGNER', 'SIGNE', 'DELIVRE', 'REJETE'];

const erreur = (res, code, message, suppl = {}) => res.status(code).json({ success: false, message, ...suppl });
const texte = (v, min, max) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;

async function journaliser(client, dossierId, agentId, action, commentaire) {
  await client.query(
    `INSERT INTO historique_dossier (dossier_id, agent_id, action, commentaire)
     VALUES ($1, $2, $3, $4)`, [dossierId, agentId, action, commentaire]);
}

async function charger(id) {
  if (!UUID.test(id)) return null;
  const { rows } = await db.query('SELECT * FROM dossier WHERE id = $1', [id]);
  return rows[0] || null;
}

/**
 * Ce que l'agent a besoin de voir de l'état civil — et rien de plus. Le
 * portrait, le téléphone et l'adresse électronique ne servent pas à
 * établir un acte de naissance ; ils ne quittent pas le serveur.
 */
function etatCivil(p) {
  if (!p) return null;
  return {
    nom: p.nom, prenom: p.prenom, sexe: p.sexe,
    date_naissance: p.date_naissance, heure_naissance: p.heure_naissance,
    lieu_naissance: p.lieu_naissance, region_naissance: p.region_naissance,
    prefecture_naissance: p.prefecture_naissance, sous_prefecture_naissance: p.sous_prefecture_naissance,
    numero_acte: p.numero_acte, acte_dresse_le: p.acte_dresse_le, officier_etat_civil: p.officier_etat_civil,
    filiation: (p.filiation || []).map((f) => ({
      role: f.role, nom: f.nom, prenom: f.prenom, date_naissance: f.date_naissance,
      nationalite: f.nationalite, profession: f.profession, lien_parente: f.lien_parente,
      relie_au_registre: Boolean(f.numero_identification),
    })),
  };
}

/**
 * Le contrôle d'une déclaration de résidence : pas de fond juridique à
 * vérifier — on ne la demande jamais pour autrui, l'art. 209 n'a pas lieu
 * d'être. La seule question est que l'identité existe au registre ;
 * NON_FONDE sinon, jamais A_VERIFIER — il n'y a aucune pièce tierce à
 * produire ici, le justificatif de domicile est déjà joint au dossier.
 */
async function controlerResidence(dossier, lire = identiteParUin) {
  const base = { qualite: null, controle_le: new Date().toISOString(),
    source: `registre national, poste ${IDENTIFIANT}` };
  const demandeur = await lire(dossier.uin_demandeur);
  if (!demandeur) {
    return { demandeur: null, controle: { ...base, resultat: 'NON_FONDE',
      raison: "le demandeur n'est pas enrôlé au registre national" } };
  }
  return { demandeur, controle: { ...base, resultat: 'CONFIRME',
    raison: 'identité confirmée au registre national' } };
}

// ─── Lecture ─────────────────────────────────────────────────────────

/** GET /dossiers?statut= — la file de travail. Aucun nom : il n'y en a pas en base. */
exports.lister = async (req, res) => {
  const { statut } = req.query;
  if (statut && !STATUTS.includes(statut)) return erreur(res, 422, `statut parmi ${STATUTS.join(', ')}`);
  const limite = Math.min(Math.max(parseInt(req.query.limite, 10) || 50, 1), 200);
  const decalage = Math.max(parseInt(req.query.decalage, 10) || 0, 0);
  try {
    const { rows } = await db.query(
      `SELECT d.id, d.reference_guichet, d.type_document, d.qualite_demandeur, d.statut,
              d.controle_209->>'resultat' AS controle_209,
              d.recu_le, d.maj_le,
              a.prenom || ' ' || a.nom AS instruit_par
         FROM dossier d LEFT JOIN agent_mairie a ON a.id = d.instruit_par
        WHERE ($1::text IS NULL OR d.statut = $1)
        ORDER BY d.recu_le
        LIMIT $2 OFFSET $3`, [statut || null, limite, decalage]);
    return res.json({ success: true, dossiers: rows });
  } catch (err) {
    console.error('[mairie] liste des dossiers :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};

/**
 * GET /dossiers/:id — le dossier, ses pièces, son journal, et l'état civil
 * LU AU REGISTRE à l'instant. Registre injoignable : le dossier s'affiche
 * quand même, sans état civil, avec un avertissement — on peut consulter
 * un dossier sans le registre, on ne peut pas l'instruire.
 */
exports.detail = async (req, res) => {
  try {
    const d = await charger(req.params.id);
    if (!d) return erreur(res, 404, 'Dossier inconnu');

    const [{ rows: pieces }, { rows: historique }] = await Promise.all([
      db.query('SELECT id, nom, type_mime, url, empreinte FROM piece_justificative WHERE dossier_id = $1', [d.id]),
      db.query(
        `SELECT h.action, h.commentaire, h.cree_le,
                CASE WHEN a.id IS NULL THEN NULL ELSE a.prenom || ' ' || a.nom END AS agent
           FROM historique_dossier h LEFT JOIN agent_mairie a ON a.id = h.agent_id
          WHERE h.dossier_id = $1 ORDER BY h.id`, [d.id]),
    ]);

    let registre = null;
    let avertissement = null;
    if (d.type_document === 'DeclarationNaissance') {
      // Rien à lire au registre : l'enfant n'y existe pas encore. C'est
      // justement l'objet du dossier — ce qui s'affiche est ce qui a été
      // déclaré au guichet, pas une relecture d'un état déjà établi.
      registre = { declaration: d.declaration, hors_delai: d.hors_delai };
    } else if (d.type_document === 'DeclarationResidence') {
      try {
        const demandeur = await identiteParUin(d.uin_demandeur);
        registre = { demandeur: etatCivil(demandeur) };
      } catch (err) {
        if (!(err instanceof RegistreIndisponible)) throw err;
        avertissement = 'Registre national injoignable : état civil non affiché';
      }
    } else {
      try {
        if (d.type_document === 'DeclarationMariage') {
          // Les deux conjoints sont « concernés » à égalité — aucun n'est
          // un simple demandeur dont on affiche juste le nom, contrairement
          // à une copie d'acte ou un décès.
          const [epouxUin, epouseUin] = d.qualite_demandeur === 'EPOUX'
            ? [d.uin_demandeur, d.uin_concerne] : [d.uin_concerne, d.uin_demandeur];
          const epoux = await identiteParUin(epouxUin);
          const epouse = epouxUin === epouseUin ? epoux : await identiteParUin(epouseUin);
          registre = { epoux: etatCivil(epoux), epouse: etatCivil(epouse) };
        } else {
          const concerne = await identiteParUin(d.uin_concerne);
          const demandeur = d.uin_demandeur === d.uin_concerne ? concerne : await identiteParUin(d.uin_demandeur);
          registre = {
            concerne: etatCivil(concerne),
            demandeur: demandeur ? { nom: demandeur.nom, prenom: demandeur.prenom } : null,
          };
        }
      } catch (err) {
        if (!(err instanceof RegistreIndisponible)) throw err;
        avertissement = 'Registre national injoignable : état civil non affiché';
      }
    }

    // L'acte, s'il est signé : ce qu'il affirme de qui l'a établi et signé,
    // lu dans l'attestation elle-même — pas recomposé à côté.
    const { rows: ac } = await db.query(
      `SELECT id, index_statut, statut, delivre_le, revoque_le, motif_revocation,
              vc_jsonld->'credentialSubject'->'etabli_par'  AS etabli_par,
              vc_jsonld->'credentialSubject'->'delivre_par' AS delivre_par,
              vc_jsonld->>'issuer' AS emetteur
         FROM acte_delivre WHERE dossier_id = $1`, [d.id]);

    // Le ressort : l'acte a-t-il été dressé dans une commune de cette mairie ?
    let territoire = null;
    if (d.commune_acte_id) {
      const { rows: t } = await db.query(
        `SELECT c.nom AS commune, c.type, p.nom AS prefecture, r.nom AS region, m.nom AS mairie,
                (c.mairie_id = $2) AS dans_le_ressort
           FROM commune c JOIN prefecture p ON p.id = c.prefecture_id JOIN region r ON r.id = p.region_id
           LEFT JOIN mairie m ON m.id = c.mairie_id
          WHERE c.id = $1`, [d.commune_acte_id, req.agent.mairie_id]);
      territoire = t[0] || null;
    }

    return res.json({ success: true, dossier: d, pieces, historique, registre, avertissement,
                      acte: ac[0] || null, territoire });
  } catch (err) {
    console.error('[mairie] détail du dossier :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};

/**
 * GET /dossiers/:id/pieces/:piece — une pièce déposée par le citoyen, lue
 * au guichet par une requête signée, et rendue SEULEMENT si son empreinte
 * est celle transmise au dépôt. Une pièce remplacée au guichet après la
 * transmission ne passe pas : l'agent instruirait sur autre chose que ce
 * qui a été déposé. Chaque consultation est inscrite au journal.
 */
exports.piece = async (req, res) => {
  const { cle, entetes } = require('../services/signature');
  try {
    if (!UUID.test(req.params.id) || !UUID.test(req.params.piece)) return erreur(res, 404, 'Pièce inconnue');
    const { rows } = await db.query(
      'SELECT id, nom, type_mime, url, empreinte FROM piece_justificative WHERE id = $1 AND dossier_id = $2',
      [req.params.piece, req.params.id]);
    const p = rows[0];
    if (!p) return erreur(res, 404, 'Pièce inconnue');
    const secret = cle('CLE_MAIRIE_VERS_GUICHET');
    if (!secret) return erreur(res, 503, 'Partenariat avec le guichet non configuré');

    let reponse;
    try {
      reponse = await fetch(p.url, {
        headers: entetes(secret, 'mairie', 'GET', new URL(p.url).pathname, ''),
        signal: AbortSignal.timeout(15000),
      });
    } catch (err) {
      return erreur(res, 503, `Guichet injoignable : ${err.message}`);
    }
    if (!reponse.ok) return erreur(res, 502, `Le guichet n'a pas rendu la pièce (HTTP ${reponse.status})`);
    const octets = Buffer.from(await reponse.arrayBuffer());
    const calculee = 'sha256:' + require('crypto').createHash('sha256').update(octets).digest('hex');
    if (calculee !== p.empreinte) {
      console.error(`[mairie] pièce ${p.id} ALTÉRÉE depuis la transmission`);
      return erreur(res, 409, 'La pièce ne correspond plus à celle transmise au dépôt : elle a été modifiée');
    }
    await db.query(
      `INSERT INTO historique_dossier (dossier_id, agent_id, action, commentaire)
       VALUES ($1, $2, 'PIECE_CONSULTEE', $3)`, [req.params.id, req.agent.id, p.nom]);
    res.type(p.type_mime || 'application/octet-stream');
    res.set('Content-Disposition', `inline; filename="${encodeURIComponent(p.nom)}"`);
    return res.send(octets);
  } catch (err) {
    console.error('[mairie] pièce :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};

// ─── Transitions ─────────────────────────────────────────────────────

/**
 * POST /dossiers/:id/instruire — l'agent ouvre le dossier.
 *
 * Le registre est lu AVANT la transaction : on ne garde pas une ligne
 * verrouillée pendant un appel réseau. S'il ne répond pas, le dossier
 * reste RECU (503) — un contrôle qu'on n'a pas pu faire n'est pas un
 * contrôle « à vérifier ».
 *
 * Rappelé par le même agent sur un dossier EN_INSTRUCTION, il refait le
 * contrôle : utile si la filiation a été complétée au registre entre-temps.
 */
exports.instruire = async (req, res) => {
  try {
    const d = await charger(req.params.id);
    if (!d) return erreur(res, 404, 'Dossier inconnu');
    const reprise = d.statut === 'EN_INSTRUCTION' && d.instruit_par === req.agent.id;
    if (d.statut !== 'RECU' && !reprise) {
      return erreur(res, 409, d.statut === 'EN_INSTRUCTION'
        ? 'Dossier déjà en instruction par un autre agent'
        : `Dossier à l'état ${d.statut} : il ne s'instruit plus`);
    }

    let c;
    let kDelai = null;
    if (d.type_document === 'DeclarationNaissance') {
      // Pas d'art. 209 : le déclarant agit pour son propre enfant, pas pour
      // un tiers. Ce qui reste à qualifier, c'est le délai légal.
      c = { concerne: null, demandeur: null, controle: controlerDelai(d) };
    } else if (d.type_document === 'DeclarationMariage') {
      try {
        c = await controlerMariage(d);     // { epoux, epouse, controle }
      } catch (err) {
        if (err instanceof RegistreIndisponible) {
          console.warn(`[mairie] instruction de ${d.reference_guichet} impossible : ${err.message}`);
          return erreur(res, 503, 'Registre national injoignable : réessayez plus tard');
        }
        throw err;
      }
    } else if (d.type_document === 'DeclarationResidence') {
      try {
        c = await controlerResidence(d);   // { demandeur, controle }
      } catch (err) {
        if (err instanceof RegistreIndisponible) {
          console.warn(`[mairie] instruction de ${d.reference_guichet} impossible : ${err.message}`);
          return erreur(res, 503, 'Registre national injoignable : réessayez plus tard');
        }
        throw err;
      }
    } else {
      try {
        c = await controler(d);
      } catch (err) {
        if (err instanceof RegistreIndisponible) {
          console.warn(`[mairie] instruction de ${d.reference_guichet} impossible : ${err.message}`);
          return erreur(res, 503, 'Registre national injoignable : réessayez plus tard');
        }
        throw err;
      }
      // Le décès cumule les deux questions : qui déclare (art. 209, ci-dessus,
      // sur le défunt) ET dans quel délai (trois jours, Code civil) — deux
      // contrôles indépendants, gardés dans deux colonnes séparées pour que
      // ni l'un ni l'autre n'écrase son voisin.
      if (d.type_document === 'DeclarationDeces') kDelai = controlerDelaiDeces(d);
    }
    const k = c.controle;
    // La commune où l'acte a été dressé — pour dire s'il relève de cette
    // mairie. Pour une déclaration de naissance, elle vient du lieu déclaré ;
    // pour une déclaration de décès ou de mariage, du lieu déclaré de
    // l'événement ; pour une copie, du lieu de naissance lu au registre.
    // Une attestation de résidence n'a pas de « commune de l'acte » à
    // identifier dans le référentiel : le secteur et la concession déclarés
    // ne correspondent à aucune commune structurée, contrairement au lieu
    // d'un mariage ou d'un décès.
    const commune = d.type_document === 'DeclarationNaissance'
      ? await communeDeNaissance(d.declaration.enfant)
      : d.type_document === 'DeclarationDeces'
        ? await communeDeNaissance({ lieu_naissance: d.declaration.lieu_deces,
            sous_prefecture_naissance: d.declaration.sous_prefecture_deces,
            prefecture_naissance: d.declaration.prefecture_deces })
        : d.type_document === 'DeclarationMariage'
          ? await communeDeNaissance({ lieu_naissance: d.declaration.lieu_mariage,
              sous_prefecture_naissance: d.declaration.sous_prefecture_mariage,
              prefecture_naissance: d.declaration.prefecture_mariage })
          : d.type_document === 'DeclarationResidence'
            ? null
            : await communeDeNaissance(c.concerne);

    const maj = await db.transaction(async (client) => {
      const { rows } = await client.query(
        `UPDATE dossier
            SET statut = 'EN_INSTRUCTION', instruit_par = $2, controle_209 = $3, controle_delai = $5,
                commune_acte_id = $4, maj_le = NOW()
          WHERE id = $1 AND (statut = 'RECU' OR (statut = 'EN_INSTRUCTION' AND instruit_par = $2))
          RETURNING *`,
        [d.id, req.agent.id, JSON.stringify(k), commune?.id ?? null, kDelai ? JSON.stringify(kDelai) : null]);
      if (!rows.length) return null;     // un autre agent est passé entre-temps
      const libelle = d.type_document === 'DeclarationNaissance' ? 'contrôle du délai légal'
        : d.type_document === 'DeclarationMariage' ? 'contrôle des conditions du mariage (Code civil)'
        : d.type_document === 'DeclarationResidence' ? 'contrôle de l\'identité au registre'
        : `contrôle art. 209 (${k.qualite})`;
      const morceaux = [`${libelle} : ${k.resultat} - ${k.raison}`];
      if (kDelai) morceaux.push(`contrôle du délai légal : ${kDelai.resultat} - ${kDelai.raison}`);
      const mentionCommune = d.type_document === 'DeclarationResidence' ? ''
        : commune ? ` ; acte dressé à ${commune.nom}${commune.mairie_id === req.agent.mairie_id ? '' : ', HORS du ressort de la mairie'}`
                  : ' ; commune de l\'acte introuvable dans le référentiel';
      await journaliser(client, d.id, req.agent.id,
        reprise ? 'CONTROLE_209_REFAIT' : 'EN_INSTRUCTION',
        morceaux.join(' ; ') + mentionCommune);
      if (!reprise) await enfiler(client, d.id, 'EN_INSTRUCTION', { statut: 'EN_INSTRUCTION' });
      return rows[0];
    });
    if (!maj) return erreur(res, 409, 'Dossier pris en instruction par un autre agent');

    return res.json({ success: true, dossier: maj,
      registre: d.type_document === 'DeclarationNaissance'
        ? { declaration: d.declaration, hors_delai: d.hors_delai }
        : d.type_document === 'DeclarationMariage'
          ? { epoux: etatCivil(c.epoux), epouse: etatCivil(c.epouse) }
          : d.type_document === 'DeclarationResidence'
            ? { demandeur: etatCivil(c.demandeur) }
            : { concerne: etatCivil(c.concerne),
                demandeur: c.demandeur ? { nom: c.demandeur.nom, prenom: c.demandeur.prenom } : null } });
  } catch (err) {
    console.error('[mairie] instruction :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};

/**
 * POST /dossiers/:id/transmettre — l'instructeur envoie à la signature.
 *
 *   CONFIRME    transmis tel quel ;
 *   A_VERIFIER  transmis si l'agent dit ce qu'il a vérifié (`justification`)
 *               — cette phrase engage l'agent, et elle est au journal ;
 *   NON_FONDE   refusé : ce dossier se rejette, il ne se signe pas.
 */
exports.transmettre = async (req, res) => {
  const { justification } = req.body || {};
  try {
    const d = await charger(req.params.id);
    if (!d) return erreur(res, 404, 'Dossier inconnu');
    if (d.statut !== 'EN_INSTRUCTION') return erreur(res, 409, `Dossier à l'état ${d.statut}`);
    if (d.instruit_par !== req.agent.id) return erreur(res, 403, 'Seul l\'agent qui instruit le dossier le transmet');

    // Un décès cumule deux contrôles indépendants (qui déclare, et dans
    // quel délai) ; les autres dossiers n'en ont qu'un seul. Les deux
    // comptent pareil : aucun ne doit être NON_FONDE, et si l'un ou l'autre
    // demande une vérification sur pièce, l'agent doit avoir écrit ce qu'il
    // a vérifié — une seule justification peut couvrir les deux.
    const controles = [d.controle_209, d.controle_delai].filter(Boolean);
    const nonFonde = controles.find((c) => c.resultat === 'NON_FONDE');
    if (nonFonde) {
      return erreur(res, 422, `Contrôle non fondé : ${nonFonde.raison}. Le dossier doit être rejeté.`);
    }
    const aVerifier = controles.filter((c) => c.resultat === 'A_VERIFIER');
    if (aVerifier.length && !texte(justification, 10, 500)) {
      return erreur(res, 422, `Pièce(s) à vérifier (${aVerifier.map((c) => c.piece_exigee).join(' ; ')}) : `
        + 'indiquez ce que vous avez vérifié (justification, 10 à 500 caractères)');
    }
    if (!controles.length || controles.some((c) => !['CONFIRME', 'A_VERIFIER'].includes(c.resultat))) {
      return erreur(res, 409, 'Contrôle absent ou invalide : instruisez le dossier');
    }

    const maj = await db.transaction(async (client) => {
      const { rows } = await client.query(
        `UPDATE dossier SET statut = 'A_SIGNER', maj_le = NOW()
          WHERE id = $1 AND statut = 'EN_INSTRUCTION' AND instruit_par = $2 RETURNING *`,
        [d.id, req.agent.id]);
      if (!rows.length) return null;
      await journaliser(client, d.id, req.agent.id, 'A_SIGNER',
        aVerifier.length ? `transmis pour signature - vérifié sur pièce : ${justification.trim()}`
                          : 'transmis pour signature - contrôle(s) confirmé(s)');
      await enfiler(client, d.id, 'A_SIGNER', { statut: 'A_SIGNER' });
      return rows[0];
    });
    if (!maj) return erreur(res, 409, 'Le dossier a changé entre-temps');
    return res.json({ success: true, dossier: maj });
  } catch (err) {
    console.error('[mairie] transmission :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};

/**
 * POST /dossiers/:id/rejeter — motif obligatoire : il est communiqué au
 * citoyen par le guichet. L'agent rejette le dossier qu'il instruit ;
 * l'officier, un dossier qu'on lui présente à la signature.
 */
exports.rejeter = async (req, res) => {
  const { motif } = req.body || {};
  if (!texte(motif, 5, 500)) return erreur(res, 422, 'Motif du rejet requis (5 à 500 caractères)');
  try {
    const d = await charger(req.params.id);
    if (!d) return erreur(res, 404, 'Dossier inconnu');

    const officier = req.agent.role === 'OFFICIER_ETAT_CIVIL';
    const permis = (d.statut === 'EN_INSTRUCTION' && d.instruit_par === req.agent.id)
                || (d.statut === 'A_SIGNER' && officier);
    if (!permis) {
      return erreur(res, d.statut === 'EN_INSTRUCTION' || d.statut === 'A_SIGNER' ? 403 : 409,
        d.statut === 'EN_INSTRUCTION' ? 'Seul l\'agent qui instruit le dossier le rejette à ce stade'
          : d.statut === 'A_SIGNER' ? 'Un dossier à signer se rejette par un officier'
            : `Dossier à l'état ${d.statut} : il ne se rejette plus`);
    }

    const m = motif.trim();
    const maj = await db.transaction(async (client) => {
      const { rows } = await client.query(
        `UPDATE dossier SET statut = 'REJETE', motif_rejet = $3, maj_le = NOW()
          WHERE id = $1 AND statut = $2 RETURNING *`, [d.id, d.statut, m]);
      if (!rows.length) return null;
      await journaliser(client, d.id, req.agent.id, 'REJETE', m);
      await enfiler(client, d.id, 'REJETE', { statut: 'REJETE', motif: m });
      return rows[0];
    });
    if (!maj) return erreur(res, 409, 'Le dossier a changé entre-temps');
    return res.json({ success: true, dossier: maj });
  } catch (err) {
    console.error('[mairie] rejet :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};

/**
 * POST /dossiers/:id/renvoyer — l'officier retourne le dossier à son
 * instructeur, avec ce qui manque. Ce n'est pas un rejet : le citoyen
 * n'a rien à refaire, la mairie si.
 */
exports.renvoyer = async (req, res) => {
  const { motif } = req.body || {};
  if (!texte(motif, 5, 500)) return erreur(res, 422, 'Motif du renvoi requis (5 à 500 caractères)');
  try {
    const d = await charger(req.params.id);
    if (!d) return erreur(res, 404, 'Dossier inconnu');
    if (d.statut !== 'A_SIGNER') return erreur(res, 409, `Dossier à l'état ${d.statut}`);

    const maj = await db.transaction(async (client) => {
      const { rows } = await client.query(
        `UPDATE dossier SET statut = 'EN_INSTRUCTION', maj_le = NOW()
          WHERE id = $1 AND statut = 'A_SIGNER' RETURNING *`, [d.id]);
      if (!rows.length) return null;
      await journaliser(client, d.id, req.agent.id, 'RENVOYE', motif.trim());
      await enfiler(client, d.id, 'EN_INSTRUCTION', { statut: 'EN_INSTRUCTION', renvoye: true });
      return rows[0];
    });
    if (!maj) return erreur(res, 409, 'Le dossier a changé entre-temps');
    return res.json({ success: true, dossier: maj });
  } catch (err) {
    console.error('[mairie] renvoi :', err.message);
    return erreur(res, 500, 'Erreur interne');
  }
};
