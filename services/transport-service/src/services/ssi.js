// ══════════════════════════════════════════════════════════════
// LA SIGNATURE DU CENTRE SIGPC (Ministère des Transports)
//
// La clé privée du transport (SSI_TRANSPORT_CLE) est ICI, et nulle part
// ailleurs — ni le guichet ni la mairie ne la détiennent. Même principe
// que la mairie (lot 4) : une autorité distincte, une clé distincte, un
// DID distinct (did:web:<domaine>:transport-guinee).
//
// Le vocabulaire v4 (publié, copié dans contextes/) définit déjà
// PermisConduire et numero_document — hérités des tout premiers
// documents de l'État. Seuls quatre termes manquent : categorie_permis,
// examen_medical_valide, examen_reussi, date_examen. Ils vont dans une
// NOUVELLE version (v5) : une version publiée ne se modifie plus.
// ══════════════════════════════════════════════════════════════
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const DOMAINE = (process.env.DID_WEB_DOMAINE || '').trim();
const CHEMIN_DID = 'transport-guinee';
const DID = DOMAINE ? `did:web:${DOMAINE}:${CHEMIN_DID}` : null;
const LIBELLE = 'Ministère des Transports — centres SIGPC';

const lire = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, '../../contextes', f), 'utf8'));
const CONTEXTE_V4 = lire('documents-gn-v4.jsonld');
const CONTEXTE_STATUT = {
  '@context': {
    '@version': 1.1, '@protected': true,
    statut: 'https://www.w3.org/ns/credentials/status#',
    BitstringStatusList: 'statut:BitstringStatusList',
    BitstringStatusListCredential: 'statut:BitstringStatusListCredential',
    statusPurpose: 'statut:statusPurpose',
    encodedList: 'statut:encodedList',
  },
};

const URL = (f) => (DOMAINE ? `https://${DOMAINE}/contexts/${f}` : null);
const CONTEXTE_V4_URL = URL('documents-gn-v4.jsonld');
const CONTEXTE_STATUT_URL = URL('statut-gn.jsonld');

// Version 5 : le permis de conduire biométrique. Construite en couche sur
// v4, comme v4 l'a été sur v3 — jamais en modifiant une version publiée.
const CONTEXTE_V5_URL = URL('documents-gn-v5.jsonld');
const CONTEXTE_V5 = {
  '@context': {
    ...CONTEXTE_V4['@context'],
    categorie_permis: 'gn:categorie_permis',
    examen_medical_valide: 'gn:examen_medical_valide',
    examen_reussi: 'gn:examen_reussi',
    date_examen: 'gn:date_examen',
  },
};

/** Les champs d'un document que le vocabulaire ne définit pas. */
function termesInconnus(objet, connus = CONTEXTE_V5['@context'], prefixe = '') {
  const manquants = [];
  for (const [cle, valeur] of Object.entries(objet || {})) {
    if (cle === 'id' || cle === 'type') continue;
    if (!(cle in connus)) manquants.push(prefixe + cle);
    if (valeur && typeof valeur === 'object' && !Array.isArray(valeur)) {
      manquants.push(...termesInconnus(valeur, connus, `${prefixe}${cle}.`));
    }
  }
  return manquants;
}

// ── La clé ────────────────────────────────────────────────────
function cle() {
  const v = (process.env.SSI_TRANSPORT_CLE || '').trim();
  return /^[0-9a-f]{64}$/i.test(v) ? v.toLowerCase() : null;
}

function clePublique(hexPrivee) {
  const prive = crypto.createPrivateKey({
    key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.from(hexPrivee, 'hex')]),
    format: 'der', type: 'pkcs8',
  });
  const spki = crypto.createPublicKey(prive).export({ format: 'der', type: 'spki' });
  return spki.subarray(spki.length - 32);
}

function base58(octets) {
  const A = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  let n = BigInt('0x' + Buffer.from(octets).toString('hex'));
  let s = '';
  while (n > 0n) { s = A[Number(n % 58n)] + s; n /= 58n; }
  for (const o of octets) { if (o === 0) s = '1' + s; else break; }
  return s;
}

const disponible = () => Boolean(DID && cle());

// ── L'agent Veramo ────────────────────────────────────────────
let _agent = null;
async function agent() {
  if (_agent) return _agent;
  _agent = (async () => {
    const { createAgent } = await import('@veramo/core');
    const { DIDManager, MemoryDIDStore } = await import('@veramo/did-manager');
    const { KeyManager, MemoryKeyStore, MemoryPrivateKeyStore } = await import('@veramo/key-manager');
    const { KeyManagementSystem } = await import('@veramo/kms-local');
    const { WebDIDProvider } = await import('@veramo/did-provider-web');
    const { CredentialPlugin } = await import('@veramo/credential-w3c');
    const { CredentialProviderJWT } = await import('@veramo/credential-jwt');
    const { CredentialProviderLD, LdDefaultContexts, VeramoEd25519Signature2018 } = await import('@veramo/credential-ld');
    const { DIDResolverPlugin } = await import('@veramo/did-resolver');
    const { Resolver } = await import('did-resolver');
    const webDidResolver = await import('web-did-resolver');

    const a = createAgent({
      plugins: [
        new KeyManager({ store: new MemoryKeyStore(),
          kms: { local: new KeyManagementSystem(new MemoryPrivateKeyStore()) } }),
        new DIDManager({ store: new MemoryDIDStore(), defaultProvider: 'did:web',
          providers: { 'did:web': new WebDIDProvider({ defaultKms: 'local' }) } }),
        new DIDResolverPlugin({ resolver: new Resolver({ ...webDidResolver.getResolver() }) }),
        new CredentialPlugin([
          new CredentialProviderJWT(),
          new CredentialProviderLD({
            contextMaps: [LdDefaultContexts, new Map([
              [CONTEXTE_V4_URL, CONTEXTE_V4],
              [CONTEXTE_V5_URL, CONTEXTE_V5],
              [CONTEXTE_STATUT_URL, CONTEXTE_STATUT],
            ])],
            suites: [new VeramoEd25519Signature2018()],
          }),
        ]),
      ],
    });

    await a.didManagerCreate({
      provider: 'did:web', alias: `${DOMAINE}:${CHEMIN_DID}`,
      options: { key: { type: 'Ed25519', privateKeyHex: cle() } },
    });
    return a;
  })();
  _agent.catch(() => { _agent = null; });
  return _agent;
}

/** Signe un permis : le jumeau JSON-LD et le JWT, sur les mêmes mentions
 * et la même position. */
async function signerActe({ attributs, statut, type = 'PermisConduire' }) {
  if (!disponible()) throw new Error('Signature indisponible : SSI_TRANSPORT_CLE ou DID_WEB_DOMAINE absent');
  const manquants = termesInconnus(attributs);
  if (manquants.length) throw new Error(`Champs absents du vocabulaire, donc non signables : ${manquants.join(', ')}`);

  const a = await agent();
  // Un permis expire réellement — dix ans, catégorie B — contrairement aux
  // actes d'état civil, qui ne périment quasiment jamais.
  const emission = new Date();
  const expiration = new Date(emission); expiration.setFullYear(expiration.getFullYear() + 10);
  const commun = {
    type: ['VerifiableCredential', type],
    issuanceDate: emission.toISOString(),
    expirationDate: expiration.toISOString(),
    credentialStatus: statut,
    credentialSubject: { ...attributs },
  };

  const vcJsonLd = await a.createVerifiableCredential({
    credential: { '@context': ['https://www.w3.org/2018/credentials/v1', CONTEXTE_V5_URL], issuer: DID, ...commun },
    proofFormat: 'lds',
  });
  const vcJwt = await a.createVerifiableCredential({
    credential: { '@context': ['https://www.w3.org/2018/credentials/v1'], issuer: { id: DID }, ...commun },
    proofFormat: 'jwt',
  });
  return { vcJsonLd, vcJwt: vcJwt.proof.jwt };
}

async function signerListe({ id, sujet }) {
  if (!disponible()) throw new Error('Signature indisponible');
  const a = await agent();
  const expiration = new Date(); expiration.setFullYear(expiration.getFullYear() + 1);
  return a.createVerifiableCredential({
    credential: {
      '@context': ['https://www.w3.org/2018/credentials/v1', CONTEXTE_STATUT_URL],
      type: ['VerifiableCredential', 'BitstringStatusListCredential'],
      issuer: DID, id,
      issuanceDate: new Date().toISOString(),
      expirationDate: expiration.toISOString(),
      credentialSubject: sujet,
    },
    proofFormat: 'lds',
  });
}

async function verifier(credential) {
  const a = await agent();
  const r = await a.verifyCredential({ credential, policies: { credentialStatus: false } });
  return r.verified === true;
}

async function controlerCle() {
  if (!DOMAINE) return console.warn('[transport] DID_WEB_DOMAINE absent — le transport ne signera pas.');
  if (!cle()) return console.warn('[transport] SSI_TRANSPORT_CLE absente — le transport ne signera pas.');
  const locale = base58(clePublique(cle()));
  try {
    const r = await fetch(`https://${DOMAINE}/${CHEMIN_DID}/did.json`, { signal: AbortSignal.timeout(8000) });
    const doc = await r.json();
    const publiee = doc.verificationMethod?.find((m) => m.id === `${DID}#key-1`)?.publicKeyBase58;
    if (publiee === locale) console.log(`[transport] clé de signature conforme au DID publié (${DID})`);
    else console.error(`[transport] ⚠ la clé détenue NE correspond PAS au DID publié ${DID} : les permis signés seront invérifiables`);
  } catch (err) {
    console.warn(`[transport] document DID injoignable (${err.message}) — clé non contrôlée`);
  }
}

module.exports = {
  DID, LIBELLE, CONTEXTE_V5, CONTEXTE_V5_URL, termesInconnus,
  disponible, signerActe, signerListe, verifier, controlerCle,
  clePubliqueBase58: () => (cle() ? base58(clePublique(cle())) : null),
};
