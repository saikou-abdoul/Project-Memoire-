// Écrit le vocabulaire v4 à publier sur le domaine, à partir de l'objet
// dont la mairie se sert pour signer : les deux ne peuvent pas diverger.
//
//   DID_WEB_DOMAINE=gudustech.com node scripts/publier-contexte-v4.js
//
// Produit did-web/contexts/documents-gn-v4.jsonld, à téléverser à
// https://<domaine>/contexts/documents-gn-v4.jsonld. Ajoute les termes du
// décès à ceux de v3, sans y toucher — v3 reste l'adresse des actes déjà
// signés. Une fois publié, il ne se modifie plus : une version 5 irait à
// une autre adresse.
const fs = require('fs');
const path = require('path');
const { CONTEXTE_V4, CONTEXTE_V4_URL } = require('../src/services/ssi');

if (!CONTEXTE_V4_URL) {
  console.error('DID_WEB_DOMAINE absent');
  process.exit(1);
}
const cible = path.join(__dirname, '../../../did-web/contexts/documents-gn-v4.jsonld');
fs.writeFileSync(cible, `${JSON.stringify(CONTEXTE_V4, null, 2)}\n`);
console.log(`${cible}\n→ à publier à ${CONTEXTE_V4_URL}`);
