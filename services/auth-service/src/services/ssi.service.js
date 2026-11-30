// ══════════════════════════════════════════════════════════════
// SERVICE SSI — Identité souveraine réelle (Veramo)
//
// Remplace la génération simulée du DID (hachage) et la « signature »
// HMAC par de la VRAIE cryptographie :
//   • DID conforme W3C (did:key) avec une paire de clés Ed25519
//   • Verifiable Credential W3C signé (format JWT)
//   • Vérification cryptographique par un tiers (sans accès à la base)
//
// Note d'architecture : les clés sont dérivées de façon déterministe à
// partir d'une graine serveur (SSI_MASTER_SEED) + l'UIN du citoyen. Le
// DID reste donc stable entre deux redémarrages, sans stockage de clés.
// C'est un modèle « custodial » (l'État conserve les clés), cohérent avec
// une identité nationale. Une souveraineté totale placerait la clé privée
// sur l'appareil du citoyen.
//
// Veramo v7 est distribué en ESM : on l'importe dynamiquement (import())
// depuis ce module CommonJS, et on met l'agent en cache.
// ══════════════════════════════════════════════════════════════
const crypto = require('crypto');

const MASTER_SEED  = process.env.SSI_MASTER_SEED || 'guichet-unique-dev-seed-change-me';

// ── Émission JSON-LD interopérable (did:web) ──────────────────
// En plus du format JWT historique, la plateforme peut émettre des credentials
// au format JSON-LD, seul format accepté par les vérificateurs de l'écosystème
// MOSIP (Inji Verify). L'émetteur y est désigné par un did:web adossé au
// domaine de l'État : la confiance découle alors du contrôle du nom de domaine,
// et non plus d'une clé qui se prouve elle-même.
//
// Les deux formats coexistent — voir emettreCredential (JWT) et
// emettreCredentialJsonLd. Aucun credential existant n'est invalidé : la clé
// de signature est la même, seul son nom change (did:key ↔ did:web).
const DID_WEB_DOMAINE = process.env.DID_WEB_DOMAINE || '';
const CONTEXTE_URL    = DID_WEB_DOMAINE
  ? `https://${DID_WEB_DOMAINE}/contexts/identite-nationale.jsonld`
  : null;

// Copie locale du contexte publié sur le domaine. Veramo ne télécharge pas les
// contextes distants à la signature — par sécurité et pour rester déterministe —
// il faut donc les lui fournir. Le vérificateur, lui, ira chercher l'URL.
//
// ⚠ Ce contenu doit rester identique à did-web/contexts/identite-nationale.jsonld
//
// ⚠⚠ Les termes sont définis à la RACINE du contexte, et non dans un contexte
// « type-scoped » sous IdentiteNationale. La distinction n'est pas cosmétique :
// un contexte attaché à un type ne s'applique qu'au nœud portant ce type — ici
// le credential — et NON à son credentialSubject. Les attributs du citoyen
// étaient alors des termes inconnus, silencieusement écartés à la
// canonicalisation, donc absents du graphe signé : on pouvait remplacer le nom
// ou l'UIN sans invalider la signature. Vérifié, et corrigé par cette forme.
const CONTEXTE_IDENTITE = {
  '@context': {
    '@version': 1.1,
    '@protected': true,

    schema: 'https://schema.org/',
    gn: `https://${DID_WEB_DOMAINE}/contexts/identite-nationale#`,

    IdentiteNationale: 'gn:IdentiteNationale',

    familyName:  'schema:familyName',
    givenName:   'schema:givenName',
    nationality: 'schema:nationality',
    uin:         'gn:uin',
    // Le portrait est une image encodée dans le credential lui-même, et
    // non une adresse à aller chercher : une attestation doit rester
    // vérifiable hors ligne, sans dépendre d'un serveur qui la servirait.
    face:        { '@id': 'schema:image', '@type': '@id' },
  },
};

// ── Le vocabulaire des documents ministériels ─────────────────
// Un fichier distinct de celui de l'attestation d'identité, et non une
// extension de celui-ci : modifier un contexte déjà publié changerait la
// normalisation des attestations d'identité déjà émises, et avec elle leur
// signature. Un vocabulaire publié ne se modifie pas ; on en publie un autre.
//
// ⚠ Ce contenu doit rester identique à did-web/contexts/documents-gn.jsonld,
//   qui est publié sur le domaine. Le fichier est produit à partir de cet
//   objet, justement pour qu'ils ne puissent pas diverger.
//
// ⚠⚠ Mêmes règles que ci-dessus, et pour la même raison : les termes sont à la
// RACINE, pour s'appliquer aussi aux objets imbriqués — père, mère,
// déclarant. Et tout champ absent de cette liste est refusé à l'émission
// (voir termesInconnus) : ce serait sinon un champ que la signature ne couvre
// pas, modifiable sans que rien ne le trahisse.
const CONTEXTE_DOCUMENTS_URL = DID_WEB_DOMAINE
  ? `https://${DID_WEB_DOMAINE}/contexts/documents-gn.jsonld`
  : null;

const CONTEXTE_DOCUMENTS = {
  '@context': {
    '@version': 1.1,
    '@protected': true,

    gn:     `https://${DID_WEB_DOMAINE}/contexts/documents-gn#`,
    statut: 'https://www.w3.org/ns/credentials/status#',

    // Les cinq documents
    ActeNaissance:          'gn:ActeNaissance',
    CarteIdentiteNationale: 'gn:CarteIdentiteNationale',
    PasseportBiometrique:   'gn:PasseportBiometrique',
    AttestationResidence:   'gn:AttestationResidence',
    PermisConduire:         'gn:PermisConduire',

    // Le bloc de révocation. Ses termes doivent être définis comme les autres :
    // non couverts par la signature, la position ou l'adresse de la liste
    // pourraient être remplacées, et un document révoqué pointer vers une
    // position vierge.
    BitstringStatusListEntry: 'statut:BitstringStatusListEntry',
    statusPurpose:            'statut:statusPurpose',
    statusListIndex:          'statut:statusListIndex',
    statusListCredential:     { '@id': 'statut:statusListCredential', '@type': '@id' },

    // Les mentions — à la racine comme dans les objets imbriqués
    nom:                       'gn:nom',
    prenom:                    'gn:prenom',
    sexe:                      'gn:sexe',
    date_naissance:            'gn:date_naissance',
    heure_naissance:           'gn:heure_naissance',
    lieu_naissance:            'gn:lieu_naissance',
    sous_prefecture_naissance: 'gn:sous_prefecture_naissance',
    prefecture_naissance:      'gn:prefecture_naissance',
    region_naissance:          'gn:region_naissance',
    nationalite:               'gn:nationalite',
    profession:                'gn:profession',
    lien_parente:              'gn:lien_parente',
    uin:                       'gn:uin',
    numero_acte:               'gn:numero_acte',
    numero_document:           'gn:numero_document',
    officier_etat_civil:       'gn:officier_etat_civil',
    adresse:                   'gn:adresse',
    categories:                'gn:categories',
    pere:                      'gn:pere',
    mere:                      'gn:mere',
    declarant:                 'gn:declarant',
    face:                      { '@id': 'gn:face', '@type': '@id' },
  },
};

// ── Le vocabulaire, deuxième version ──────────────────────────
//
// Un vocabulaire publié ne se modifie pas : les documents déjà signés
// désignent le premier par son adresse, et leur signature a été calculée sur
// sa forme exacte. Y ajouter un terme ne romprait rien en apparence — le
// terme nouveau serait simplement ignoré à la lecture des anciens — mais
// rien ne garantirait plus que le fichier servi est celui qu'ils désignent.
// On publie donc une version 2 à une autre adresse ; la première reste en
// ligne, telle quelle, pour tout ce qui a déjà été délivré.
//
// Ce qu'elle ajoute, et pourquoi (Code civil, art. 191) : une copie d'acte
// ne fait foi que « revêtue de la signature et du sceau de l'autorité qui
// l'a délivrée ». La signature de l'autorité, la clé de la mairie la donne.
// Manquait QUI a délivré. Un nom seulement imprimé à côté du document
// pourrait être changé sur une copie sans que rien ne s'en aperçoive ; il
// est donc DANS l'attestation, couvert par la même signature.
//
//   delivre_par     l'agent qui a validé la délivrance : { nom, prenom, qualite }
//   qualite         sa fonction, telle qu'elle s'imprime
//   acte_dresse_le  la date à laquelle l'acte a été DRESSÉ, à la naissance —
//                   distincte de la date de délivrance de la copie, qui est
//                   celle de l'attestation (issuanceDate). L'acte les
//                   confondait : il affichait « dressé le » suivi de la date
//                   du jour.
//
// ⚠ Publié sur le domaine : did-web/contexts/documents-gn-v2.jsonld, produit
//   à partir de cet objet.
const CONTEXTE_DOCUMENTS_V2_URL = DID_WEB_DOMAINE
  ? `https://${DID_WEB_DOMAINE}/contexts/documents-gn-v2.jsonld`
  : null;

const CONTEXTE_DOCUMENTS_V2 = {
  '@context': {
    ...CONTEXTE_DOCUMENTS['@context'],
    delivre_par:    'gn:delivre_par',
    qualite:        'gn:qualite',
    acte_dresse_le: 'gn:acte_dresse_le',
  },
};

// ── Le vocabulaire, troisième version — celui de la mairie ───
// La mairie signe ses actes sous la v3 (v2 + « etabli_par », l'agent qui a
// instruit). Le guichet ne signe rien avec elle ; il la connaît pour
// VÉRIFIER ce que la mairie lui remet sans dépendre, à chaque vérification,
// d'un téléchargement depuis le domaine.
//
// ⚠ Identique à did-web/contexts/documents-gn-v3.jsonld, produit par
//   mairie-service/scripts/publier-contexte-v3.js.
const CONTEXTE_DOCUMENTS_V3_URL = DID_WEB_DOMAINE
  ? `https://${DID_WEB_DOMAINE}/contexts/documents-gn-v3.jsonld`
  : null;

const CONTEXTE_DOCUMENTS_V3 = {
  '@context': {
    ...CONTEXTE_DOCUMENTS_V2['@context'],
    etabli_par: 'gn:etabli_par',
  },
};

// ── Le vocabulaire, quatrième version — le décès ──────────────
// Une addition pure par-dessus v3 (le décès n'existait pas au lot 4) ;
// jamais une redéfinition — v3 reste l'adresse des actes déjà signés.
//
// ⚠ Identique à did-web/contexts/documents-gn-v4.jsonld, produit par
//   mairie-service/scripts/publier-contexte-v4.js.
const CONTEXTE_DOCUMENTS_V4_URL = DID_WEB_DOMAINE
  ? `https://${DID_WEB_DOMAINE}/contexts/documents-gn-v4.jsonld`
  : null;

const CONTEXTE_DOCUMENTS_V4 = {
  '@context': {
    ...CONTEXTE_DOCUMENTS_V3['@context'],
    ActeDeces: 'gn:ActeDeces',
    date_deces: 'gn:date_deces',
    heure_deces: 'gn:heure_deces',
    lieu_deces: 'gn:lieu_deces',
    // Le mariage, ajouté à la même version que le décès (voir
    // mairie-service/src/services/ssi.js, dont celui-ci doit rester le miroir
    // exact pour la vérification).
    ActeMariage: 'gn:ActeMariage',
    date_mariage: 'gn:date_mariage',
    lieu_mariage: 'gn:lieu_mariage',
    region_mariage: 'gn:region_mariage',
    prefecture_mariage: 'gn:prefecture_mariage',
    sous_prefecture_mariage: 'gn:sous_prefecture_mariage',
    regime_matrimonial: 'gn:regime_matrimonial',
    consentement_polygame: 'gn:consentement_polygame',
    dot_especes: 'gn:dot_especes',
    dot_nature: 'gn:dot_nature',
    contrat_mariage: 'gn:contrat_mariage',
    notaire: 'gn:notaire',
    piece_identite: 'gn:piece_identite',
    epoux: 'gn:epoux',
    epouse: 'gn:epouse',
    temoin_epoux: 'gn:temoin_epoux',
    temoin_epouse: 'gn:temoin_epouse',
    // L'attestation de résidence — AttestationResidence et numero_document
    // existent déjà depuis v1/v2 ; seuls secteur, concession et motif sont
    // nouveaux (voir mairie-service/src/services/ssi.js, dont celui-ci
    // doit rester le miroir exact pour la vérification).
    secteur: 'gn:secteur',
    concession: 'gn:concession',
    motif: 'gn:motif',
  },
};

// ── Le vocabulaire, cinquième version — le permis de conduire ──
// Une addition pure par-dessus v4 : PermisConduire et numero_document
// existaient déjà depuis v1/v2, seuls les quatre termes propres à
// l'examen sont nouveaux.
//
// ⚠ Identique à did-web/contexts/documents-gn-v5.jsonld, et au miroir
//   transport-service/src/services/ssi.js, dont celui-ci doit rester le
//   miroir exact pour la vérification.
const CONTEXTE_DOCUMENTS_V5_URL = DID_WEB_DOMAINE
  ? `https://${DID_WEB_DOMAINE}/contexts/documents-gn-v5.jsonld`
  : null;

const CONTEXTE_DOCUMENTS_V5 = {
  '@context': {
    ...CONTEXTE_DOCUMENTS_V4['@context'],
    categorie_permis: 'gn:categorie_permis',
    examen_medical_valide: 'gn:examen_medical_valide',
    examen_reussi: 'gn:examen_reussi',
    date_examen: 'gn:date_examen',
  },
};

// ── Le vocabulaire de la liste de révocation ──────────────────
// La liste est signée en JSON-LD, et non plus en JWT : Inji Verify la vérifie
// comme une attestation à preuve Linked Data, et une liste signée en JWT le
// faisait planter (NullPointerException) au lieu d'être refusée proprement.
// Ses termes doivent donc être définis comme ceux d'un document — un terme
// inconnu serait écarté de la signature, et le champ de bits deviendrait
// modifiable sans que rien ne le trahisse.
//
// ⚠ Publié sur le domaine, comme les deux autres : did-web/contexts/statut-gn.jsonld
const CONTEXTE_STATUT_URL = DID_WEB_DOMAINE
  ? `https://${DID_WEB_DOMAINE}/contexts/statut-gn.jsonld`
  : null;

const CONTEXTE_STATUT = {
  '@context': {
    '@version': 1.1,
    '@protected': true,
    statut: 'https://www.w3.org/ns/credentials/status#',
    BitstringStatusListCredential: 'statut:BitstringStatusListCredential',
    BitstringStatusList:           'statut:BitstringStatusList',
    statusPurpose:                 'statut:statusPurpose',
    encodedList:                   'statut:encodedList',
  },
};

/** Les champs d'un document qui ne figurent pas dans le vocabulaire. */
function termesInconnus(objet, connus = CONTEXTE_DOCUMENTS_V2['@context'], chemin = '') {
  const manquants = [];
  for (const [cle, valeur] of Object.entries(objet || {})) {
    if (cle === 'id' || cle === 'type') continue;
    if (!(cle in connus)) manquants.push(chemin + cle);
    if (valeur && typeof valeur === 'object' && !Array.isArray(valeur)) {
      manquants.push(...termesInconnus(valeur, connus, `${chemin}${cle}.`));
    }
  }
  return manquants;
}

let _agentPromise = null;

// ── Construction (unique) de l'agent Veramo ───────────────────
async function getAgent() {
  if (_agentPromise) return _agentPromise;

  _agentPromise = (async () => {
    const { createAgent }                  = await import('@veramo/core');
    const { DIDManager, MemoryDIDStore }   = await import('@veramo/did-manager');
    const { KeyManager, MemoryKeyStore, MemoryPrivateKeyStore } = await import('@veramo/key-manager');
    const { KeyManagementSystem }          = await import('@veramo/kms-local');
    const { KeyDIDProvider }               = await import('@veramo/did-provider-key');
    const { WebDIDProvider }               = await import('@veramo/did-provider-web');
    const { CredentialPlugin }             = await import('@veramo/credential-w3c');
    const { CredentialProviderJWT }        = await import('@veramo/credential-jwt');
    const { CredentialProviderLD, LdDefaultContexts, VeramoEd25519Signature2018 } =
                                             await import('@veramo/credential-ld');
    const { DIDResolverPlugin }            = await import('@veramo/did-resolver');
    const { Resolver }                     = await import('did-resolver');
    const keyDidResolver                   = await import('key-did-resolver');
    const webDidResolver                   = await import('web-did-resolver');
    const jwkDidResolver                   = await import('@veramo/did-provider-jwk');

    // Fournisseur JSON-LD : Ed25519Signature2018 est retenu plutôt que 2020,
    // car c'est la suite la plus éprouvée côté Veramo, et les deux sont
    // acceptées par Inji Verify.
    const fournisseurs = [new CredentialProviderJWT()];
    if (DID_WEB_DOMAINE) {
      fournisseurs.push(new CredentialProviderLD({
        contextMaps: [LdDefaultContexts, new Map([
          [CONTEXTE_URL, CONTEXTE_IDENTITE],
          [CONTEXTE_DOCUMENTS_URL, CONTEXTE_DOCUMENTS],
          [CONTEXTE_DOCUMENTS_V2_URL, CONTEXTE_DOCUMENTS_V2],
          [CONTEXTE_DOCUMENTS_V3_URL, CONTEXTE_DOCUMENTS_V3],
          [CONTEXTE_DOCUMENTS_V4_URL, CONTEXTE_DOCUMENTS_V4],
          [CONTEXTE_DOCUMENTS_V5_URL, CONTEXTE_DOCUMENTS_V5],
          [CONTEXTE_STATUT_URL, CONTEXTE_STATUT],
        ])],
        suites:      [new VeramoEd25519Signature2018()],
      }));
    }

    return createAgent({
      plugins: [
        new KeyManager({
          store: new MemoryKeyStore(),
          kms: { local: new KeyManagementSystem(new MemoryPrivateKeyStore()) },
        }),
        new DIDManager({
          store: new MemoryDIDStore(),
          defaultProvider: 'did:key',
          providers: {
            'did:key': new KeyDIDProvider({ defaultKms: 'local' }),
            'did:web': new WebDIDProvider({ defaultKms: 'local' }),
          },
        }),
        new DIDResolverPlugin({
          resolver: new Resolver({
            ...keyDidResolver.getResolver(),
            ...webDidResolver.getResolver(),   // résout did:web par requête HTTPS
            // Le liage du porteur (did:jwk) n'est jamais le nôtre — c'est le
            // portefeuille (Altme, Inji) qui le génère pour signer la
            // présentation. Sans ce résolveur, verifierPresentation() échoue
            // avec « unsupportedDidMethod » avant même d'examiner la preuve.
            ...jwkDidResolver.getDidJwkResolver(),
          }),
        }),
        new CredentialPlugin(fournisseurs),
      ],
    });
  })();

  return _agentPromise;
}

// ── Dérivation déterministe d'une clé privée Ed25519 (32 octets) ──
//
// Sert aux clés des CITOYENS, dont le portefeuille interne est custodial
// par construction : la plateforme doit pouvoir les régénérer.
function deriverCle(label) {
  return crypto.createHash('sha256').update(`${MASTER_SEED}:${label}`).digest('hex');
}

// ── La clé de signature de l'ÉTAT ─────────────────────────────
// Elle ne dérive PLUS de la graine des citoyens, et c'est le correctif le
// plus important de ce module.
//
// Auparavant, les deux venaient du même secret : quiconque connaissait la
// graine et l'étiquette « emetteur:republique-de-guinee » — l'une dans un
// fichier de configuration, l'autre écrite en clair ici — recalculait la
// clé privée de l'État et pouvait signer n'importe quel acte de naissance.
// Vérifié : la clé ainsi dérivée était bien celle publiée sous did:web.
//
// Elle a désormais son propre secret, tiré au hasard et sans rapport avec
// quoi que ce soit de devinable. Les deux se font tourner séparément :
// changer la graine des citoyens n'oblige plus à republier le document DID
// de l'État, et réciproquement.
function cleEmetteur() {
  const declaree = (process.env.SSI_EMETTEUR_CLE || '').trim();
  if (/^[0-9a-f]{64}$/i.test(declaree)) return declaree.toLowerCase();

  // Repli sur l'ancienne dérivation, pour qu'un déploiement existant ne
  // cesse pas de fonctionner avant qu'on ait publié la nouvelle clé. Le
  // service le signale à chaque démarrage : une clé devinable ne doit pas
  // pouvoir se faire oublier.
  console.warn('[SSI] SSI_EMETTEUR_CLE absente — repli sur une clé DÉRIVÉE '
             + 'de la graine, donc calculable par quiconque la connaît. '
             + 'À remplacer avant toute mise en service.');
  return deriverCle('emetteur:republique-de-guinee');
}

// ── DID d'un citoyen (stable pour un UIN donné) ───────────────
async function creerDidCitoyen(uin) {
  const agent = await getAgent();
  const identifier = await agent.didManagerCreate({
    provider: 'did:key',
    options: { keyType: 'Ed25519', privateKeyHex: deriverCle(`citoyen:${uin}`) },
  });
  return identifier.did;
}

// ── Les autorités émettrices ──────────────────────────────────
//
// L'État n'est pas un serveur unique. L'état civil relève de la commune, et
// une commune qui délivre un acte de naissance engage SA responsabilité, pas
// celle du ministère de l'Intérieur. Jusqu'ici, tous les documents étaient
// pourtant signés par la même clé : la distinction n'existait que dans les
// mentions imprimées, c'est-à-dire nulle part pour un vérificateur.
//
// Chaque autorité a donc sa clé, son DID publié, et sa propre liste d'état :
// une mairie peut révoquer ses actes sans rien pouvoir sur les passeports, et
// un vérificateur voit qui a signé.
//
// Ce que cela démontre dépasse la commune : le modèle tient à plusieurs
// émetteurs sans que le vérificateur change de code — il résout un DID et
// consulte une liste de confiance.
const AUTORITES = {
  ETAT: {
    libelle:      'République de Guinée',
    chemin:       null,               // did:web:<domaine>
    cheminStatut: 'statut/1',
    env:          'SSI_EMETTEUR_CLE',
    label:        'emetteur:republique-de-guinee',
  },
  // La mairie est une AUTRE autorité, avec son propre service (lot 4) : le
  // guichet connaît son DID, pour vérifier ses actes, mais ne détient plus
  // sa clé. `externe` le dit, et cleAutorite refuse en conséquence.
  MAIRIE: {
    libelle:      "Mairie de Conakry - service de l'état civil",
    chemin:       'mairie-conakry',   // did:web:<domaine>:mairie-conakry
    cheminStatut: 'mairie/statut/1',  // servie et signée par mairie-service
    externe:      true,
  },
  // Même principe que la mairie, pour une autre autorité : le centre SIGPC
  // (Ministère des Transports) détient sa propre clé dans transport-service.
  TRANSPORT: {
    libelle:      'Ministère des Transports — centres SIGPC',
    chemin:       'transport-guinee', // did:web:<domaine>:transport-guinee
    cheminStatut: 'transport/statut/1', // servie et signée par transport-service
    externe:      true,
  },
};

function autorite(code) {
  const a = AUTORITES[code];
  if (!a) throw new Error(`Autorité émettrice inconnue : ${code}`);
  return a;
}

/**
 * La clé privée d'une autorité.
 *
 * Deux autorités qui partagent une clé ne sont qu'une seule autorité portant
 * deux noms. Le repli ci-dessous garde la démonstration praticable, mais il
 * dérive la clé de la même graine : il le dit, et il faut l'écarter avant
 * toute mise en service — une graine connue rend les deux signatures
 * calculables par la même personne.
 */
function cleAutorite(code) {
  if (code === 'ETAT') return cleEmetteur();

  const a = autorite(code);
  // Une autorité externe signe chez elle. Pas de clé déclarée, pas de clé
  // dérivée de secours : le guichet ne peut pas produire un acte de la
  // mairie, même par erreur de configuration.
  if (a.externe) {
    throw new Error(`Le guichet ne détient pas la clé de « ${a.libelle} » : elle signe elle-même`);
  }
  const declaree = (process.env[a.env] || '').trim();
  if (/^[0-9a-f]{64}$/i.test(declaree)) return declaree.toLowerCase();

  console.warn(`[SSI] ${a.env} absente — la clé de « ${a.libelle} » est DÉRIVÉE `
             + 'de la graine commune. Les deux autorités ne sont donc pas '
             + 'réellement distinctes : à corriger avant mise en service.');
  return deriverCle(a.label);
}

// ── DID de l'émetteur (l'État / le registre national) ─────────
async function didEmetteur() {
  const agent = await getAgent();
  const identifier = await agent.didManagerCreate({
    provider: 'did:key',
    options: { keyType: 'Ed25519', privateKeyHex: cleEmetteur() },
  });
  return identifier.did;
}

// ── DID de l'émetteur au format did:web ───────────────────────
// Même clé que didEmetteur() : seul le nom change. Le document DID
// correspondant est publié sur https://<domaine>/.well-known/did.json
// Contrairement à did:key, un did:web porte un alias unique : le recréer lève
// une erreur. On récupère donc l'identifiant existant s'il est déjà connu.
async function didEmetteurWeb(code = 'ETAT') {
  if (!DID_WEB_DOMAINE) throw new Error('DID_WEB_DOMAINE non configuré');
  const agent = await getAgent();

  // L'alias porte le chemin de l'autorité : « gudustech.com:mairie-conakry »
  // se résout en https://gudustech.com/mairie-conakry/did.json, là où le
  // domaine seul va chercher /.well-known/did.json.
  const a     = autorite(code);
  const alias = a.chemin ? `${DID_WEB_DOMAINE}:${a.chemin}` : DID_WEB_DOMAINE;

  // Le DID d'une autorité externe se CONNAÎT, il ne se crée pas : le créer
  // ici exigerait sa clé. Il sert à la reconnaître — liste de confiance,
  // exclusion de la liste de l'État —, jamais à signer.
  if (a.externe) return `did:web:${alias}`;

  try {
    const existant = await agent.didManagerGetByAlias({
      alias, provider: 'did:web',
    });
    if (existant?.did) return existant.did;
  } catch { /* pas encore créé : on le crée ci-dessous */ }

  // Attention : le fournisseur did:web attend la clé sous options.key,
  // là où did:key la prend directement dans options. Passer privateKeyHex au
  // mauvais niveau fait générer une clé aléatoire, sans erreur — le credential
  // est alors signé par une clé absente du document DID publié.
  const identifier = await agent.didManagerCreate({
    provider: 'did:web',
    alias,
    options:  {
      key: { type: 'Ed25519', privateKeyHex: cleAutorite(code) },
    },
  });
  return identifier.did;
}

/**
 * Le DID sous lequel CE service signe pour une autorité. Distinct de
 * didEmetteurWeb, qui sert aussi à reconnaître : le DID d'une autorité
 * externe se connaît, mais ne se signe pas ici.
 */
async function didSignataire(code = 'ETAT') {
  if (autorite(code).externe) {
    throw new Error(`Le guichet ne signe pas au nom de « ${autorite(code).libelle} »`);
  }
  return didEmetteurWeb(code);
}

// ── Émission d'un credential JSON-LD (interopérable) ──────────
// Les attributs sont exprimés dans le vocabulaire schema.org partout où c'est
// possible ; seul l'UIN reste un terme national. Chaque terme propre est un
// point de rupture possible entre l'émetteur et le vérificateur.
async function emettreCredentialJsonLd({ sujetDid, attributs, anneesValidite = 10 }) {
  const agent     = await getAgent();
  const issuerDid = await didEmetteurWeb();

  const expiration = new Date();
  expiration.setFullYear(expiration.getFullYear() + anneesValidite);

  return agent.createVerifiableCredential({
    credential: {
      '@context': ['https://www.w3.org/2018/credentials/v1', CONTEXTE_URL],
      type: ['VerifiableCredential', 'IdentiteNationale'],
      // Le modèle W3C admet un objet { id } comme une simple chaîne, mais le
      // validateur de MOSIP n'accepte que la chaîne : un objet lui fait
      // répondre « ERR_INVALID_ISSUER : Invalid URI: issuer ».
      issuer: issuerDid,
      issuanceDate:   new Date().toISOString(),
      expirationDate: expiration.toISOString(),
      credentialSubject: {
        id:          sujetDid,
        familyName:  attributs.nom,
        givenName:   attributs.prenom,
        nationality: attributs.nationalite,
        uin:         attributs.uin,
        ...(attributs.face ? { face: attributs.face } : {}),
      },
    },
    proofFormat: 'lds',
  });
}

// ── Émission d'un document ministériel en JSON-LD ─────────────
// Le jumeau JSON-LD du document signé en JWT : mêmes mentions, même position
// de révocation, même clé. Il existe pour une raison d'interopérabilité
// constatée — Inji Verify ne vérifie que ce format — et il a un avantage
// imprévu : compressé, il est plus court que le JWT, ce qui allège le code QR
// imprimé sur l'acte.
async function emettreDocumentJsonLd({ sujetDid, type, attributs, statut = null,
                                       anneesValidite = 100, autorite: code = 'ETAT' }) {
  if (!CONTEXTE_DOCUMENTS_V2_URL) throw new Error('DID_WEB_DOMAINE non configuré');

  // Refuser plutôt que signer à moitié : un champ inconnu du vocabulaire
  // serait écarté de la signature sans le moindre avertissement.
  const manquants = termesInconnus(attributs);
  if (manquants.length) {
    throw new Error(`Champs absents du vocabulaire, donc non signables : ${manquants.join(', ')}`);
  }
  if (!(type in CONTEXTE_DOCUMENTS_V2['@context'])) {
    throw new Error(`Type de document inconnu du vocabulaire : ${type}`);
  }

  const agent = await getAgent();
  const expiration = new Date();
  expiration.setFullYear(expiration.getFullYear() + anneesValidite);

  return agent.createVerifiableCredential({
    credential: {
      '@context': ['https://www.w3.org/2018/credentials/v1', CONTEXTE_DOCUMENTS_V2_URL],
      type: ['VerifiableCredential', type],
      issuer: await didSignataire(code),
      issuanceDate:   new Date().toISOString(),
      expirationDate: expiration.toISOString(),
      ...(statut ? { credentialStatus: statut } : {}),
      credentialSubject: { id: sujetDid, ...attributs },
    },
    proofFormat: 'lds',
  });
}

// ── Émission d'un Verifiable Credential W3C signé (JWT) ───────
async function emettreCredential({ sujetDid, type, attributs, statut = null,
                                   anneesValidite = 10, emetteurWeb = false,
                                   autorite: code = 'ETAT' }) {
  const agent = await getAgent();
  // Un document destiné à des tiers est signé sous le DID « web » : il se
  // résout par une requête HTTPS sur le domaine de l'État, ce qui rattache
  // le document à une institution et non à une simple clé. Le did:key reste
  // l'émetteur par défaut, celui des attestations internes.
  const issuerDid = emetteurWeb && DID_WEB_DOMAINE
    ? await didSignataire(code) : await didEmetteur();

  const expiration = new Date();
  expiration.setFullYear(expiration.getFullYear() + anneesValidite);

  const vc = await agent.createVerifiableCredential({
    credential: {
      '@context': ['https://www.w3.org/2018/credentials/v1'],
      type: ['VerifiableCredential', type],
      issuer: { id: issuerDid },
      issuanceDate: new Date().toISOString(),
      expirationDate: expiration.toISOString(),
      // « credentialStatus » dit au vérificateur où aller lire l'état de
      // CETTE attestation. Sans ce bloc, une révocation resterait sans
      // effet : rien n'inviterait le vérificateur à la consulter.
      ...(statut ? { credentialStatus: statut } : {}),
      credentialSubject: { id: sujetDid, ...attributs },
    },
    proofFormat: 'jwt',
  });

  return vc; // contient vc.proof.jwt (le credential signé)
}

// ── Vérification d'un credential ──────────────────────────────
// Accepte soit l'objet VC complet (JSON-LD), soit directement le JWT.
//
// Deux questions distinctes, et la seconde manquait : la signature dit que
// l'État a bien émis ce document ; elle ne dit rien de ce qu'il en a fait
// depuis. Une attestation révoquée reste parfaitement signée — c'est la liste
// d'état qui tranche. Sans cette lecture, un document annulé passait ce
// contrôle comme un document valide.
//
// `revocation` vaut :
//   « valide »         la liste a été lue, le bit est à 0 ;
//   « revoquee »       la liste a été lue, le bit est à 1 ;
//   « non_controlee »  le document désigne une liste, mais elle est injoignable ;
//   « absente »        le document ne porte aucun bloc de statut.
// `verifie` garde son sens d'origine — la seule signature — pour ne pas
// changer le comportement des appelants qui s'en servent.
async function verifierCredential(credential) {
  const agent = await getAgent();
  // Veramo refuse de vérifier un document JSON-LD portant un bloc de statut
  // s'il n'a pas de greffon pour le lire. La lecture est faite ici, ci-dessous,
  // par _consulterStatut : on lui demande de s'en abstenir plutôt que d'en
  // brancher un second qui ferait la même chose autrement.
  const result = await agent.verifyCredential({
    credential, policies: { credentialStatus: false },
  });
  const verifie = result.verified === true;

  let revocation = 'absente';
  if (verifie) {
    const lu = result.verifiableCredential || credential;
    const statut = typeof lu === 'object' ? lu.credentialStatus : null;
    if (statut?.statusListCredential) {
      const emetteur = typeof lu.issuer === 'object' ? lu.issuer?.id : lu.issuer;
      const bit = await _consulterStatut(statut, emetteur);
      revocation = bit === true ? 'revoquee' : bit === false ? 'valide' : 'non_controlee';
    }
  }

  return {
    verifie,
    revocation,
    credential: result.verifiableCredential || null,
    erreur:  result.error ? (result.error.message || String(result.error)) : null,
  };
}


// ── Vérification d'une présentation reçue d'un portefeuille ───
// Le vérificateur ne consulte aucune base : il vérifie deux signatures
// emboîtées. Celle du PORTEUR, qui prouve que la présentation vient bien du
// portefeuille auquel l'attestation a été délivrée ; et celle de
// l'ÉMETTEUR, qui prouve que l'attestation vient bien de l'État.
//
// Le « nonce » est contrôlé à part : sans lui, une présentation captée une
// fois vaudrait indéfiniment. Une signature valide ne dit pas que la
// présentation répond à CETTE demande.
async function verifierPresentation(presentation, nonceAttendu, audienceAttendue) {
  const agent = await getAgent();
  // L'audience est celle que le vérificateur a annoncée dans sa demande.
  // Sans elle, Veramo refuse de vérifier une présentation qui en porte une
  // — et c'est justifié : une présentation adressée à un autre destinataire
  // ne vaut pas pour nous, même si sa signature est bonne.
  const resultat = await agent.verifyPresentation({
    presentation,
    ...(audienceAttendue ? { domain: audienceAttendue } : {}),
    ...(nonceAttendu ? { challenge: nonceAttendu } : {}),
  });

  if (!resultat.verified) {
    return { valide: false, motif: resultat.error?.message || 'Signature invalide' };
  }

  // Le nonce n'est pas revérifié ici : il est passé plus haut comme
  // « challenge », et c'est Veramo qui le contrôle, à l'endroit du JWT où il
  // se trouve réellement. Une relecture manuelle cherchait au mauvais
  // endroit et refusait des présentations valides.
  // Veramo emboîte : le résultat porte un « verifiablePresentation » qui est
  // lui-même un résultat, et la présentation normalisée se trouve un cran
  // plus bas. Lire le premier niveau ne donnait aucun credential — d'où un
  // refus alors que la signature était bonne.
  const vp = resultat.verifiablePresentation?.verifiablePresentation
          || resultat.verifiablePresentation || {};

  const premier = Array.isArray(vp.verifiableCredential)
    ? vp.verifiableCredential[0] : vp.verifiableCredential;
  if (!premier) return { valide: false, motif: 'Aucune attestation dans la présentation' };

  // Le credential porté peut arriver sous forme d'objet ou de JWT compact.
  // Dans le second cas, Veramo l'a déjà vérifié ; il reste à en lire le
  // contenu, ce que fait `verifyCredential` en le normalisant.
  let credential = premier;
  if (typeof premier === 'string') {
    // Le statut est lu juste après, par _consulterStatut.
    const v = await agent.verifyCredential({ credential: premier,
                                             policies: { credentialStatus: false } });
    if (!v.verified) {
      return { valide: false, motif: "L'attestation portée n'est pas valide" };
    }
    credential = v.verifiableCredential;
  }

  // ── L'attestation a-t-elle été révoquée depuis son émission ? ──
  // Les signatures ne disent rien de cela : une attestation révoquée reste
  // parfaitement signée. C'est la liste publiée par l'émetteur qui tranche,
  // et le vérificateur va la lire lui-même — sans dire à l'émetteur laquelle
  // il contrôle.
  const statut = credential.credentialStatus;
  if (statut?.statusListCredential) {
    const signataire = typeof credential.issuer === 'object'
      ? credential.issuer.id : credential.issuer;
    const etat = await _consulterStatut(statut, signataire);
    if (etat === true) {
      return { valide: false, motif: 'Attestation révoquée par l\'émetteur' };
    }
    // `null` signifie « liste injoignable ». On ne refuse pas pour autant :
    // faire dépendre toute vérification de la disponibilité d'un serveur
    // rendrait l'État capable de bloquer les preuves en éteignant une
    // machine — exactement ce que ce modèle cherche à éviter.
    if (etat === null) {
      console.warn('[SSI] liste d\'état injoignable — révocation non contrôlée');
    }
  }

  // ── L'émetteur est-il une autorité, ou seulement un signataire ? ──
  const emetteur = typeof credential.issuer === 'object'
    ? credential.issuer.id : credential.issuer;
  const confiance = await emetteursDeConfiance();
  if (!confiance.has(emetteur)) {
    // Le message ne nomme pas l'émetteur refusé : le porteur d'une
    // attestation forgée n'a pas à savoir quelle clé aurait été acceptée.
    console.warn('[SSI] présentation refusée — émetteur inconnu :', emetteur);
    return { valide: false,
             motif: "L'attestation n'a pas été délivrée par une autorité reconnue" };
  }

  // ── Le porteur est-il bien celui à qui l'attestation a été délivrée ? ──
  // Sans ce contrôle, il suffirait de récupérer l'attestation d'autrui — un
  // fichier, une capture — et de la présenter dans SA PROPRE présentation.
  // Les deux signatures seraient valides : celle de l'État sur l'attestation,
  // la sienne sur la présentation. Ce qui manque est le lien entre les deux.
  const sujet = credential.credentialSubject || {};
  const porteur = vp.holder || resultat.issuer;
  if (sujet.id && porteur && sujet.id !== porteur) {
    console.warn('[SSI] présentation refusée — porteur distinct du sujet');
    return { valide: false,
             motif: "Cette attestation a été délivrée à une autre personne" };
  }

  return {
    valide: true,
    emetteur_reconnu: true,
    porteur_lie: !!sujet.id,
    revocation_controlee: !!statut?.statusListCredential,
    porteur: porteur || sujet.id,
    emetteur: typeof credential.issuer === 'object'
      ? credential.issuer.id : credential.issuer,
    type: credential.type,
    attributs: sujet,
    expire_le: credential.expirationDate || null,
  };
}


// ── Signature d'un objet de demande OpenID4VP (JAR) ───────────
// Certains portefeuilles n'acceptent pas une demande de vérification en
// clair : ils exigent un JWT signé, dont ils vérifient la signature contre
// une identité qu'ils savent résoudre. C'est le sens du sigle JAR — « JWT
// Secured Authorization Request » — et c'est ce que réclame Empe.
//
// On signe avec la clé de l'État, celle du document publié sous
// « did:web ». Le portefeuille la résout par une requête HTTPS et vérifie
// lui-même que la demande vient bien de l'émetteur qu'elle prétend être.
// C'est plus fort qu'une demande non signée : le citoyen sait QUI demande,
// et pas seulement où la réponse ira.
async function signerObjetDemande(charge) {
  const agent = await getAgent();
  const did   = await didEmetteurWeb();
  const identifiant = await agent.didManagerGet({ did });

  const cle = identifiant.keys?.[0];
  if (!cle) throw new Error('Aucune clé attachée au DID de l\'émetteur');

  const entete = {
    alg: 'EdDSA',
    // Le « kid » désigne la méthode de vérification DANS le document publié.
    // Sans lui, le portefeuille doit deviner laquelle des clés essayer.
    kid: `${did}#key-1`,
    typ: 'oauth-authz-req+jwt',
  };

  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const corps = { ...charge, iss: did };
  const aSigner = `${b64(entete)}.${b64(corps)}`;

  const signature = await agent.keyManagerSign({
    keyRef: cle.kid, data: aSigner, algorithm: 'EdDSA', encoding: 'utf-8',
  });

  return `${aSigner}.${signature.replace(/=+$/, '')}`;
}


// ── La liste d'état, signée par l'État ────────────────────────
// Signée en JWT et non en JSON-LD : le JSON-LD exigerait de publier un
// contexte décrivant le vocabulaire de la liste, et une erreur dans ce
// contexte rendrait le document illisible sans que rien ne le signale. Le
// JWT porte le même contenu et se vérifie contre le même DID.
//
// L'émetteur est le DID « web », celui que n'importe qui résout par une
// requête HTTPS — une liste d'état signée par une clé introuvable ne
// prouverait rien.
async function emettreListeStatut({ base, sujet, anneesValidite = 1,
                                    autorite: code = 'ETAT' }) {
  const agent     = await getAgent();
  const issuerDid = await didSignataire(code);

  const expiration = new Date();
  expiration.setFullYear(expiration.getFullYear() + anneesValidite);

  // Signée en JSON-LD : c'est le seul format sous lequel Inji Verify accepte
  // de lire une liste. Notre propre vérificateur, lui, lit les deux — Veramo
  // vérifie indifféremment l'une ou l'autre preuve.
  const vc = await agent.createVerifiableCredential({
    credential: {
      '@context': ['https://www.w3.org/2018/credentials/v1', CONTEXTE_STATUT_URL],
      type: ['VerifiableCredential', 'BitstringStatusListCredential'],
      // En chaîne et non en objet : le validateur de MOSIP refuse l'objet
      // (« ERR_INVALID_ISSUER »), comme pour les documents.
      issuer: issuerDid,
      // Chaque autorité publie SA liste : la mairie révoque ses actes, elle
      // n'a rien à dire des passeports.
      id: `${base}/${autorite(code).cheminStatut}`,
      issuanceDate: new Date().toISOString(),
      expirationDate: expiration.toISOString(),
      credentialSubject: sujet,
    },
    proofFormat: 'lds',
  });

  return vc;
}


/**
 * Lit un bit dans la liste d'état publiée. Rend true (révoquée), false
 * (valide) ou null (liste injoignable ou illisible).
 */
async function _consulterStatut(entree, emetteurAttendu = null) {
  try {
    const axios = require('axios');
    const { data } = await axios.get(entree.statusListCredential, { timeout: 8000 });

    // La liste est signée : on la vérifie avant de s'y fier, sinon
    // n'importe qui pourrait en servir une remise à zéro.
    const agent = await getAgent();
    const verif = await agent.verifyCredential({ credential: data });
    if (!verif.verified) {
      console.warn('[SSI] liste d\'état de signature invalide — ignorée');
      return null;
    }

    // Et signée par CELUI QUI A ÉMIS le document, non par un signataire
    // quelconque. Sans ce contrôle, il suffisait qu'un document désigne une
    // liste signée par n'importe quelle clé valide — la sienne, au besoin —
    // pour que sa révocation n'ait plus aucun effet. La question n'est pas
    // « cette liste est-elle signée ? » mais « par l'autorité qui peut
    // révoquer ce document ? ».
    const lue = verif.verifiableCredential || data;
    const signataire = typeof lue.issuer === 'object' ? lue.issuer?.id : lue.issuer;
    if (emetteurAttendu && signataire !== emetteurAttendu) {
      console.warn(`[SSI] liste d'état signée par ${signataire}, `
                 + `attendue de ${emetteurAttendu} — ignorée`);
      return null;
    }

    const sujet = verif.verifiableCredential?.credentialSubject
               || data.credentialSubject || {};
    if (!sujet.encodedList) return null;

    const statutService = require('./statut.service');
    return statutService.lireBit(sujet.encodedList, Number(entree.statusListIndex));
  } catch (err) {
    console.warn('[SSI] consultation de la liste d\'état impossible :', err.message);
    return null;
  }
}


// ── Les émetteurs auxquels le vérificateur se fie ─────────────
// Une signature valide ne prouve qu'une chose : que celui qui l'a apposée
// détenait la clé correspondante. Elle ne dit RIEN de son autorité.
//
// Sans ce contrôle, n'importe qui pouvait fabriquer une attestation
// « IdentiteNationale » au nom d'un tiers, la signer avec SA PROPRE clé, la
// présenter au vérificateur — et obtenir « identité vérifiée ». La
// signature était parfaitement valide : c'était la sienne.
//
// La liste est construite à partir des clés de l'État plutôt qu'écrite en
// dur : une valeur recopiée finit toujours par diverger de la clé réelle,
// et le jour où elle diverge, le vérificateur refuse tout sans qu'on
// comprenne pourquoi.
let _confianceCache = null;

async function emetteursDeConfiance() {
  if (_confianceCache) return _confianceCache;

  const liste = new Set();

  // Les clés publiées sous did:web — celles qui signent les documents
  // délivrés, et les seules qu'un tiers puisse résoudre. Il y en a une par
  // autorité : l'État pour les titres nationaux, la commune pour l'état civil.
  if (DID_WEB_DOMAINE) {
    for (const code of Object.keys(AUTORITES)) {
      try { liste.add(await didEmetteurWeb(code)); }
      catch (err) { console.warn(`[SSI] did:web ${code} indisponible :`, err.message); }
    }
  }

  // La clé did:key de la plateforme, qui signe les copies remises aux
  // portefeuilles. Elle appartient au même État : l'exclure ferait rejeter
  // les attestations déjà délivrées.
  try { liste.add(await didEmetteur()); }
  catch (err) { console.warn('[SSI] did:key indisponible :', err.message); }

  // Une administration tierce peut être ajoutée par configuration, sans
  // toucher au code — c'est ce qui permettrait à un autre ministère
  // d'émettre sous sa propre clé.
  for (const d of (process.env.SSI_EMETTEURS_AUTORISES || '').split(',')) {
    const v = d.trim();
    if (v) liste.add(v);
  }

  _confianceCache = liste;
  return liste;
}

module.exports = {
  getAgent,
  creerDidCitoyen,
  didEmetteur,
  didEmetteurWeb,
  AUTORITES,
  cleAutorite,
  emettreCredential,
  emettreCredentialJsonLd,
  emettreDocumentJsonLd,
  termesInconnus,
  CONTEXTE_DOCUMENTS,
  CONTEXTE_DOCUMENTS_URL,
  CONTEXTE_DOCUMENTS_V2,
  CONTEXTE_DOCUMENTS_V2_URL,
  CONTEXTE_DOCUMENTS_V3,
  CONTEXTE_DOCUMENTS_V3_URL,
  CONTEXTE_DOCUMENTS_V4,
  CONTEXTE_DOCUMENTS_V4_URL,
  CONTEXTE_DOCUMENTS_V5,
  CONTEXTE_DOCUMENTS_V5_URL,
  CONTEXTE_STATUT,
  CONTEXTE_STATUT_URL,
  emettreListeStatut,
  verifierCredential,
  verifierPresentation,
  emetteursDeConfiance,
  signerObjetDemande,
  DID_WEB_DOMAINE,
};
