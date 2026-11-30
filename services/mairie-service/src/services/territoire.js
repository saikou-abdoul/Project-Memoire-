// ══════════════════════════════════════════════════════════════
// LE RESSORT TERRITORIAL
//
// Une mairie ne délivre copie que des actes inscrits dans SES registres :
// ceux des communes de son ressort. La commune où l'acte a été dressé se
// déduit du lieu de naissance lu au registre ; elle est cherchée dans le
// référentiel (région → préfecture → commune), jamais devinée.
// ══════════════════════════════════════════════════════════════
const db = require('../config/database');

/** « Dixinn », « DIXINN », « dixinn » : la même commune. */
const normaliser = (v) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * La commune du référentiel où l'acte a été dressé, d'après l'identité lue
 * au registre, ou null si aucune ne correspond sans ambiguïté.
 *
 * Le registre range la commune dans la sous-préfecture de naissance (pour
 * Conakry : « Dixinn »), à défaut dans le lieu de naissance. Quand la
 * préfecture est connue, elle départage deux communes homonymes.
 */
async function communeDeNaissance(identite) {
  if (!identite) return null;
  const { rows } = await db.query(
    `SELECT c.id, c.nom, c.mairie_id, p.nom AS prefecture, r.nom AS region
       FROM commune c JOIN prefecture p ON p.id = c.prefecture_id JOIN region r ON r.id = p.region_id`);
  const prefecture = normaliser(identite.prefecture_naissance);
  for (const lieu of [identite.sous_prefecture_naissance, identite.lieu_naissance]) {
    const n = normaliser(lieu);
    if (!n) continue;
    let candidats = rows.filter((c) => normaliser(c.nom) === n);
    if (candidats.length > 1 && prefecture) candidats = candidats.filter((c) => normaliser(c.prefecture) === prefecture);
    if (candidats.length === 1) return candidats[0];
  }
  return null;
}

module.exports = { communeDeNaissance, normaliser };
