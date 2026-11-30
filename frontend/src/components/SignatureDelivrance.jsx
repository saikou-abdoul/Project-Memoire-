// ══════════════════════════════════════════════════════════════
// LA SIGNATURE ET LE SCEAU D'UN DOCUMENT DÉLIVRÉ
//
// Code civil guinéen, art. 191 : les copies d'actes font foi lorsqu'elles
// portent « en toutes lettres la date de délivrance » et sont « revêtues de
// la signature et du sceau de l'autorité qui les a délivrées ». Trois
// exigences, et le document n'en montrait aucune : il affichait un
// identifiant technique en guise de signataire.
//
// La signature affichée ici n'est pas une image : c'est la représentation
// lisible de la signature cryptographique que porte le code. Le nom de
// l'agent est DANS l'attestation signée ; l'empreinte imprimée est le
// condensé de cette signature ; le sceau est dessiné d'après l'autorité dont
// la clé a signé. Rien de ce qui s'affiche ne peut être modifié sur une copie
// sans contredire ce que le code, lui, contient.
// ══════════════════════════════════════════════════════════════

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet',
              'août', 'septembre', 'octobre', 'novembre', 'décembre'];

const UNITES = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept',
                'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze',
                'quinze', 'seize'];
const DIZAINES = { 2: 'vingt', 3: 'trente', 4: 'quarante', 5: 'cinquante', 6: 'soixante' };

function moinsDeCent(n) {
  if (n < 17) return UNITES[n];
  if (n < 20) return `dix-${UNITES[n - 10]}`;
  if (n < 70) {
    const d = Math.floor(n / 10), u = n % 10;
    if (u === 0) return DIZAINES[d];
    if (u === 1) return `${DIZAINES[d]} et un`;
    return `${DIZAINES[d]}-${UNITES[u]}`;
  }
  if (n < 80) return n === 71 ? 'soixante et onze' : `soixante-${moinsDeCent(n - 60)}`;
  return n === 80 ? 'quatre-vingts' : `quatre-vingt-${moinsDeCent(n - 80)}`;
}

function moinsDeMille(n) {
  const c = Math.floor(n / 100), r = n % 100;
  if (c === 0) return moinsDeCent(r);
  const cent = c === 1 ? 'cent' : `${UNITES[c]} cent${r ? '' : 's'}`;
  return r ? `${cent} ${moinsDeCent(r)}` : cent;
}

/** Un entier de 0 à 9 999, en toutes lettres. */
export function enLettres(n) {
  const m = Math.floor(n / 1000), r = n % 1000;
  if (m === 0) return moinsDeMille(r);
  const mille = m === 1 ? 'mille' : `${UNITES[m]} mille`;
  return r ? `${mille} ${moinsDeMille(r)}` : mille;
}

// Une date « AAAA-MM-JJ » se lit telle quelle, sans passer par un fuseau :
// convertie en Date, elle pourrait reculer d'un jour selon l'heure locale.
function composantes(d) {
  if (!d) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d));
  if (m) return { a: +m[1], mo: +m[2] - 1, j: +m[3], h: null, mi: null };
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return null;
  return { a: date.getFullYear(), mo: date.getMonth(), j: date.getDate(),
           h: date.getHours(), mi: date.getMinutes() };
}

/** « le vingt-sept septembre deux mille vingt-six » */
export function dateEnLettres(d) {
  const c = composantes(d);
  if (!c) return null;
  const jour = c.j === 1 ? 'premier' : enLettres(c.j);
  return `${jour} ${MOIS[c.mo]} ${enLettres(c.a)}`;
}

function dateCourte(d) {
  const c = composantes(d);
  if (!c) return null;
  return `${String(c.j).padStart(2, '0')}/${String(c.mo + 1).padStart(2, '0')}/${c.a}`;
}

// « Maire, officier de l'état civil » → « Le Maire » ;
// « Maire adjointe, officier de l'état civil » → « La Maire adjointe ».
function titreSignataire(qualite) {
  const fonction = String(qualite || '').split(',')[0].trim();
  if (!fonction) return 'Le Maire';
  if (/^maire$/i.test(fonction)) return 'Le Maire';
  if (/^maire adjointe$/i.test(fonction)) return 'La Maire adjointe';
  if (/^maire adjoint$/i.test(fonction)) return 'Le Maire adjoint';
  return fonction;
}

function pourAutorite(autorite) {
  if (!autorite) return "Pour l'autorité émettrice";
  if (/^(Mairie|République)/.test(autorite)) return `Pour la ${autorite}`;
  if (/^Ministère/.test(autorite)) return `Pour le ${autorite}`;
  return `Pour ${autorite}`;
}

/**
 * La colonne de signature : l'acte d'origine (pour un acte d'état civil),
 * la délivrance de la copie, puis le signataire.
 */
export function SignatureDelivrance({ doc, attributs = {}, acteEtatCivil = false }) {
  const sig = attributs.delivre_par;
  const nomSignataire = sig
    ? [sig.prenom, sig.nom && String(sig.nom).toUpperCase()].filter(Boolean).join(' ')
    : null;

  return (
    <div className="acte-signature">
      {/* L'acte a été DRESSÉ à la naissance, par l'officier de l'état civil ;
          ce qui date d'aujourd'hui, c'est la copie. Les deux dates ne se
          confondent pas. */}
      {acteEtatCivil && (attributs.acte_dresse_le || attributs.officier_etat_civil) && (
        <div className="acte-registre">
          Acte dressé
          {attributs.acte_dresse_le && <> le <strong>{dateCourte(attributs.acte_dresse_le)}</strong></>}
          {attributs.officier_etat_civil && <> par <strong>{attributs.officier_etat_civil}</strong>, officier de l'état civil</>}.
        </div>
      )}

      <div className="acte-delivrance">
        {acteEtatCivil ? 'Copie délivrée' : 'Délivré'} le <em>{dateEnLettres(doc.delivre_le)}</em>
        {acteEtatCivil ? ', conforme au registre de l\'état civil.' : '.'}
      </div>

      {/* Qui a instruit — distinct de qui signe (Code civil, art. 185 et
          191). La mention est dans l'attestation, couverte par sa signature :
          l'imprimer sans elle la rendrait modifiable sur une copie. */}
      {attributs.etabli_par?.nom && (
        <div className="acte-delivrance">
          Établi par <strong>{[attributs.etabli_par.prenom, String(attributs.etabli_par.nom).toUpperCase()].filter(Boolean).join(' ')}</strong>
          {attributs.etabli_par.qualite && <>, {attributs.etabli_par.qualite.charAt(0).toLowerCase() + attributs.etabli_par.qualite.slice(1)}</>}.
        </div>
      )}

      <div className={`acte-signataire${sig ? '' : ' absent'}`}>
        <span className="pour">{pourAutorite(doc.autorite)},</span>
        {sig ? (
          <>
            <strong>{nomSignataire}</strong>
            {sig.qualite && <span className="qualite">{sig.qualite}</span>}
            {/* Un agrément visuel, jamais une donnée de la preuve : l'absence
                d'image ne change rien à la validité de l'acte, elle n'est
                jamais entrée dans ce que la clé a signé. */}
            {doc.signature_image && (
              <img className="acte-signature-manuscrite" src={doc.signature_image}
                   alt={`Signature manuscrite de ${nomSignataire}`} />
            )}
          </>
        ) : (
          <span className="qualite">
            Signataire non consigné - document délivré avant que le nom de
            l'agent ne soit inscrit dans l'attestation.
          </span>
        )}
        {/* Signature soulignée, puis le titre du signataire, comme sur un
            acte papier. Date de signature électronique, empreinte et clé ne
            sont plus imprimées : le QR code les porte, le vérificateur les
            y contrôle. Même présentation que le PDF (acte.pdf.service.js). */}
        {sig && <span className="acte-signature-titre">{titreSignataire(sig.qualite)}</span>}
      </div>
    </div>
  );
}

/**
 * Le sceau de l'autorité dont la clé a signé. Dessiné d'après elle, et non
 * choisi : un acte signé par la mairie porte le sceau de la mairie.
 */
export function Sceau({ autorite }) {
  const libelle = autorite || 'Autorité émettrice';
  const mairie = /mairie de conakry/i.test(libelle);
  const couronne = mairie
    ? 'RÉPUBLIQUE DE GUINÉE • MAIRIE DE CONAKRY • '
    : `RÉPUBLIQUE DE GUINÉE • ${libelle.toUpperCase().slice(0, 26)} • `;
  const centre = /état civil/i.test(libelle) ? ['ÉTAT', 'CIVIL'] : ['SCEAU', 'OFFICIEL'];

  return (
    <svg className="acte-sceau" viewBox="0 0 120 120" role="img"
         aria-label={`Sceau : ${libelle}`}>
      <defs>
        <path id="acte-sceau-cercle" d="M60,60 m-45,0 a45,45 0 1,1 90,0 a45,45 0 1,1 -90,0" />
      </defs>
      <circle cx="60" cy="60" r="57" fill="none" stroke="#4a3270" strokeWidth="2.4" />
      <circle cx="60" cy="60" r="53.5" fill="none" stroke="#4a3270" strokeWidth="0.8" />
      <circle cx="60" cy="60" r="35" fill="none" stroke="#4a3270" strokeWidth="1" />
      <text fontSize="8.6" fontWeight="700" fill="#4a3270" letterSpacing="0.6">
        <textPath href="#acte-sceau-cercle" textLength="280" lengthAdjust="spacingAndGlyphs">
          {couronne}
        </textPath>
      </text>
      <text x="60" y="54" textAnchor="middle" fontSize="10" fontWeight="700" fill="#4a3270">{centre[0]}</text>
      <text x="60" y="66" textAnchor="middle" fontSize="10" fontWeight="700" fill="#4a3270">{centre[1]}</text>
      <text x="60" y="80" textAnchor="middle" fontSize="8" fill="#4a3270">★</text>
    </svg>
  );
}
