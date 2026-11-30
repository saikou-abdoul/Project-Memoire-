// L'étiquette d'une démarche confiée à une autorité partenaire. Le serveur
// dit QUI l'instruit (partenaire_code, partenaire_libelle, d'après le
// registre des partenaires) ; ceci ne décide que de l'apparence. La mairie
// et le transport gardent leurs couleurs ; un partenaire raccordé depuis
// l'administration prend l'étiquette commune.
const STYLES = {
  MAIRIE:    { libelle: 'Mairie',    icone: 'landmark', classe: 'tag-mairie' },
  TRANSPORT: { libelle: 'Transport', icone: 'car',      classe: 'tag-transport' },
};

/** L'étiquette à afficher, ou null si le guichet traite la démarche lui-même. */
export function etiquettePartenaire(code, libelle) {
  if (!code) return null;
  const style = STYLES[code] || {
    libelle: libelle && libelle.length > 22 ? `${libelle.slice(0, 21)}…` : (libelle || code),
    icone: 'link',
    classe: 'tag-partenaire',
  };
  return { ...style, titre: `Instruit et délivré par ${libelle || code}` };
}
