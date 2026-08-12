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
  },
};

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

    // Fournisseur JSON-LD : Ed25519Signature2018 est retenu plutôt que 2020,
    // car c'est la suite la plus éprouvée côté Veramo, et les deux sont
    // acceptées par Inji Verify.
    const fournisseurs = [new CredentialProviderJWT()];
    if (DID_WEB_DOMAINE) {
      fournisseurs.push(new CredentialProviderLD({
        contextMaps: [LdDefaultContexts, new Map([[CONTEXTE_URL, CONTEXTE_IDENTITE]])],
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
          }),
        }),
        new CredentialPlugin(fournisseurs),
      ],
    });
  })();

  return _agentPromise;
}

// ── Dérivation déterministe d'une clé privée Ed25519 (32 octets) ──
function deriverCle(label) {
  return crypto.createHash('sha256').update(`${MASTER_SEED}:${label}`).digest('hex');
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

// ── DID de l'émetteur (l'État / le registre national) ─────────
async function didEmetteur() {
  const agent = await getAgent();
  const identifier = await agent.didManagerCreate({
    provider: 'did:key',
    options: { keyType: 'Ed25519', privateKeyHex: deriverCle('emetteur:republique-de-guinee') },
  });
  return identifier.did;
}

// ── DID de l'émetteur au format did:web ───────────────────────
// Même clé que didEmetteur() : seul le nom change. Le document DID
// correspondant est publié sur https://<domaine>/.well-known/did.json
// Contrairement à did:key, un did:web porte un alias unique : le recréer lève
// une erreur. On récupère donc l'identifiant existant s'il est déjà connu.
async function didEmetteurWeb() {
  if (!DID_WEB_DOMAINE) throw new Error('DID_WEB_DOMAINE non configuré');
  const agent = await getAgent();

  try {
    const existant = await agent.didManagerGetByAlias({
      alias: DID_WEB_DOMAINE, provider: 'did:web',
    });
    if (existant?.did) return existant.did;
  } catch { /* pas encore créé : on le crée ci-dessous */ }

  // Attention : le fournisseur did:web attend la clé sous options.key,
  // là où did:key la prend directement dans options. Passer privateKeyHex au
  // mauvais niveau fait générer une clé aléatoire, sans erreur — le credential
  // est alors signé par une clé absente du document DID publié.
  const identifier = await agent.didManagerCreate({
    provider: 'did:web',
    alias:    DID_WEB_DOMAINE,
    options:  {
      key: { type: 'Ed25519', privateKeyHex: deriverCle('emetteur:republique-de-guinee') },
    },
  });
  return identifier.did;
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
      },
    },
    proofFormat: 'lds',
  });
}

// ── Émission d'un Verifiable Credential W3C signé (JWT) ───────
async function emettreCredential({ sujetDid, type, attributs, anneesValidite = 10 }) {
  const agent     = await getAgent();
  const issuerDid = await didEmetteur();

  const expiration = new Date();
  expiration.setFullYear(expiration.getFullYear() + anneesValidite);

  const vc = await agent.createVerifiableCredential({
    credential: {
      '@context': ['https://www.w3.org/2018/credentials/v1'],
      type: ['VerifiableCredential', type],
      issuer: { id: issuerDid },
      issuanceDate: new Date().toISOString(),
      expirationDate: expiration.toISOString(),
      credentialSubject: { id: sujetDid, ...attributs },
    },
    proofFormat: 'jwt',
  });

  return vc; // contient vc.proof.jwt (le credential signé)
}

// ── Vérification cryptographique d'un credential ──────────────
// Accepte soit l'objet VC complet, soit directement le JWT.
async function verifierCredential(credential) {
  const agent = await getAgent();
  const result = await agent.verifyCredential({ credential });
  return {
    verifie: result.verified === true,
    erreur:  result.error ? (result.error.message || String(result.error)) : null,
  };
}

module.exports = {
  getAgent,
  creerDidCitoyen,
  didEmetteur,
  didEmetteurWeb,
  emettreCredential,
  emettreCredentialJsonLd,
  verifierCredential,
  DID_WEB_DOMAINE,
};
