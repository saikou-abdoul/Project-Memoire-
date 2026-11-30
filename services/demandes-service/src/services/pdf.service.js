// ══════════════════════════════════════════════════════════════
// SERVICE DE GÉNÉRATION PDF OFFICIEL — Guichet Unique Guinée
// Génère un document administratif avec QR Code de vérification
// ══════════════════════════════════════════════════════════════
const PDFDocument = require('pdfkit');
const QRCode      = require('qrcode');
const path        = require('path');
const fs          = require('fs');
const crypto      = require('crypto');

// Clé secrète pour signer le QR Code (à externaliser dans .env en prod)
const QR_SECRET = process.env.QR_SECRET || 'guichet-qr-hmac-secret-2024';

const UPLOADS_DIR = process.env.UPLOADS_DIR || '/app/uploads';

// Couleurs officielles
const BLEU_GUINEE  = '#1F4E79';
const VERT_GUINEE  = '#27AE60';
const OR_GUINEE    = '#F39C12';
const GRIS_TEXTE   = '#2C3E50';
const GRIS_MUTED   = '#7F8C8D';

/**
 * Génère un PDF officiel pour une demande validée.
 * @param {Object} opts
 * @param {string} opts.numero_suivi
 * @param {string} opts.service_libelle
 * @param {string} opts.ministere
 * @param {string} opts.nom
 * @param {string} opts.prenom
 * @param {string} opts.uin
 * @param {string} opts.telephone
 * @param {string} opts.email
 * @param {string} opts.agent_nom
 * @param {string} opts.agent_prenom
 * @param {string} opts.date_validation   ISO string
 * @param {Object} opts.metadata          données du formulaire
 * @param {string} opts.validite          ex: "10 ans"
 * @returns {Promise<{filename: string, path: string, size: number}>}
 */
async function genererDocumentOfficiel(opts) {
  const {
    numero_suivi, service_libelle, ministere,
    nom, prenom, uin, telephone, email,
    agent_nom, agent_prenom, date_validation,
    metadata = {}, validite,
  } = opts;

  // ── QR Code ─────────────────────────────────────────────────
  // Encode une URL de vérification publique avec signature HMAC.
  // L'UIN n'est JAMAIS inclus dans le QR — la signature est dérivée
  // de (ref + uin) mais ne permet pas de retrouver l'UIN.
  const sig = crypto
    .createHmac('sha256', QR_SECRET)
    .update(`${numero_suivi}:${uin}`)
    .digest('hex')
    .slice(0, 16);

  const BASE_URL = process.env.PUBLIC_BASE_URL || 'http://localhost:3000';
  const verif = `${BASE_URL}/api/demandes/verifier/${numero_suivi}?sig=${sig}`;

  const qrDataUrl = await QRCode.toDataURL(verif, {
    errorCorrectionLevel: 'M',
    margin: 2,
    color: { dark: BLEU_GUINEE, light: '#FFFFFF' },
  });
  const qrBuffer = Buffer.from(qrDataUrl.split(',')[1], 'base64');

  // ── Fichier de sortie ────────────────────────────────────────
  const filename  = `doc_${numero_suivi}_${Date.now()}.pdf`;
  const filePath  = path.join(UPLOADS_DIR, filename);
  const stream    = fs.createWriteStream(filePath);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 40, bottom: 40, left: 50, right: 50 },
    });
    doc.pipe(stream);

    const W = doc.page.width;   // ~595
    const M = 50;               // marge gauche

    // ══ EN-TÊTE OFFICIEL ══════════════════════════════════════
    // Bande bleue supérieure
    doc.rect(0, 0, W, 90).fill(BLEU_GUINEE);

    // Drapeau Guinée — trois bandes verticales (rouge, jaune, vert)
    const flagX = M, flagY = 18, flagW = 36, flagH = 26;
    doc.rect(flagX,            flagY, flagW/3, flagH).fill('#CE1126'); // rouge
    doc.rect(flagX + flagW/3,  flagY, flagW/3, flagH).fill('#FCD116'); // jaune
    doc.rect(flagX + flagW*2/3,flagY, flagW/3, flagH).fill('#009460'); // vert

    // Titre État
    doc.fontSize(9).fillColor('rgba(255,255,255,0.75)')
       .text('RÉPUBLIQUE DE GUINÉE', M + 48, 16, { lineBreak: false });
    doc.fontSize(13).fillColor('#FFFFFF').font('Helvetica-Bold')
       .text('GUICHET UNIQUE ADMINISTRATIF', M + 48, 30, { lineBreak: false });
    doc.fontSize(8).fillColor('rgba(255,255,255,0.65)').font('Helvetica')
       .text('Plateforme nationale des services en ligne - MOSIP', M + 48, 50, { lineBreak: false });

    // Ministère (côté droit)
    doc.fontSize(8).fillColor('rgba(255,255,255,0.8)').font('Helvetica')
       .text(ministere, W - 250, 35, { width: 200, align: 'right', lineBreak: false });

    // Bande verte fine sous l'en-tête
    doc.rect(0, 90, W, 4).fill(VERT_GUINEE);
    doc.rect(0, 94, W, 2).fill(OR_GUINEE);

    let y = 112;

    // ══ TITRE DU DOCUMENT ════════════════════════════════════
    doc.fontSize(18).fillColor(BLEU_GUINEE).font('Helvetica-Bold')
       .text(service_libelle.toUpperCase(), M, y, { align: 'center' });
    y += 28;

    doc.fontSize(10).fillColor(GRIS_MUTED).font('Helvetica')
       .text('DOCUMENT OFFICIEL VALIDE - NON FALSIFIABLE', M, y, { align: 'center' });
    y += 6;

    // Ligne de séparation
    doc.moveTo(M, y + 8).lineTo(W - M, y + 8).lineWidth(0.5).strokeColor('#DDE3EA').stroke();
    y += 20;

    // ══ INFORMATIONS DE RÉFÉRENCE ════════════════════════════
    // Boîte bleue claire
    doc.roundedRect(M, y, W - M * 2, 44, 6)
       .fill('#E8F4FD');

    doc.fontSize(8).fillColor(GRIS_MUTED).font('Helvetica')
       .text('NUMÉRO DE RÉFÉRENCE', M + 12, y + 8);
    doc.fontSize(14).fillColor(BLEU_GUINEE).font('Helvetica-Bold')
       .text(numero_suivi, M + 12, y + 20);

    const dateStr = new Date(date_validation).toLocaleDateString('fr-FR', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    });
    doc.fontSize(8).fillColor(GRIS_MUTED).font('Helvetica')
       .text('DATE DE DÉLIVRANCE', W - 250, y + 8, { width: 190, align: 'right' });
    doc.fontSize(10).fillColor(BLEU_GUINEE).font('Helvetica-Bold')
       .text(dateStr, W - 250, y + 20, { width: 190, align: 'right' });

    if (validite) {
      doc.fontSize(7).fillColor(GRIS_MUTED).font('Helvetica')
         .text(`Validité : ${validite}`, W - 250, y + 33, { width: 190, align: 'right' });
    }
    y += 56;

    // ══ SECTION CITOYEN ══════════════════════════════════════
    sectionTitle(doc, 'IDENTITÉ DU TITULAIRE', M, y, W);
    y += 22;

    const citoyenChamps = [
      ['Nom & Prénom',  `${prenom} ${nom}`],
      ['UIN MOSIP',     uin || '-'],
      ['Téléphone',     telephone || '-'],
      ['Email',         email || '-'],
    ];
    y = renderGrid(doc, citoyenChamps, M, y, W, 2);
    y += 10;

    // ══ SECTION DÉTAILS FORMULAIRE ════════════════════════════
    const metaFiltres = Object.entries(metadata)
      .filter(([k, v]) => v && !['fichiers','service_code','notes'].includes(k))
      .map(([k, v]) => [k.replace(/_/g, ' '), v]);

    if (metaFiltres.length) {
      sectionTitle(doc, 'INFORMATIONS DE LA DEMANDE', M, y, W);
      y += 22;
      y = renderGrid(doc, metaFiltres, M, y, W, 2);
      y += 10;
    }

    // ══ CACHET DE VALIDATION ═════════════════════════════════
    y += 4;
    doc.roundedRect(M, y, W - M * 2, 52, 6)
       .fill('#F0FFF4').stroke('#27AE60');

    // Coche vectorielle
    doc.circle(M + 20, y + 16, 7).fill(VERT_GUINEE);
    doc.moveTo(M + 16, y + 16).lineTo(M + 19, y + 19).lineTo(M + 25, y + 12)
       .lineWidth(2).strokeColor('#FFFFFF').stroke();
    doc.lineWidth(0.5);
    doc.fontSize(9).fillColor(VERT_GUINEE).font('Helvetica-Bold')
       .text('DOSSIER VALIDÉ ET APPROUVÉ', M + 32, y + 10);
    doc.fontSize(8).fillColor(GRIS_TEXTE).font('Helvetica')
       .text(`Traité par : ${agent_prenom} ${agent_nom} - ${ministere}`, M + 12, y + 26);
    doc.fontSize(8).fillColor(GRIS_MUTED).font('Helvetica')
       .text(`Date de validation : ${dateStr}`, M + 12, y + 39);
    y += 64;

    // ══ QR CODE + LÉGENDE ════════════════════════════════════
    const qrSize = 100;
    const qrX    = W - M - qrSize;
    doc.image(qrBuffer, qrX, y, { width: qrSize, height: qrSize });

    doc.fontSize(8).fillColor(GRIS_MUTED).font('Helvetica')
       .text('Vérification du document', qrX, y + qrSize + 4, { width: qrSize, align: 'center' });
    doc.fontSize(7).fillColor(GRIS_MUTED).font('Helvetica')
       .text('Scannez le QR Code pour\nauthentifier ce document', qrX, y + qrSize + 16, { width: qrSize, align: 'center' });

    // Note légale à côté du QR
    doc.fontSize(8).fillColor(GRIS_TEXTE).font('Helvetica')
       .text(
         'Ce document est délivré électroniquement par le Guichet Unique de la République de Guinée. ' +
         'Il est protégé par un QR Code d\'authentification conforme aux standards MOSIP et W3C SSI. ' +
         'Toute reproduction ou altération est passible de poursuites.',
         M, y + 8, { width: qrX - M - 20 }
       );
    y += qrSize + 40;

    // ══ PIED DE PAGE (collé sous le contenu) ═════════════════
    y += 8;
    doc.rect(0, y, W, 28).fill(BLEU_GUINEE);
    doc.fontSize(7).fillColor('rgba(255,255,255,0.7)').font('Helvetica')
       .text(
         `Guichet Unique Administratif - République de Guinée  |  Réf : ${numero_suivi}  |  ` +
         `Généré le ${new Date().toLocaleString('fr-FR')}  |  Powered by MOSIP`,
         M, y + 10, { align: 'center', width: W - M * 2 }
       );

    doc.end();

    stream.on('finish', () => {
      const stat = fs.statSync(filePath);
      resolve({ filename, path: filePath, size: stat.size });
    });
    stream.on('error', reject);
  });
}

// ── Helpers de rendu ────────────────────────────────────────────
function sectionTitle(doc, title, x, y, W) {
  doc.rect(x, y, W - x * 2, 18).fill('#E8F4FD');
  doc.fontSize(8).fillColor(BLEU_GUINEE).font('Helvetica-Bold')
     .text(title, x + 8, y + 5);
}

function renderGrid(doc, champs, x, y, W, cols = 2) {
  const colW   = (W - x * 2) / cols;
  const rowH   = 32;
  let col = 0;
  let rowY = y;

  champs.forEach(([label, value]) => {
    const cx = x + col * colW;
    doc.rect(cx, rowY, colW - 2, rowH).fill('#FAFAFA').stroke('#DDE3EA');
    doc.fontSize(7).fillColor(GRIS_MUTED).font('Helvetica')
       .text(label.toUpperCase(), cx + 6, rowY + 5, { width: colW - 14 });
    doc.fontSize(9).fillColor(GRIS_TEXTE).font('Helvetica-Bold')
       .text(String(value).slice(0, 40), cx + 6, rowY + 16, { width: colW - 14 });

    col++;
    if (col >= cols) { col = 0; rowY += rowH + 2; }
  });

  if (col > 0) rowY += rowH + 2;
  return rowY;
}

module.exports = { genererDocumentOfficiel };
