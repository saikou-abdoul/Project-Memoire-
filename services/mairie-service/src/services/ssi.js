// ══════════════════════════════════════════════════════════════
// LA SIGNATURE DE LA MAIRIE
//
// La clé privée de la mairie (SSI_MAIRIE_CLE) est ICI, et nulle part
// ailleurs. Jusqu'au lot 4, c'est le service d'authentification du guichet
// qui la détenait et signait les actes « au nom de la mairie » : la
// distinction entre les deux autorités n'existait que dans le nom du DID.
// Désormais, qui détient le guichet ne peut plus produire un acte de
// naissance — il faut la mairie.
//
// Le DID ne change pas (did:web:<domaine>:mairie-conakry) : c'est la même
// clé, déplacée. Aucun document DID à republier, et les actes déjà délivrés
// restent vérifiables.
// ══════════════════════════════════════════════════════════════
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const DOMAINE = (process.env.DID_WEB_DOMAINE || '').trim();
const CHEMIN_DID = 'mairie-conakry';
const DID = DOMAINE ? `did:web:${DOMAINE}:${CHEMIN_DID}` : null;
const LIBELLE = "Mairie de Conakry - service de l'état civil";

// ── Les vocabulaires ──────────────────────────────────────────
// La version 2 est PUBLIÉE : on en garde une copie exacte (contextes/), et la
// version 3 en est dérivée. Elle ne peut donc pas diverger de la 2 sur les
// termes communs — un terme redéfini autrement changerait le sens de tous
// les actes qui l'emploient.
const lire = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, '../../contextes', f), 'utf8'));
const CONTEXTE_V2 = lire('documents-gn-v2.jsonld');
const CONTEXTE_STATUT = lire('statut-gn.jsonld');

const URL = (f) => (DOMAINE ? `https://${DOMAINE}/contexts/${f}` : null);
const CONTEXTE_V2_URL = URL('documents-gn-v2.jsonld');
const CONTEXTE_STATUT_URL = URL('statut-gn.jsonld');

// Version 3 : le circuit à deux niveaux (Code civil, art. 185 et 191).
//   delivre_par   l'OFFICIER qui signe — déjà dans la v2 ;
//   etabli_par    l'AGENT qui a instruit — nouveau. Imprimé sur l'acte sans
//                 être couvert par la signature, il serait modifiable sur une
//                 copie sans que la vérification le remarque.
const CONTEXTE_V3_URL = URL('documents-gn-v3.jsonld');
const CONTEXTE_V3 = {
  '@context': {
    ...CONTEXTE_V2['@context'],
    etabli_par: 'gn:etabli_par',
  },
};

// Version 4 : le décès. Une fois publiée, une version ne se modifie plus
// (voir scripts/publier-contexte-v3.js) : les nouveaux termes vont à une
// nouvelle adresse plutôt que dans v3, même si l'ajout serait en lui-même
// sans danger pour les actes déjà signés.
const CONTEXTE_V4_URL = URL('documents-gn-v4.jsonld');
const CONTEXTE_V4 = {
  '@context': {
    ...CONTEXTE_V3['@context'],
    ActeDeces: 'gn:ActeDeces',
    date_deces: 'gn:date_deces',
    heure_deces: 'gn:heure_deces',
    lieu_deces: 'gn:lieu_deces',
    // Le mariage, ajouté à la même version que le décès : les deux sont
    // des événements d'état civil au même sens, et v4 n'est pas encore
    // publiée au moment où l'un et l'autre sont construits.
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
    // existent déjà depuis v1/v2 (un des cinq documents de base émis par
    // l'État) ; seuls secteur, concession et motif sont nouveaux : la
    // mairie ne les composait pas encore sur un acte qu'elle signe elle-même.
    secteur: 'gn:secteur',
    concession: 'gn:concession',
    motif: 'gn:motif',
  },
};

/** Les champs d'un document que le vocabulaire ne définit pas. V4 contient
 * tous les termes de V3 : un acte de naissance s'y valide aussi bien. */
function termesInconnus(objet, connus = CONTEXTE_V4['@context'], prefixe = '') {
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
// Pas de repli : l'ancien service dérivait une clé de secours d'une graine
// commune, ce qui faisait de la mairie et de l'État une seule autorité
// sous deux noms. Ici, sans clé déclarée, la mairie ne signe pas.
function cle() {
  const v = (process.env.SSI_MAIRIE_CLE || '').trim();
  return /^[0-9a-f]{64}$/i.test(v) ? v.toLowerCase() : null;
}

/** La clé publique brute (32 octets), calculée depuis la clé privée. */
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

/** Disponible : un domaine pour le DID et une clé pour signer. */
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
              [CONTEXTE_V2_URL, CONTEXTE_V2],
              [CONTEXTE_V3_URL, CONTEXTE_V3],
              [CONTEXTE_V4_URL, CONTEXTE_V4],
              [CONTEXTE_STATUT_URL, CONTEXTE_STATUT],
            ])],
            suites: [new VeramoEd25519Signature2018()],
          }),
        ]),
      ],
    });

    // Le fournisseur did:web attend la clé sous options.key : ailleurs, il
    // en tirerait une au hasard sans rien dire, et signerait avec une clé
    // absente du document publié.
    await a.didManagerCreate({
      provider: 'did:web', alias: `${DOMAINE}:${CHEMIN_DID}`,
      options: { key: { type: 'Ed25519', privateKeyHex: cle() } },
    });
    return a;
  })();
  _agent.catch(() => { _agent = null; });
  return _agent;
}

// ── Ce que la mairie signe ────────────────────────────────────

/**
 * Signe un acte : le jumeau JSON-LD (vocabulaire v3, lu par Inji Verify) et
 * le JWT (portefeuilles), sur les mêmes mentions et la même position.
 */
async function signerActe({ attributs, statut, type = 'ActeNaissance' }) {
  if (!disponible()) throw new Error('Signature indisponible : SSI_MAIRIE_CLE ou DID_WEB_DOMAINE absent');
  const manquants = termesInconnus(attributs);
  if (manquants.length) throw new Error(`Champs absents du vocabulaire, donc non signables : ${manquants.join(', ')}`);

  const a = await agent();
  // Un acte de naissance ne périme pas : l'expiration est repoussée d'un
  // siècle plutôt qu'omise, certains vérificateurs l'exigeant.
  const emission = new Date();
  const expiration = new Date(emission); expiration.setFullYear(expiration.getFullYear() + 100);
  const commun = {
    type: ['VerifiableCredential', type],
    issuanceDate: emission.toISOString(),
    expirationDate: expiration.toISOString(),
    credentialStatus: statut,
    // Pas d'identifiant de sujet : l'acte porte sur la personne concernée,
    // que détiendra souvent quelqu'un d'autre — le parent pour l'enfant.
    // L'UIN, dans les mentions, dit de qui il s'agit.
    credentialSubject: { ...attributs },
  };

  // Les actes déjà signés référencent v3 : ne pas y toucher. Décès et
  // mariage n'existaient pas à l'époque ; l'attestation de résidence, elle,
  // existait déjà (v1/v2) mais jamais signée par LA MAIRIE avec secteur,
  // concession et motif — des termes que v3 ne connaît pas. Les trois
  // pointent donc vers v4.
  const contexteDocument = (type === 'ActeDeces' || type === 'ActeMariage' || type === 'AttestationResidence')
    ? CONTEXTE_V4_URL : CONTEXTE_V3_URL;
  const vcJsonLd = await a.createVerifiableCredential({
    // En chaîne : le validateur de MOSIP refuse un émetteur en objet.
    credential: { '@context': ['https://www.w3.org/2018/credentials/v1', contexteDocument], issuer: DID, ...commun },
    proofFormat: 'lds',
  });
  const vcJwt = await a.createVerifiableCredential({
    credential: { '@context': ['https://www.w3.org/2018/credentials/v1'], issuer: { id: DID }, ...commun },
    proofFormat: 'jwt',
  });
  return { vcJsonLd, vcJwt: vcJwt.proof.jwt };
}

/** La liste de révocation, elle-même signée — sinon on la remettrait à zéro. */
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

/** Vérifie un document signé (JSON-LD ou JWT) — la signature seule. */
async function verifier(credential) {
  const a = await agent();
  const r = await a.verifyCredential({ credential, policies: { credentialStatus: false } });
  return r.verified === true;
}

/**
 * Au démarrage : la clé détenue est-elle celle que le monde connaît ? Une
 * clé qui ne correspond pas au document DID publié produirait des actes
 * parfaitement signés — et que personne ne pourrait vérifier.
 */
async function controlerCle() {
  if (!DOMAINE) return console.warn('[mairie] DID_WEB_DOMAINE absent — la mairie ne signera pas.');
  if (!cle()) return console.warn('[mairie] SSI_MAIRIE_CLE absente — la mairie ne signera pas.');
  const locale = base58(clePublique(cle()));
  try {
    const r = await fetch(`https://${DOMAINE}/${CHEMIN_DID}/did.json`, { signal: AbortSignal.timeout(8000) });
    const doc = await r.json();
    const publiee = doc.verificationMethod?.find((m) => m.id === `${DID}#key-1`)?.publicKeyBase58;
    if (publiee === locale) console.log(`[mairie] clé de signature conforme au DID publié (${DID})`);
    else console.error(`[mairie] ⚠ la clé détenue NE correspond PAS au DID publié ${DID} : les actes signés seront invérifiables`);
  } catch (err) {
    console.warn(`[mairie] document DID injoignable (${err.message}) — clé non contrôlée`);
  }
}

module.exports = {
  DID, LIBELLE, CONTEXTE_V3, CONTEXTE_V3_URL, CONTEXTE_V4, CONTEXTE_V4_URL, termesInconnus,
  disponible, signerActe, signerListe, verifier, controlerCle,
  clePubliqueBase58: () => (cle() ? base58(clePublique(cle())) : null),
};
