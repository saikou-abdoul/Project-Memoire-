// « 150 000 GNF » → 150000 ; « Gratuit » ou vide → null. Même règle que
// côté serveur (services/paiement.service.js) : un service est payant si
// son coût affiché contient un chiffre.
export function montantDepuisCout(cout) {
  const chiffres = String(cout || '').replace(/[^\d]/g, '');
  return chiffres ? parseInt(chiffres, 10) : null;
}

export const OPERATEURS = [
  { code: 'ORANGE_MONEY', libelle: 'Orange Money', couleur: '#FF6600' },
  { code: 'MTN_MONEY', libelle: 'MTN Money', couleur: '#FFCB05' },
];

export const formatMontant = (n) => `${n.toLocaleString('fr-FR')} GNF`;
