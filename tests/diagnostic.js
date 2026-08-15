// Pourquoi un credential altéré passe-t-il la vérification ?
// Hypothèse : les termes du credentialSubject ne sont pas couverts par la
// signature, parce qu'ils ne sont pas définis dans le contexte au bon endroit.
const ssi = require('/app/src/services/ssi.service');

(async () => {
  const sujet = await ssi.creerDidCitoyen('96944662741625');
  const vc = await ssi.emettreCredentialJsonLd({
    sujetDid: sujet,
    attributs: { nom: 'BAH', prenom: 'Amadou Oury', uin: '96944662741625', nationalite: 'Guinéenne' },
  });

  const essai = async (etiquette, modif) => {
    const copie = JSON.parse(JSON.stringify(vc));
    modif(copie);
    const r = await ssi.verifierCredential(copie);
    console.log(`  ${etiquette.padEnd(42)} → ${r.verifie ? 'ACCEPTÉ (!)' : 'rejeté'}`);
  };

  console.log('Altérations et réaction du vérificateur :\n');
  await essai('credentialSubject.familyName → DIALLO', c => c.credentialSubject.familyName = 'DIALLO');
  await essai('credentialSubject.uin → 00000000000000',  c => c.credentialSubject.uin = '00000000000000');
  await essai('credentialSubject.id → autre DID',        c => c.credentialSubject.id = 'did:key:z6MkrxR6rwzFfrpVtrDskzCPzcaKpLuxAi7DM54SKq6Uiwjy');
  await essai('issuanceDate → 2020-01-01',               c => c.issuanceDate = '2020-01-01T00:00:00.000Z');
  await essai('issuer → autre domaine',                  c => c.issuer = 'did:web:example.com');
  await essai('proof.proofValue tronquée',               c => c.proof.jws = (c.proof.jws || '').slice(0, -6) + 'AAAAAA');

  // Que reste-t-il après normalisation JSON-LD ?
  console.log('\nDocument tel que le voit la canonicalisation JSON-LD :');
  const jsonld = require('/app/node_modules/@digitalcredentials/jsonld');
  const sansPreuve = JSON.parse(JSON.stringify(vc));
  delete sansPreuve.proof;
  try {
    const nq = await jsonld.canonize(sansPreuve, {
      algorithm: 'URDNA2015', format: 'application/n-quads',
      documentLoader: async (url) => { throw new Error('contexte distant refusé : ' + url); },
    });
    console.log(nq || '  (vide)');
  } catch (e) {
    console.log('  canonicalisation directe indisponible :', e.message.slice(0, 120));
  }
})().catch(e => { console.error('ÉCHEC :', e.message); process.exit(1); });
