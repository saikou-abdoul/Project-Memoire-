// ══════════════════════════════════════════════════════════════
// L'ACTE DE NAISSANCE EN PDF
//
// Le citoyen reçoit un document qu'il peut imprimer, ranger et présenter à
// un guichet. Un fichier JSON ne se présente à personne : l'attestation
// signée est la preuve, elle n'est pas le document.
//
// Ce PDF porte les deux. Ce qu'un humain lit — les mentions d'état civil,
// mises en page comme sur l'acte guinéen. Et ce qu'une machine vérifie —
// l'attestation signée, présente deux fois :
//
//   dans le QR Code, compressé au format PixelPass, celui que lit Inji
//   Verify. C'est ce qui rend l'acte IMPRIMÉ vérifiable : on scanne le
//   papier, on contrôle la signature, sans rien demander à l'État.
//
//   en pièce jointe du PDF, sous sa forme exacte. Un vérificateur qui
//   reçoit le fichier n'a pas à scanner un écran : il ouvre la pièce
//   jointe. Le papier et le fichier portent ainsi la même preuve.
// ══════════════════════════════════════════════════════════════
const path         = require('path');
const PDFDocument = require('pdfkit');
const QRCode      = require('qrcode');

// A4 portrait, en points. C'est le format des registres d'état civil.
const L = 595.28;
const H = 841.89;

// L'emblème, en filigrane — jamais opaque : il signale le document sans
// jamais couvrir une mention qu'on doit pouvoir lire par-dessus.
const FILIGRANE = path.join(__dirname, '../assets/icon.png');

// Le violet de l'acte guinéen. Il n'a aucune fonction de sécurité — la
// sécurité est la signature — mais c'est à lui qu'on reconnaît le document.
const VIOLET      = '#6D4D9C';
const VIOLET_PALE = '#EFEAF6';
const TRAIT       = '#D8CEE9';
const ENCRE       = '#1A1A1A';
const GRIS        = '#555555';

/**
 * Compose l'acte et rend un Buffer PDF.
 *
 * `acte` porte les mentions déjà composées par l'émetteur ; ce module ne
 * décide de rien, il met en page. Séparer les deux évite qu'une règle
 * d'état civil se retrouve écrite dans un générateur de documents.
 */
async function genererActeNaissance(acte) {
  const a = acte.attributs || {};

  const { doc, termine } = nouveauDocument(
    `Acte de naissance - ${a.prenom || ''} ${a.nom || ''}`.trim(), acte.type);

  const x0 = 46;             // marge intérieure gauche
  const larg = L - 92;       // largeur utile
  let y = 52;

  // ── Références, en haut à droite ────────────────────────────
  doc.font('Helvetica').fontSize(7.5).fillColor(VIOLET)
     .text("Numéro de l'acte", x0, y, { width: larg, align: 'right' });
  doc.font('Helvetica-Bold').fontSize(8).fillColor(ENCRE)
     .text(a.numero_acte || acte.numero_suivi || '-', x0, y + 9, { width: larg, align: 'right' });
  doc.font('Helvetica').fontSize(7.5).fillColor(VIOLET)
     .text("Numéro d'identification national", x0, y + 22, { width: larg, align: 'right' });
  doc.font('Helvetica-Bold').fontSize(8).fillColor(ENCRE)
     .text(a.uin || '-', x0, y + 31, { width: larg, align: 'right' });

  // ── Drapeau ─────────────────────────────────────────────────
  y = 92;
  const dl = 30, dh = 21, dx = (L - dl) / 2;
  doc.rect(dx,            y, dl / 3, dh).fill('#CE1126');
  doc.rect(dx + dl / 3,   y, dl / 3, dh).fill('#FCD116');
  doc.rect(dx + 2*dl / 3, y, dl / 3, dh).fill('#009460');

  // ── Titre ───────────────────────────────────────────────────
  y += dh + 12;
  doc.font('Times-Bold').fontSize(24).fillColor(ENCRE)
     .text('Acte de Naissance', x0, y, { width: larg, align: 'center' });
  y += 28;
  doc.font('Helvetica-Bold').fontSize(8.5).fillColor(VIOLET)
     .text('R É P U B L I Q U E   D E   G U I N É E', x0, y, { width: larg, align: 'center' });

  // ── Bandeau du lieu ─────────────────────────────────────────
  y += 22;
  doc.lineWidth(0.8).strokeColor(VIOLET).rect(x0, y, larg, 30).stroke();
  colonne(doc, x0 + 8,          y + 6, larg / 2 - 16, 'Région / Préfecture',
          `${a.region_naissance || '-'} / ${a.prefecture_naissance || '-'}`);
  colonne(doc, x0 + larg / 2,   y + 6, larg / 2 - 8,  'Sous-préfecture',
          a.sous_prefecture_naissance || '-');
  y += 40;

  // ── Sections ────────────────────────────────────────────────
  y = section(doc, x0, y, larg, 'ENFANT', [
    ['Prénoms', a.prenom],                       ['Nom', a.nom],
    ['Date et heure de naissance',
       [formatDate(a.date_naissance), a.heure_naissance].filter(Boolean).join(' à ')],
    ['Lieu de naissance', a.lieu_naissance],
    ['Sexe', a.sexe === 'M' ? 'Masculin' : a.sexe === 'F' ? 'Féminin' : null],
    ['Nationalité', a.nationalite],
  ]);

  y = section(doc, x0, y, larg, 'PÈRE', mentionsParent(a.pere));
  y = section(doc, x0, y, larg, 'MÈRE', mentionsParent(a.mere));
  y = section(doc, x0, y, larg, 'DÉCLARANT', [
    ['Nom', [a.declarant?.prenom, a.declarant?.nom].filter(Boolean).join(' ')],
    ['Lien de parenté', a.declarant?.lien_parente],
  ]);

  await dessinerPied(doc, acte, a, x0, "l'acte signé");

  doc.end();
  return termine;
}

/**
 * L'acte de décès, à la même forme en formulaire que l'acte de mariage :
 * un libellé, une valeur, une ligne — ni tableau ni fond coloré. Seule
 * l'acte de naissance garde la mise en page encadrée, plus ancienne.
 */
async function genererActeDeces(acte) {
  const a = acte.attributs || {};

  const { doc, termine } = nouveauDocument(
    `Acte de décès - ${a.prenom || ''} ${a.nom || ''}`.trim(), acte.type);

  const x0 = 46;
  const larg = L - 92;
  let y = 48;

  // ── Références, en haut à droite ────────────────────────────
  doc.font('Helvetica').fontSize(7).fillColor(VIOLET)
     .text("Numéro de l'acte", x0, y, { width: larg, align: 'right' });
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor(ENCRE)
     .text(a.numero_acte || acte.numero_suivi || '-', x0, y + 8, { width: larg, align: 'right' });
  doc.font('Helvetica-Oblique').fontSize(6.3).fillColor(GRIS)
     .text('Volet n° 1 — à remettre au déclarant', x0, y + 18, { width: larg, align: 'right' });

  // ── Drapeau ─────────────────────────────────────────────────
  y = 80;
  const dl = 26, dh = 18, dx = (L - dl) / 2;
  doc.rect(dx,            y, dl / 3, dh).fill('#CE1126');
  doc.rect(dx + dl / 3,   y, dl / 3, dh).fill('#FCD116');
  doc.rect(dx + 2*dl / 3, y, dl / 3, dh).fill('#009460');

  // ── Titre ───────────────────────────────────────────────────
  y += dh + 10;
  doc.font('Times-Bold').fontSize(19).fillColor(ENCRE)
     .text('Acte de Décès', x0, y, { width: larg, align: 'center' });
  y += 22;
  doc.font('Helvetica-Bold').fontSize(8).fillColor(VIOLET)
     .text('R É P U B L I Q U E   D E   G U I N É E', x0, y, { width: larg, align: 'center' });
  y += 20;

  // ── Formule d'ouverture ──────────────────────────────────────
  const nomOfficier = [a.delivre_par?.prenom, a.delivre_par?.nom].filter(Boolean).join(' ');
  doc.font('Helvetica').fontSize(7.6).fillColor(ENCRE)
     .text(`Le ${dateEnLettres(a.date_deces) || '-'}${a.heure_deces ? ` à ${a.heure_deces}` : ''}, est `
         + `décédé(e) à ${a.lieu_deces || '-'}, ${[a.prenom, a.nom].filter(Boolean).join(' ') || '-'}, ainsi `
         + `qu'il résulte de la déclaration qui a été faite devant Nous, ${nomOfficier || "l'officier de l'état civil"}, `
         + 'Officier de l\'État Civil.', x0, y, { width: larg, align: 'justify' });
  y += 34;

  // ── Sections, en formulaire : un libellé, une valeur, une ligne ──
  y = sectionFormulaire(doc, x0, y, larg, 'Défunt(e)', [
    ['Prénoms', a.prenom], ['Nom', a.nom],
    ['Sexe', a.sexe === 'M' ? 'Masculin' : a.sexe === 'F' ? 'Féminin' : null],
    ['Né(e) le / à', [formatDate(a.date_naissance), a.lieu_naissance].filter(Boolean).join(' à ')],
    ['UIN', a.uin],
  ]);
  y = sectionFormulaire(doc, x0, y, larg, 'Décès', [
    ['Date et heure', [formatDate(a.date_deces), a.heure_deces].filter(Boolean).join(' à ')],
    ['Lieu du décès', a.lieu_deces],
  ]);
  if (a.declarant?.nom) {
    y = sectionFormulaire(doc, x0, y, larg, 'Déclarant', [
      ['Nom et prénoms', [a.declarant?.prenom, a.declarant?.nom].filter(Boolean).join(' ')],
    ]);
  }

  doc.font('Times-Italic').fontSize(7.2).fillColor(GRIS)
     .text('Dressé sur la déclaration qui précède, qui, après lecture, a signé avec nous.',
           x0, y, { width: larg, align: 'center' });
  y += 20;
  if (a.acte_dresse_le) {
    doc.font('Helvetica').fontSize(7.2).fillColor(ENCRE)
       .text(`Fait le ${formatDate(a.acte_dresse_le)}.`, x0, y, { width: larg, align: 'center' });
    y += 16;
  }

  if (a.declarant?.nom) {
    const largSig = larg * 0.42;
    doc.lineWidth(0.6).strokeColor(ENCRE).moveTo(x0, y + 14).lineTo(x0 + largSig, y + 14).stroke();
    doc.font('Helvetica').fontSize(6.8).fillColor(GRIS)
       .text('Signature du déclarant', x0, y + 17, { width: largSig, align: 'center' });
  }

  await dessinerPied(doc, acte, a, x0, "l'acte signé");

  doc.end();
  return termine;
}

/**
 * L'acte de mariage, à la forme de l'extrait ONECI : région / préfecture /
 * centre d'état civil, puis chaque époux avec ce que le registre sait de
 * lui (identité, filiation — « Fils de… / Et de… ») et ce qui reste
 * déclaratif (profession, nationalité, domicile), puis les stipulations
 * particulières (régime, dot, contrat) et les témoins.
 *
 * Volontairement compact : avec dix mentions par époux plus les
 * stipulations et les témoins, le contenu est déjà proche de la limite
 * d'une page — pas de place pour l'ornement que porte l'acte de naissance.
 */
async function genererActeMariage(acte) {
  const a = acte.attributs || {};

  const { doc, termine } = nouveauDocument(
    `Acte de mariage - ${a.epoux?.prenom || ''} ${a.epoux?.nom || ''} & `
    + `${a.epouse?.prenom || ''} ${a.epouse?.nom || ''}`.trim(), acte.type);

  const x0 = 46;
  const larg = L - 92;
  let y = 48;

  // ── Références, en haut à droite ────────────────────────────
  doc.font('Helvetica').fontSize(7).fillColor(VIOLET)
     .text("Numéro de l'acte", x0, y, { width: larg, align: 'right' });
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor(ENCRE)
     .text(a.numero_acte || acte.numero_suivi || '-', x0, y + 8, { width: larg, align: 'right' });
  doc.font('Helvetica-Oblique').fontSize(6.3).fillColor(GRIS)
     .text('Volet n° 1 — à remettre aux conjoints', x0, y + 18, { width: larg, align: 'right' });

  // ── Drapeau ─────────────────────────────────────────────────
  y = 76;
  const dl = 24, dh = 17, dx = (L - dl) / 2;
  doc.rect(dx,            y, dl / 3, dh).fill('#CE1126');
  doc.rect(dx + dl / 3,   y, dl / 3, dh).fill('#FCD116');
  doc.rect(dx + 2*dl / 3, y, dl / 3, dh).fill('#009460');

  // ── Titre ───────────────────────────────────────────────────
  y += dh + 9;
  doc.font('Times-Bold').fontSize(18).fillColor(ENCRE)
     .text('Acte de Mariage', x0, y, { width: larg, align: 'center' });
  y += 20;
  doc.font('Helvetica-Bold').fontSize(7.8).fillColor(VIOLET)
     .text('R É P U B L I Q U E   D E   G U I N É E', x0, y, { width: larg, align: 'center' });
  y += 10;
  doc.font('Helvetica').fontSize(6.1).fillColor(GRIS)
     .text("Ministère de l'Administration du Territoire et de la Décentralisation — ONECI",
           x0, y, { width: larg, align: 'center' });
  y += 13;

  // ── Bandeau du ressort ───────────────────────────────────────
  doc.lineWidth(0.8).strokeColor(VIOLET).rect(x0, y, larg, 25).stroke();
  colonne(doc, x0 + 8,            y + 4, larg / 3 - 12, 'Région', a.region_mariage || '-');
  colonne(doc, x0 + larg / 3,     y + 4, larg / 3 - 8,  'Préfecture / commune', a.prefecture_mariage || '-');
  colonne(doc, x0 + 2 * larg / 3, y + 4, larg / 3 - 8,  "Centre d'état civil", a.sous_prefecture_mariage || a.lieu_mariage || '-');
  y += 32;

  // ── Formule d'ouverture ──────────────────────────────────────
  // Code civil, art. 191 : la date se porte en toutes lettres. L'officier
  // et l'agent sont déjà DANS l'attestation (etabli_par / delivre_par) —
  // cette phrase ne fait que les nommer dans l'ordre où on les lit sur
  // l'acte papier, avant les mentions des conjoints.
  const nomOfficier = [a.delivre_par?.prenom, a.delivre_par?.nom].filter(Boolean).join(' ');
  const nomAgent = [a.etabli_par?.prenom, a.etabli_par?.nom].filter(Boolean).join(' ');
  const dateLettres = dateEnLettres(a.date_mariage);
  doc.font('Helvetica').fontSize(7.6).fillColor(ENCRE)
     .text(`Le ${dateLettres || '-'}, devant Nous, ${nomOfficier || "l'officier de l'état civil"}, `
         + `Officier de l'État Civil${nomAgent ? `, assisté de ${nomAgent}` : ''}, ont comparu publiquement `
         + 'et volontairement pour contracter mariage :', x0, y, { width: larg, align: 'justify' });
  y += 28;

  // ── Sections, en formulaire : un libellé, une valeur, une ligne ──
  // Pas de tableau ni de fond coloré ici — la mairie reconnaît l'acte de
  // mariage à cette forme-là (extrait manuscrit), pas à celle, encadrée,
  // de l'acte de naissance.
  y = sectionFormulaire(doc, x0, y, larg, 'Époux', mentionsConjointDetail(a.epoux));
  y = sectionFormulaire(doc, x0, y, larg, 'Épouse', mentionsConjointDetail(a.epouse));

  const stipulations = [
    ['Régime matrimonial', `${LIBELLE_REGIME[a.regime_matrimonial] || a.regime_matrimonial}`
      + (a.regime_matrimonial === 'POLYGAME' ? ' (limitation légale : 4 épouses)' : '')],
  ];
  if (a.regime_matrimonial === 'POLYGAME') {
    stipulations.push(["Option acceptée par l'épouse", a.consentement_polygame ? 'Oui' : 'Non']);
  }
  if (a.dot_especes || a.dot_nature) {
    stipulations.push(['Dot - espèces', a.dot_especes || '-']);
    stipulations.push(['Dot - nature', a.dot_nature || '-']);
  }
  stipulations.push(['Contrat de mariage',
    a.contrat_mariage === 'AVEC_CONTRAT' ? `Avec contrat${a.notaire ? ` (reçu par ${a.notaire})` : ''}` : 'Sans contrat']);
  y = sectionFormulaire(doc, x0, y, larg, 'Stipulations particulières', stipulations);

  if (a.temoin_epoux?.nom || a.temoin_epouse?.nom) {
    y = sectionFormulaire(doc, x0, y, larg, 'Témoins', [
      ["Témoin de l'époux", mentionTemoin(a.temoin_epoux)],
      ["Témoin de l'épouse", mentionTemoin(a.temoin_epouse)],
    ]);
  }

  doc.font('Times-Italic').fontSize(7.2).fillColor(GRIS)
     .text("Les futurs époux ont déclaré l'un après l'autre vouloir se prendre pour mari et femme. Nous "
         + 'avons prononcé, au nom de la Loi, qu\'ils sont unis par le mariage.',
           x0, y, { width: larg, align: 'center' });
  y += 20;
  if (a.lieu_mariage || a.acte_dresse_le) {
    doc.font('Helvetica').fontSize(7.2).fillColor(ENCRE)
       .text(`Fait à ${a.lieu_mariage || '-'}, le ${formatDate(a.acte_dresse_le) || '-'}.`,
             x0, y, { width: larg, align: 'center' });
    y += 16;
  }

  // ── Les deux conjoints n'ont pas de clé qui signe : le système ne
  // capture pas leur signature manuscrite, mais l'acte papier en réserve
  // la place, et un acte sans elle surprendrait qui le reçoit.
  const largSig = (larg - 16) / 2;
  doc.lineWidth(0.6).strokeColor(ENCRE).moveTo(x0, y + 14).lineTo(x0 + largSig, y + 14).stroke();
  doc.moveTo(x0 + larg - largSig, y + 14).lineTo(x0 + larg, y + 14).stroke();
  doc.font('Helvetica').fontSize(6.8).fillColor(GRIS)
     .text("Signature de l'époux", x0, y + 17, { width: largSig, align: 'center' });
  doc.text("Signature de l'épouse", x0 + larg - largSig, y + 17, { width: largSig, align: 'center' });

  await dessinerPied(doc, acte, a, x0, "l'acte signé");

  doc.end();
  return termine;
}

/**
 * L'attestation de résidence, à la forme du certificat administratif
 * guinéen : en-tête à deux blocs (autorité à gauche, République à droite),
 * titre, puis un paragraphe continu — jamais un tableau — qui dit
 * l'identité, la filiation (lues au registre) et la résidence déclarée
 * (secteur, concession, motif), comme sur le certificat papier.
 */
async function genererAttestationResidence(acte) {
  const a = acte.attributs || {};

  const { doc, termine } = nouveauDocument(
    `Attestation de résidence - ${a.prenom || ''} ${a.nom || ''}`.trim(), acte.type);

  const x0 = 46;
  const larg = L - 92;
  const largBloc = larg * 0.42;
  let y = 48;

  // ── En-tête à deux blocs : l'autorité à gauche, la République à droite ──
  doc.font('Helvetica-Bold').fontSize(9.5).fillColor(ENCRE)
     .text('Mairie de Conakry', x0, y, { width: largBloc });
  doc.font('Helvetica').fontSize(8.5).fillColor(GRIS)
     .text("Service de l'état civil", x0, y + 13, { width: largBloc });

  const xDroite = x0 + larg - largBloc;
  doc.font('Times-Bold').fontSize(11).fillColor(ENCRE)
     .text('RÉPUBLIQUE DE GUINÉE', xDroite, y, { width: largBloc, align: 'right' });
  // La devise, dans les couleurs du drapeau — un mot, une couleur.
  const devise = [['Travail', '#CE1126'], ['-', ENCRE], ['Justice', '#FCD116'], ['-', ENCRE], ['Solidarité', '#009460']];
  const largeursDevise = devise.map(([mot]) => doc.font('Times-Bold').fontSize(9.5).widthOfString(mot));
  let xMot = xDroite + largBloc - largeursDevise.reduce((s, w) => s + w, 0);
  doc.font('Times-Bold').fontSize(9.5);
  devise.forEach(([mot, couleur], i) => {
    doc.fillColor(couleur).text(mot, xMot, y + 15, { lineBreak: false });
    xMot += largeursDevise[i];
  });

  // ── Armoiries, au centre ──────────────────────────────────────
  y += 36;
  const dl = 26, dh = 18, dx = (L - dl) / 2;
  doc.rect(dx,            y, dl / 3, dh).fill('#CE1126');
  doc.rect(dx + dl / 3,   y, dl / 3, dh).fill('#FCD116');
  doc.rect(dx + 2*dl / 3, y, dl / 3, dh).fill('#009460');

  // ── Titre ───────────────────────────────────────────────────
  y += dh + 14;
  doc.font('Times-Bold').fontSize(20).fillColor(ENCRE)
     .text('Certificat de Résidence', x0, y, { width: larg, align: 'center' });
  y += 34;

  // ── Référence, discrète, sous le titre ─────────────────────
  doc.font('Helvetica').fontSize(6.8).fillColor(GRIS)
     .text(`Référence ${a.numero_document || acte.numero_suivi || '-'}`, x0, y, { width: larg, align: 'center' });
  y += 20;

  // ── Le corps : un seul paragraphe, comme sur le certificat papier ──
  const nomOfficier = [a.delivre_par?.prenom, a.delivre_par?.nom].filter(Boolean).join(' ');
  const qualiteOfficier = a.delivre_par?.qualite || "l'officier de l'état civil";
  const nomDemandeur = [a.prenom, a.nom].filter(Boolean).join(' ');
  const pere = a.pere?.nom ? [a.pere.prenom, a.pere.nom].filter(Boolean).join(' ') : null;
  const mere = a.mere?.nom ? [a.mere.prenom, a.mere.nom].filter(Boolean).join(' ') : null;

  const phrases = [
    `Je soussigné(e) ${nomOfficier || qualiteOfficier}, ${qualiteOfficier}, certifie que :`,
    '',
    `M./Mme ${nomDemandeur || '-'}, profession : ${a.profession || '-'},`
      + `${a.date_naissance ? ` né(e) le ${formatDate(a.date_naissance)}` : ''}`
      + `${a.lieu_naissance ? ` à ${a.lieu_naissance}` : ''},`
      + `${a.uin ? ` UIN ${a.uin},` : ''}`
      + `${pere || mere ? ` fils (fille) de ${pere || '-'} et de ${mere || '-'},` : ''}`,
    '',
    `Est résident(e) de la commune de Conakry où il (elle) réside au secteur de : ${a.secteur || '-'}, `
      + `dans la concession de : ${a.concession || '-'}.`,
    '',
    `Motif : ${a.motif || '-'}.`,
  ];
  doc.font('Helvetica').fontSize(9).fillColor(ENCRE);
  phrases.forEach((p) => {
    if (p === '') { y += 8; return; }
    doc.text(p, x0, y, { width: larg, align: 'justify' });
    y = doc.y + 4;
  });

  y += 14;
  doc.font('Helvetica').fontSize(9).fillColor(ENCRE)
     .text("En foi de quoi, je lui délivre le présent certificat pour lui servir et valoir ce que de droit.",
           x0, y, { width: larg });
  y = doc.y + 16;
  if (a.acte_dresse_le) {
    doc.font('Helvetica').fontSize(9).fillColor(ENCRE)
       .text(`Conakry, le ${formatDate(a.acte_dresse_le)}.`, x0, y, { width: larg, align: 'right' });
  }

  await dessinerPied(doc, acte, a, x0, "l'acte signé");

  doc.end();
  return termine;
}

// ── Une section en formulaire : un libellé, une valeur, une ligne ─────
// Partagée par le mariage, le décès et la résidence — la forme de
// l'extrait manuscrit, jamais celle, encadrée et à fond coloré, de l'acte
// de naissance (seul à l'avoir gardée). Les mentions vides sont omises
// plutôt qu'affichées en « - » : un formulaire déclaratif n'a pas à
// montrer qu'une question est restée sans réponse.
function sectionFormulaire(doc, x, y, larg, titre, mentions) {
  doc.font('Helvetica-Bold').fontSize(7.8).fillColor(VIOLET)
     .text(espace(titre), x, y, { width: larg });
  y += 10;
  doc.moveTo(x, y).lineTo(x + larg, y).lineWidth(0.6).strokeColor(TRAIT).stroke();
  y += 4;

  const largLabel = 128;
  mentions.filter(([, v]) => v != null && v !== '').forEach(([label, valeur]) => {
    doc.font('Helvetica-Bold').fontSize(7.4).fillColor('#5B4A75')
       .text(label, x, y, { width: largLabel });
    doc.font('Helvetica').fontSize(8).fillColor(ENCRE)
       .text(String(valeur), x + largLabel, y, { width: larg - largLabel });
    y += 11.5;
  });
  return y + 5;
}

// ── Un document vierge : cadre à double filet et filigrane ────────
function nouveauDocument(titre, sujet) {
  const doc = new PDFDocument({ size: 'A4', margin: 0, bufferPages: true,
                                info: { Title: titre, Author: 'République de Guinée', Subject: sujet } });

  const morceaux = [];
  doc.on('data', (c) => morceaux.push(c));
  const termine = new Promise((resolve) => doc.on('end', () => resolve(Buffer.concat(morceaux))));

  doc.lineWidth(1.6).strokeColor(VIOLET)
     .rect(24, 24, L - 48, H - 48).stroke()
     .lineWidth(0.6)
     .rect(29, 29, L - 58, H - 58).stroke();

  // L'emblème en transparence, dessiné en premier pour que chaque section,
  // écrite ensuite, se pose par-dessus lui plutôt que l'inverse.
  try {
    const largeurFiligrane = 300;
    const hauteurFiligrane = largeurFiligrane * (473 / 422);
    doc.opacity(0.07).image(FILIGRANE,
      (L - largeurFiligrane) / 2, (H - hauteurFiligrane) / 2, { width: largeurFiligrane });
    doc.opacity(1);
  } catch (err) {
    console.error('[document] filigrane indisponible :', err.message);
  }

  return { doc, termine };
}

// ══════════════════════════════════════════════════════════════
// LES AUTRES DOCUMENTS — déclaration de naissance, carte d'identité,
// passeport, attestation de résidence, permis.
//
// Même composition que la page web (DocumentPage.jsx) : le titre du
// service, une section « Titulaire » faite des mentions présentes dans
// l'attestation, les dates, puis le même pied que l'acte.
// ══════════════════════════════════════════════════════════════
const LIBELLES = {
  nom: 'Nom', prenom: 'Prénom', date_naissance: 'Date de naissance',
  lieu_naissance: 'Lieu de naissance', nationalite: 'Nationalité',
  adresse: 'Adresse déclarée', categories: 'Catégories',
  numero_document: 'Numéro du document', uin: "Numéro d'identité (UIN)", sexe: 'Sexe',
  categorie_permis: 'Catégorie', date_examen: "Date de l'examen",
};
const ORDRE = ['nom', 'prenom', 'sexe', 'date_naissance', 'lieu_naissance',
               'nationalite', 'adresse', 'categories', 'categorie_permis',
               'numero_document', 'uin', 'date_examen'];
// Des faits de contrôle interne (l'agent a vérifié le certificat médical et
// l'examen), pas des mentions à imprimer : ils restent dans le VC signé —
// donc vérifiables — sans s'afficher sur le document délivré au citoyen.
const HORS_LISTE = new Set(['face', 'delivre_par', 'etabli_par', 'examen_medical_valide', 'examen_reussi']);

function libelleMention(cle) {
  return LIBELLES[cle] || cle.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

function valeurMention(v, cle) {
  if (Array.isArray(v)) return v.join(', ');
  if (cle.startsWith('date_') || cle.endsWith('_le')) return formatDate(v);
  return String(v);
}

async function genererDocument(acte) {
  const a = acte.attributs || {};
  const { doc, termine } = nouveauDocument(
    `${acte.service || 'Document'} - ${a.prenom || ''} ${a.nom || ''}`.trim(), acte.type);

  const x0 = 46;
  const larg = L - 92;
  let y = 52;

  // ── Références, en haut à droite ────────────────────────────
  doc.font('Helvetica').fontSize(7.5).fillColor(VIOLET)
     .text('Référence', x0, y, { width: larg, align: 'right' });
  doc.font('Helvetica-Bold').fontSize(8).fillColor(ENCRE)
     .text(a.numero_document || acte.numero_suivi || '-', x0, y + 9, { width: larg, align: 'right' });
  doc.font('Helvetica').fontSize(7.5).fillColor(VIOLET)
     .text("Numéro d'identification national", x0, y + 22, { width: larg, align: 'right' });
  doc.font('Helvetica-Bold').fontSize(8).fillColor(ENCRE)
     .text(a.uin || '-', x0, y + 31, { width: larg, align: 'right' });

  // ── Drapeau, titre, autorité ────────────────────────────────
  y = 92;
  const dl = 30, dh = 21, dx = (L - dl) / 2;
  doc.rect(dx,            y, dl / 3, dh).fill('#CE1126');
  doc.rect(dx + dl / 3,   y, dl / 3, dh).fill('#FCD116');
  doc.rect(dx + 2*dl / 3, y, dl / 3, dh).fill('#009460');

  y += dh + 12;
  doc.font('Times-Bold').fontSize(24).fillColor(ENCRE)
     .text(acte.service || 'Document officiel', x0, y, { width: larg, align: 'center' });
  y += 28;
  doc.font('Helvetica-Bold').fontSize(8.5).fillColor(VIOLET)
     .text('R É P U B L I Q U E   D E   G U I N É E', x0, y, { width: larg, align: 'center' });
  if (acte.ministere) {
    y += 13;
    doc.font('Times-Italic').fontSize(10).fillColor(GRIS)
       .text(acte.ministere, x0, y, { width: larg, align: 'center' });
  }

  // ── Titulaire : les mentions présentes, dans un ordre stable ──
  const present = (c) => a[c] != null && a[c] !== '' && typeof a[c] !== 'object' || Array.isArray(a[c]);
  const connues = ORDRE.filter((c) => a[c] != null && a[c] !== '');
  const inconnues = Object.keys(a).filter((c) => !ORDRE.includes(c) && !HORS_LISTE.has(c) && present(c));
  const mentions = [...connues, ...inconnues].map((c) => [libelleMention(c), valeurMention(a[c], c)]);

  y += 24;
  y = section(doc, x0, y, larg, 'TITULAIRE', mentions);

  // ── Dates de délivrance et de validité ──────────────────────
  doc.lineWidth(0.8).strokeColor(VIOLET).rect(x0, y, larg, 30).stroke();
  colonne(doc, x0 + 8,        y + 6, larg / 2 - 16, 'Délivré le', formatDate(acte.delivre_le) || '-');
  colonne(doc, x0 + larg / 2, y + 6, larg / 2 - 8,  "Valable jusqu'au",
          acte.expire_le ? formatDate(acte.expire_le) : 'sans expiration');

  await dessinerPied(doc, acte, a, x0, 'le document signé');

  doc.end();
  return termine;
}

// ── Le pied, commun à tous les documents ───────────────────────
// Signature à gauche, sceau au centre, preuve à droite, et l'attestation
// jointe au fichier. Partagé par l'acte et les autres documents : les deux
// se signent, se scellent et se vérifient de la même façon.
async function dessinerPied(doc, acte, a, x0, quoi) {
  // ── Pied : signature à gauche, sceau au centre, preuve à droite ──
  // Le QR est ancré au bas de la page et non à la suite des sections : sur
  // un acte, la preuve se cherche toujours au même endroit.
  //
  // Deux dates, deux personnes, et il ne faut pas les mélanger — c'est
  // exactement la confusion que montrait l'ancienne version : elle écrivait
  // « Dressé le [date de LA COPIE] » juste au-dessus du nom de l'officier
  // qui avait dressé l'ACTE D'ORIGINE, des années plus tôt. Qui a dressé
  // l'acte et qui délivre cette copie peuvent être deux personnes
  // différentes, à des dates différentes ; la page web (SignatureDelivrance)
  // les distingue déjà, ce PDF doit faire pareil.
  const yPied = H - 225;
  const LARG_SIG = 250;
  let yT = yPied;

  const petit  = (taille = 7.3) => doc.font('Helvetica').fontSize(taille).fillColor(GRIS);
  const valeur = (taille = 9)   => doc.font('Helvetica-Bold').fontSize(taille).fillColor(ENCRE);
/*
  if (a.acte_dresse_le || a.officier_etat_civil) {
    petit().text('Acte dressé le', x0, yT, { width: LARG_SIG }); yT += 9;
    valeur().text(
      [a.acte_dresse_le ? formatDate(a.acte_dresse_le) : null,
       a.officier_etat_civil ? `par ${a.officier_etat_civil}` : null].filter(Boolean).join(' '),
      x0, yT, { width: LARG_SIG }); yT += 11;
    if (a.officier_etat_civil) {
      petit().text("officier de l'état civil, à cette date", x0, yT, { width: LARG_SIG }); yT += 13;
    } else { yT += 3; }
  }

  petit().text('Copie délivrée le', x0, yT, { width: LARG_SIG }); yT += 9;
  valeur().text(formatDate(acte.delivre_le) || '—', x0, yT, { width: LARG_SIG }); yT += 11;
  petit().text("conforme au registre de l'état civil", x0, yT, { width: LARG_SIG }); yT += 15;
*/
  if (a.etabli_par?.nom) {
    petit().text('Établi par', x0, yT, { width: LARG_SIG }); yT += 9;
    valeur(9).text(
      `${[a.etabli_par.prenom, a.etabli_par.nom].filter(Boolean).join(' ')}`
      + `${a.etabli_par.qualite ? `, ${a.etabli_par.qualite}` : ''}`,
      x0, yT, { width: LARG_SIG }); yT += 15;
  }

  const sig = a.delivre_par;
  petit().text(`Pour ${acte.autorite || "l'autorité émettrice"}`, x0, yT, { width: LARG_SIG }); yT += 10;
  if (sig?.nom) {
    valeur(10).text([sig.prenom, sig.nom].filter(Boolean).join(' '), x0, yT, { width: LARG_SIG }); yT += 12;
    if (sig.qualite) { petit(7.8).text(sig.qualite, x0, yT, { width: LARG_SIG }); yT += 11; }
  } else {
    petit(7.8).text('Signataire non consigné', x0, yT, { width: LARG_SIG }); yT += 11;
  }

  // La signature manuscrite de l'officier, si lui-même en a déposé une
  // (page « Ma signature », mairie-service) — un agrément visuel qui vient
  // à côté de l'attestation, jamais à l'intérieur (voir migration
  // 016_signature_officier.sql) : l'absence d'image ne change rien à la
  // validité de l'acte, elle n'a jamais fait partie de ce que signe la clé.
  if (acte.signatureImage) {
    try {
      const m = /^data:image\/png;base64,(.+)$/.exec(acte.signatureImage);
      if (m) {
        doc.image(Buffer.from(m[1], 'base64'), x0, yT, { fit: [100, 40] });
        yT += 44;
      }
    } catch (err) {
      console.error('[document] signature manuscrite illisible :', err.message);
    }
  }

  // La signature est soulignée et suivie du titre du signataire, comme
  // sur un acte papier. Les mentions techniques (date de signature
  // électronique, empreinte, identifiant de la clé) ne sont plus imprimées :
  // elles restent dans le QR code, où le vérificateur les contrôle.
  doc.moveTo(x0, yT).lineTo(x0 + 140, yT).lineWidth(0.8).strokeColor(ENCRE).stroke();
  yT += 5;
  valeur(9).text(titreSignataire(sig?.qualite), x0, yT, { width: LARG_SIG });

  // Le sceau, entre la signature et le code : Code civil, art. 191, la
  // copie doit être « revêtue de la signature ET DU SCEAU de l'autorité qui
  // l'a délivrée ». La page web (ActePage.jsx / <Sceau>) le dessine déjà en
  // SVG ; ce PDF le dessinait sans lui, ce qui rendait le document
  // téléchargé incomplet au regard du même article que la signature.
  dessinerSceau(doc, acte.autorite, 352, yPied + 56, 44);

  // 120 points ≈ 42 mm : en deçà, un téléphone ne décode plus un code de
  // cette densité, et sur une photocopie moins encore.
  if (acte.qrData) {
    const png = await QRCode.toBuffer(acte.qrData,
      { errorCorrectionLevel: 'M', margin: 1, width: 900 });
    const qx = L - 46 - 120;
    doc.image(png, qx, yPied - 4, { width: 120, height: 120 });
    doc.font('Helvetica').fontSize(6.5).fillColor(GRIS)
       .text(`Scannez pour vérifier. Ce code contient ${quoi} -\n`
           + 'sa vérification ne nécessite aucun accès à l\'administration.',
             qx - 20, yPied + 122, { width: 160, align: 'center' });
  }

  // ── Le credential, attaché au fichier ───────────────────────
  // Le QR sert au papier ; la pièce jointe sert au fichier. Un vérificateur
  // qui reçoit le PDF par courriel n'a pas à scanner son propre écran.
  if (acte.credential) {
    doc.file(Buffer.from(acte.credential, 'utf8'), {
      name: 'attestation.jwt',
      type: 'application/jwt',
      description: "Attestation signée par l'État vérifiable hors ligne",
    });
  }
}

// ── Le sceau de l'autorité, dessiné d'après elle ───────────────
// Même contenu que le <Sceau> SVG de la page web (composants/
// SignatureDelivrance.jsx) : un acte signé par la mairie porte le sceau de
// la mairie, jamais un sceau générique choisi au hasard.
function dessinerSceau(doc, autorite, cx, cy, rayon) {
  const libelle = autorite || 'Autorité émettrice';
  const mairie = /mairie de conakry/i.test(libelle);
  const couronne = mairie
    ? 'RÉPUBLIQUE DE GUINÉE • MAIRIE DE CONAKRY • '
    : `RÉPUBLIQUE DE GUINÉE • ${libelle.toUpperCase().slice(0, 26)} • `;
  const centre = /état civil/i.test(libelle) ? ['ÉTAT', 'CIVIL'] : ['SCEAU', 'OFFICIEL'];
  const violet = '#4A3270';

  doc.lineWidth(1.6).strokeColor(violet).circle(cx, cy, rayon).stroke();
  doc.lineWidth(0.6).strokeColor(violet).circle(cx, cy, rayon * 0.94).stroke();
  doc.lineWidth(0.7).strokeColor(violet).circle(cx, cy, rayon * 0.6).stroke();

  // Le texte de couronne, caractère par caractère le long du cercle,
  // centré en haut — PDFKit ne sait pas suivre un chemin comme le <textPath>
  // SVG, donc chaque lettre est replacée et tournée à la main.
  const rTexte = rayon * 0.78;
  const taillePolice = Math.max(rayon * 0.135, 4.2);
  doc.font('Helvetica-Bold').fontSize(taillePolice).fillColor(violet);
  const caracteres = couronne.split('');
  const demiAngles = caracteres.map((c) => (doc.widthOfString(c) + taillePolice * 0.18) / rTexte / 2);
  const angleTotal = demiAngles.reduce((s, d) => s + d * 2, 0);
  let angle = -Math.PI / 2 - angleTotal / 2;
  caracteres.forEach((c, i) => {
    angle += demiAngles[i];
    const x = cx + rTexte * Math.cos(angle);
    const y = cy + rTexte * Math.sin(angle);
    doc.save();
    doc.translate(x, y).rotate((angle * 180 / Math.PI) + 90);
    doc.text(c, -doc.widthOfString(c) / 2, -taillePolice / 2, { lineBreak: false });
    doc.restore();
    angle += demiAngles[i];
  });

  doc.font('Helvetica-Bold').fontSize(rayon * 0.19).fillColor(violet)
     .text(centre[0], cx - rayon, cy - rayon * 0.13, { width: rayon * 2, align: 'center', lineBreak: false });
  doc.text(centre[1], cx - rayon, cy + rayon * 0.06, { width: rayon * 2, align: 'center', lineBreak: false });
  // Une étoile dessinée, non un glyphe « ★ » : les polices standard du PDF
  // (WinAnsi) ne le connaissent pas et affichaient un caractère au hasard.
  etoile(doc, cx, cy + rayon * 0.32, rayon * 0.09, rayon * 0.036, violet);
}

/** Une étoile à cinq branches pleine, centrée sur (cx, cy). */
function etoile(doc, cx, cy, rExt, rInt, couleur) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? rExt : rInt;
    const a = -Math.PI / 2 + i * Math.PI / 5;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  doc.moveTo(pts[0][0], pts[0][1]);
  pts.slice(1).forEach(([x, y]) => doc.lineTo(x, y));
  doc.closePath().fill(couleur);
}

// ── Une section encadrée, deux mentions par ligne ─────────────
function section(doc, x, y, larg, titre, mentions) {
  const hTitre = 15;
  const lignes = Math.ceil(mentions.length / 2);
  // 25 points par ligne, non 21 : le libellé et sa valeur occupent ensemble
  // dix-neuf points, et le trait de séparation venait couper les descendantes
  // — « Masculin » perdait sa jambe, ce qui se remarque sur un acte.
  const hLigne = 25;
  const hTotal = hTitre + lignes * hLigne;

  doc.lineWidth(0.8).strokeColor(VIOLET).rect(x, y, larg, hTotal).stroke();
  doc.rect(x, y, larg, hTitre).fill(VIOLET_PALE);
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#4A3270')
     .text(espace(titre), x, y + 4.5, { width: larg, align: 'center' });

  // Le trait vertical central sépare les deux colonnes : sans lui, deux
  // mentions voisines se lisent comme une seule.
  doc.lineWidth(0.5).strokeColor(TRAIT)
     .moveTo(x + larg / 2, y + hTitre).lineTo(x + larg / 2, y + hTotal).stroke();

  mentions.forEach(([l, v], i) => {
    const col = i % 2, ligne = Math.floor(i / 2);
    const cx = x + col * (larg / 2) + 8;
    const cy = y + hTitre + ligne * hLigne + 5;
    if (col === 0 && ligne > 0) {
      doc.lineWidth(0.5).strokeColor(TRAIT)
         .moveTo(x, cy - 6).lineTo(x + larg, cy - 6).stroke();
    }
    doc.font('Helvetica-Bold').fontSize(6.5).fillColor('#5B4A75')
       .text(l.toUpperCase(), cx, cy, { width: larg / 2 - 16, continued: false });
    doc.font('Helvetica-Bold').fontSize(9).fillColor(ENCRE)
       .text(v || '-', cx, cy + 8, { width: larg / 2 - 16, ellipsis: true, lineBreak: false });
  });

  return y + hTotal + 8;
}

function colonne(doc, x, y, larg, libelle, valeur) {
  doc.font('Helvetica-Bold').fontSize(6.5).fillColor(VIOLET)
     .text(libelle.toUpperCase(), x, y, { width: larg });
  doc.font('Helvetica-Bold').fontSize(9.5).fillColor(ENCRE)
     .text(valeur, x, y + 9, { width: larg, ellipsis: true, lineBreak: false });
}

// Un parent se décrit toujours des mêmes mentions, dans le même ordre :
// c'est ce qui permet de comparer le père et la mère d'un coup d'œil.
function mentionsParent(p) {
  return [
    ['Nom', [p?.prenom, p?.nom].filter(Boolean).join(' ')],
    ['Date de naissance', formatDate(p?.date_naissance)],
    ['Nationalité', p?.nationalite],
    ['Profession', p?.profession],
  ];
}

const LIBELLE_REGIME = { MONOGAME: 'Monogamie', POLYGAME: 'Polygamie' };

// Un conjoint, à la forme de l'extrait ONECI : son identité et sa
// filiation — « Fils de… / Et de… » — relues au registre, jamais
// ressaisies ; profession, nationalité et domicile restent déclaratifs,
// le registre ne les tient pas.
function mentionsConjointDetail(p) {
  const neLeA = [formatDate(p?.date_naissance), p?.lieu_naissance].filter(Boolean).join(' à ');
  return [
    ['Nom et prénoms', [p?.prenom, p?.nom].filter(Boolean).join(' ')],
    ['Né(e) le / à', neLeA],
    ['Profession', p?.profession],
    ['Nationalité', p?.nationalite],
    ['Domicilié(e) à', p?.adresse],
    ['UIN', p?.uin],
    ['Père', p?.pere?.nom ? [p.pere.prenom, p.pere.nom].filter(Boolean).join(' ') : null],
    ['Mère', p?.mere?.nom ? [p.mere.prenom, p.mere.nom].filter(Boolean).join(' ') : null],
  ];
}

// Un témoin se décrit par son nom et, s'il l'a fournie, sa pièce d'identité.
function mentionTemoin(t) {
  const nom = [t?.prenom, t?.nom].filter(Boolean).join(' ');
  if (!nom) return null;
  return t?.piece_identite ? `${nom} (${t.piece_identite})` : nom;
}

// Les titres de section sont espacés, comme sur l'acte imprimé.
function espace(s) { return s.split('').join(' '); }

function formatDate(d) {
  if (!d) return null;
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return String(d);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(date.getDate())}/${p(date.getMonth() + 1)}/${date.getFullYear()}`;
}

// ── Une date, en toutes lettres (Code civil, art. 191) ─────────────
// Même conversion que côté web (components/SignatureDelivrance.jsx),
// portée ici parce que le PDF et la page html sont deux rendus séparés
// qui ne partagent pas de code.
const MOIS_LETTRES = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet',
                       'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const UNITES_LETTRES = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept',
                         'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze',
                         'quinze', 'seize'];
const DIZAINES_LETTRES = { 2: 'vingt', 3: 'trente', 4: 'quarante', 5: 'cinquante', 6: 'soixante' };

function moinsDeCentLettres(n) {
  if (n < 17) return UNITES_LETTRES[n];
  if (n < 20) return `dix-${UNITES_LETTRES[n - 10]}`;
  if (n < 70) {
    const d = Math.floor(n / 10), u = n % 10;
    if (u === 0) return DIZAINES_LETTRES[d];
    if (u === 1) return `${DIZAINES_LETTRES[d]} et un`;
    return `${DIZAINES_LETTRES[d]}-${UNITES_LETTRES[u]}`;
  }
  if (n < 80) return n === 71 ? 'soixante et onze' : `soixante-${moinsDeCentLettres(n - 60)}`;
  return n === 80 ? 'quatre-vingts' : `quatre-vingt-${moinsDeCentLettres(n - 80)}`;
}

function moinsDeMilleLettres(n) {
  const c = Math.floor(n / 100), r = n % 100;
  if (c === 0) return moinsDeCentLettres(r);
  const cent = c === 1 ? 'cent' : `${UNITES_LETTRES[c]} cent${r ? '' : 's'}`;
  return r ? `${cent} ${moinsDeCentLettres(r)}` : cent;
}

function enLettres(n) {
  const m = Math.floor(n / 1000), r = n % 1000;
  if (m === 0) return moinsDeMilleLettres(r);
  const mille = m === 1 ? 'mille' : `${UNITES_LETTRES[m]} mille`;
  return r ? `${mille} ${moinsDeMilleLettres(r)}` : mille;
}

/** « le vingt-sept septembre deux mille vingt-six » — null si date absente. */
function dateEnLettres(d) {
  if (!d) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d));
  const date = m ? { a: +m[1], mo: +m[2] - 1, j: +m[3] } : (() => {
    const dt = new Date(d);
    return Number.isNaN(dt.getTime()) ? null : { a: dt.getFullYear(), mo: dt.getMonth(), j: dt.getDate() };
  })();
  if (!date) return null;
  const jour = date.j === 1 ? 'premier' : enLettres(date.j);
  return `${jour} ${MOIS_LETTRES[date.mo]} ${enLettres(date.a)}`;
}

// « Maire, officier de l'état civil » → « Le Maire » ;
// « Maire adjointe, officier de l'état civil » → « La Maire adjointe ».
// Lu dans la qualité inscrite dans l'attestation : une copie signée par
// l'adjointe ne doit pas porter « Le Maire ».
function titreSignataire(qualite) {
  const fonction = String(qualite || '').split(',')[0].trim();
  if (!fonction) return 'Le Maire';
  if (/^maire$/i.test(fonction)) return 'Le Maire';
  if (/^maire adjointe$/i.test(fonction)) return 'La Maire adjointe';
  if (/^maire adjoint$/i.test(fonction)) return 'Le Maire adjoint';
  return fonction;
}

// ══════════════════════════════════════════════════════════════
// LE PERMIS DE CONDUIRE — carte biométrique (recto / verso)
//
// Contrairement aux autres documents (actes, attestations), le permis
// guinéen réel est une carte plastifiée au format ISO/IEC 7810 ID-1
// (85,6 × 53,98 mm), pas un certificat A4 : une photo, un tableau de
// catégories avec cases à cocher, deux faces. Ce PDF en montre les deux
// faces à l'échelle, sur une page A4 — ce que le citoyen imprime et
// découpe en attendant la carte physique du centre SIGPC.
// ══════════════════════════════════════════════════════════════
const CARTE_L = 460;
const CARTE_H = 290; // ratio ISO/IEC 7810 ID-1

// La carte réelle (CEDEAO) est imprimée sur un fond vert pâle avec les
// mentions officielles en rouge — pas le violet des autres documents de
// ce projet, qui n'a ici aucune valeur de sécurité et romprait la
// ressemblance avec la carte physique.
const VERT_CARTE = '#2F7A44';
const VERT_CARTE_FOND = '#EEF7EE';
const VERT_CARTE_CLAIR = '#8FBF9A';
const ROUGE_CARTE = '#CE1126';

function cadreCarte(doc, x, y) {
  doc.save();
  doc.roundedRect(x, y, CARTE_L, CARTE_H, 10).clip();
  doc.rect(x, y, CARTE_L, CARTE_H).fill(VERT_CARTE_FOND);
  doc.restore();
  doc.lineWidth(1).strokeColor(VERT_CARTE).roundedRect(x, y, CARTE_L, CARTE_H, 10).stroke();
}

/** Le drapeau guinéen, en haut à gauche de la carte — trois bandes verticales. */
function drapeauCarte(doc, x, y) {
  const dl = 30, dh = 20;
  doc.rect(x,            y, dl / 3, dh).fill('#CE1126');
  doc.rect(x + dl / 3,   y, dl / 3, dh).fill('#FCD116');
  doc.rect(x + 2*dl / 3, y, dl / 3, dh).fill('#009460');
}

/** Le logo de la plateforme, au centre de la carte, en transparence — un
 * filigrane discret, jamais assez opaque pour couvrir une mention. */
function filigraneCarte(doc, x, y) {
  try {
    const largeur = 150;
    const hauteur = largeur * (473 / 422);
    doc.opacity(0.1).image(FILIGRANE, x + (CARTE_L - largeur) / 2, y + (CARTE_H - hauteur) / 2, { width: largeur });
    doc.opacity(1);
  } catch { /* filigrane indisponible */ }
}

function deviseCarte(doc, x, y) {
  const mots = [['Travail', '#CE1126'], [' - ', ENCRE], ['Justice', '#FCD116'], [' - ', ENCRE], ['Solidarité', '#009460']];
  doc.font('Helvetica-Bold').fontSize(6.5);
  let xm = x;
  mots.forEach(([mot, couleur]) => {
    doc.fillColor(couleur).text(mot, xm, y, { lineBreak: false });
    xm += doc.widthOfString(mot);
  });
}

async function dessinerRectoCarte(doc, x, y, acte, a) {
  cadreCarte(doc, x, y);
  const xi = x + 14;
  let yi = y + 12;

  // Le logo de la plateforme à gauche, comme l'écusson sur la carte réelle ;
  // le drapeau à droite — pas l'inverse.
  try { doc.image(FILIGRANE, xi, yi, { width: 28 }); } catch { /* logo indisponible */ }
  doc.font('Times-Bold').fontSize(10).fillColor(ENCRE)
     .text('RÉPUBLIQUE DE GUINÉE', xi + 34, yi, { width: CARTE_L - 34 - 40 });
  deviseCarte(doc, xi + 34, yi + 12);
  drapeauCarte(doc, x + CARTE_L - 28 - 30, yi + 2);
  doc.font('Helvetica-Bold').fontSize(13).fillColor(ENCRE)
     .text('PERMIS DE CONDUIRE', xi, yi + 32, { width: CARTE_L - 28, align: 'center' });

  yi += 54;
  const photoL = 86, photoH = 104;
  doc.lineWidth(0.8).strokeColor(VERT_CARTE_CLAIR).rect(xi, yi, photoL, photoH).stroke();
  const m = typeof a.face === 'string' ? /^data:image\/\w+;base64,(.+)$/.exec(a.face) : null;
  if (m) {
    try {
      doc.image(Buffer.from(m[1], 'base64'), xi + 2, yi + 2, { fit: [photoL - 4, photoH - 4] });
    } catch (err) { console.error('[permis] portrait illisible :', err.message); }
  } else {
    doc.font('Helvetica').fontSize(7).fillColor(GRIS)
       .text('Photo', xi, yi + photoH / 2 - 4, { width: photoL, align: 'center' });
  }

  const xt = xi + photoL + 14;
  const largT = CARTE_L - 28 - photoL - 14;
  let yt = yi;
  const champ = (label, valeur) => {
    doc.font('Helvetica').fontSize(7).fillColor(GRIS).text(label, xt, yt, { width: largT });
    yt += 9;
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor(ENCRE).text(valeur || '-', xt, yt, { width: largT });
    yt += 15;
  };
  champ('Nom', (a.nom || '').toUpperCase());
  champ('Prénoms', a.prenom);
  champ('Date de naissance', formatDate(a.date_naissance));
  champ('Lieu de naissance', a.lieu_naissance);

  // Le numéro de permis, en rouge comme sur la carte réelle — seule
  // mention qui l'est.
  doc.font('Helvetica').fontSize(7).fillColor(GRIS).text('N° de permis', xt, yt, { width: largT });
  yt += 9;
  doc.font('Helvetica-Bold').fontSize(9.5).fillColor(ROUGE_CARTE).text(a.numero_document || '-', xt, yt, { width: largT });
  yt += 15;

  yi += photoH + 10;
  doc.font('Helvetica').fontSize(6.8).fillColor(GRIS).text('Signature du titulaire', xi, yi, { width: 160 });
  doc.moveTo(xi, yi + 24).lineTo(xi + 150, yi + 24).lineWidth(0.6).strokeColor(VERT_CARTE_CLAIR).stroke();

  doc.font('Helvetica').fontSize(6).fillColor(GRIS)
     .text(`Délivré le ${formatDate(a.acte_dresse_le) || '-'} à Conakry`, xi, y + CARTE_H - 20, { width: CARTE_L - 28 });
}

/** Un petit sceau circulaire, comme au pied des autres documents (voir
 * dessinerSceau) — adapté à l'espace réduit d'une carte : rayon plus
 * court, texte de couronne raccourci pour rester lisible à cette taille. */
function sceauDNTT(doc, cx, cy, rayon) {
  const violet = VERT_CARTE;
  doc.lineWidth(1.3).strokeColor(violet).circle(cx, cy, rayon).stroke();
  doc.lineWidth(0.5).strokeColor(violet).circle(cx, cy, rayon * 0.92).stroke();

  const couronne = 'DIRECTION NATIONALE DES TRANSPORTS TERRESTRES • ';
  const rTexte = rayon * 0.78;
  const taillePolice = Math.max(rayon * 0.12, 3.6);
  doc.font('Helvetica-Bold').fontSize(taillePolice).fillColor(violet);
  const caracteres = couronne.split('');
  const demiAngles = caracteres.map((c) => (doc.widthOfString(c) + taillePolice * 0.18) / rTexte / 2);
  const angleTotal = demiAngles.reduce((s, d) => s + d * 2, 0);
  let angle = -Math.PI / 2 - angleTotal / 2;
  caracteres.forEach((c, i) => {
    angle += demiAngles[i];
    const px = cx + rTexte * Math.cos(angle);
    const py = cy + rTexte * Math.sin(angle);
    doc.save();
    doc.translate(px, py).rotate((angle * 180 / Math.PI) + 90);
    doc.text(c, -doc.widthOfString(c) / 2, -taillePolice / 2, { lineBreak: false });
    doc.restore();
    angle += demiAngles[i];
  });

  doc.font('Helvetica-Bold').fontSize(rayon * 0.2).fillColor(violet)
     .text('DNTT', cx - rayon, cy - rayon * 0.12, { width: rayon * 2, align: 'center', lineBreak: false });
  etoile(doc, cx, cy + rayon * 0.3, rayon * 0.1, rayon * 0.04, violet);
}

async function dessinerVersoCarte(doc, x, y, acte, a) {
  cadreCarte(doc, x, y);
  filigraneCarte(doc, x, y);
  const xi = x + 14;
  let yi = y + 12;

  doc.font('Helvetica-Bold').fontSize(9).fillColor(ENCRE).text('Catégories', xi, yi);
  yi += 14;

  // v1 : catégorie B uniquement — les autres s'affichent non acquises.
  const CATEGORIES = [
    ['A', 'Moto, scooter'], ['A1', 'Cyclomoteur'], ['B', 'Véhicule léger (≤ 3,5 t)'],
    ['C', 'Poids lourd'], ['C1', 'Camion moyen'], ['D', 'Transport en commun'],
    ['E', 'Remorque lourde'], ['F', 'Véhicule agricole'],
  ];
  const acquise = (code) => code === (a.categorie_permis || 'B');

  CATEGORIES.forEach(([code, libelle]) => {
    doc.font('Helvetica-Bold').fontSize(7.2).fillColor(ENCRE).text(code, xi, yi, { width: 16 });
    doc.font('Helvetica').fontSize(7.2).fillColor(GRIS).text(libelle, xi + 18, yi, { width: 150 });
    doc.lineWidth(0.6).strokeColor(ENCRE).rect(xi + 172, yi - 1, 9, 9).stroke();
    if (acquise(code)) {
      doc.lineWidth(1).strokeColor(ENCRE)
         .moveTo(xi + 173, yi + 3.5).lineTo(xi + 176, yi + 7).lineTo(xi + 180, yi).stroke();
    }
    yi += 13;
  });

  yi += 6;
  const ligneInfo = (label, valeur) => {
    doc.font('Helvetica').fontSize(7).fillColor(GRIS).text(label, xi, yi); yi += 9;
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor(ENCRE).text(valeur || '-', xi, yi); yi += 13;
  };
  ligneInfo(`Date d'acquisition (cat. ${a.categorie_permis || 'B'})`, formatDate(a.date_examen));
  ligneInfo('Date de délivrance', formatDate(a.acte_dresse_le));
  ligneInfo('Date de fin de validité', acte.expire_le ? formatDate(acte.expire_le) : '-');
  ligneInfo('Restrictions', 'Néant');

  const xd = x + CARTE_L - 28 - 170;
  let yd = y + 14;

  // L'autorité signataire, en sceau plutôt qu'en texte brut — comme au
  // pied des autres documents (dessinerSceau), à l'échelle de la carte.
  const rayonSceau = 24;
  sceauDNTT(doc, xd + 170 / 2, yd + rayonSceau, rayonSceau);
  yd += rayonSceau * 2 + 6;

  if (acte.signatureImage) {
    const ms = /^data:image\/png;base64,(.+)$/.exec(acte.signatureImage);
    if (ms) {
      try { doc.image(Buffer.from(ms[1], 'base64'), xd + 60, yd, { fit: [100, 30] }); yd += 32; }
      catch { /* signature illisible */ }
    }
  }

  const sig = a.delivre_par;
  if (sig?.nom) {
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor(ENCRE)
       .text([sig.prenom, sig.nom].filter(Boolean).join(' '), xd, yd, { width: 170, align: 'right' }); yd += 10;
    doc.font('Helvetica').fontSize(6.5).fillColor(GRIS)
       .text(sig.qualite || '', xd, yd, { width: 170, align: 'right' }); yd += 11;
  }

  // Le QR code, sous le sceau et la signature — là où l'instruction le
  // demande, plutôt qu'au recto. 130pt : au-dessus du plancher de 120pt
  // (voir dessinerPied) sous lequel un téléphone ne décode plus un code
  // aussi dense — celui-ci porte en plus le portrait du titulaire. Une
  // marge est restituée (margin: 0 empêchait toute lecture, en supprimant
  // la zone de silence qu'exige la norme).
  if (acte.qrData) {
    const png = await QRCode.toBuffer(acte.qrData, { errorCorrectionLevel: 'M', margin: 1, width: 600 });
    const qrTaille = 130;
    doc.image(png, xd + (170 - qrTaille) / 2, yd + 2, { width: qrTaille, height: qrTaille });
  }

  doc.font('Helvetica-Bold').fontSize(6.5).fillColor(ROUGE_CARTE)
     .text(`N° ${a.numero_document || '-'}`, xi, y + CARTE_H - 16, { width: 150 });
}

/** Le permis de conduire : une carte, recto puis verso, sur une page A4. */
async function genererPermisConduire(acte) {
  const a = acte.attributs || {};
  const doc = new PDFDocument({ size: 'A4', margin: 0,
    info: { Title: `Permis de conduire - ${a.prenom || ''} ${a.nom || ''}`.trim(),
            Author: 'République de Guinée', Subject: acte.type } });
  const morceaux = [];
  doc.on('data', (c) => morceaux.push(c));
  const termine = new Promise((resolve) => doc.on('end', () => resolve(Buffer.concat(morceaux))));

  const x = (L - CARTE_L) / 2;
  let y = 76;
  doc.font('Helvetica').fontSize(8).fillColor(GRIS)
     .text('Permis de conduire biométrique — recto', x, y - 16, { width: CARTE_L });
  await dessinerRectoCarte(doc, x, y, acte, a);

  y += CARTE_H + 56;
  doc.font('Helvetica').fontSize(8).fillColor(GRIS)
     .text('Permis de conduire biométrique — verso', x, y - 16, { width: CARTE_L });
  await dessinerVersoCarte(doc, x, y, acte, a);

  doc.font('Helvetica').fontSize(7).fillColor(GRIS)
     .text("Ce document reproduit, à l'échelle, les deux faces de la carte biométrique délivrée par le centre SIGPC. "
         + "Scannez le code au verso pour vérifier son authenticité.",
           46, y + CARTE_H + 30, { width: L - 92, align: 'center' });

  if (acte.credential) {
    doc.file(Buffer.from(acte.credential, 'utf8'), {
      name: 'attestation.jwt', type: 'application/jwt',
      description: "Attestation signée par le centre SIGPC, vérifiable hors ligne",
    });
  }

  doc.end();
  return termine;
}

module.exports = { genererActeNaissance, genererActeDeces, genererActeMariage, genererAttestationResidence,
  genererPermisConduire, genererDocument };
