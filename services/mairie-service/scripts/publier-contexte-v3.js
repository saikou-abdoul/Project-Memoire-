// Écrit le vocabulaire v3 à publier sur le domaine, à partir de l'objet
// dont la mairie se sert pour signer : les deux ne peuvent pas diverger.
//
//   DID_WEB_DOMAINE=gudustech.com node scripts/publier-contexte-v3.js
//
// Produit did-web/contexts/documents-gn-v3.jsonld, à téléverser à
// https://<domaine>/contexts/documents-gn-v3.jsonld. Une fois publié, il ne
// se modifie plus : une version 4 irait à une autre adresse.
const fs = require('fs');
const path = require('path');
const { CONTEXTE_V3, CONTEXTE_V3_URL } = require('../src/services/ssi');

if (!CONTEXTE_V3_URL) {
  console.error('DID_WEB_DOMAINE absent');
  process.exit(1);
}
const cible = path.join(__dirname, '../../../did-web/contexts/documents-gn-v3.jsonld');
fs.writeFileSync(cible, `${JSON.stringify(CONTEXTE_V3, null, 2)}\n`);
console.log(`${cible}\n→ à publier à ${CONTEXTE_V3_URL}`);
