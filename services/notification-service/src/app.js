require('dotenv').config();
const express    = require('express');
const helmet     = require('helmet');
const morgan     = require('morgan');
const { Pool }   = require('pg');
const nodemailer = require('nodemailer');

const app  = express();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

app.use(helmet());
app.use(morgan('dev'));
app.use(express.json());

// ── Transporteur email ────────────────────────────────────────
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT || '587'),
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

// ── Templates de messages ─────────────────────────────────────
function buildMessage(type, data) {
  const messages = {
    SOUMISSION: `Votre demande de "${data.service}" a été soumise avec succès. N° de suivi : ${data.numero}. Délai estimé : sous réserve de traitement par nos agents.`,
    VALIDE:     `Bonne nouvelle ! Votre demande de "${data.service}" (N° ${data.numero}) a été validée. Vous pouvez récupérer votre document au guichet.`,
    REJETE:     `Votre demande de "${data.service}" (N° ${data.numero}) a été rejetée. Motif : ${data.motif || 'Non précisé'}. Vous pouvez soumettre une nouvelle demande.`,
    EN_COURS:   `Votre demande de "${data.service}" (N° ${data.numero}) est en cours de traitement par nos agents.`,
  };
  return messages[type] || `Mise à jour sur votre demande N° ${data.numero}.`;
}

// ── Envoi de notification ─────────────────────────────────────
app.post('/api/notifications/send', async (req, res) => {
  const { demande_id, citoyen_id, canal, type, numero, service, motif } = req.body;

  const message = buildMessage(type, { service, numero, motif });

  try {
    // Enregistrement en base
    await pool.query(
      `INSERT INTO notifications (demande_id, citoyen_id, canal, message, statut)
       VALUES ($1, $2, $3, $4, 'EN_ATTENTE')`,
      [demande_id, citoyen_id, canal, message]
    );

    // Récupération du citoyen pour l'envoi réel
    const { rows } = await pool.query(
      'SELECT email, telephone FROM citoyens WHERE id = $1', [citoyen_id]
    );

    if (rows.length && canal === 'EMAIL' && rows[0].email && process.env.SMTP_USER) {
      try {
        await transporter.sendMail({
          from:    `"Guichet Unique Guinée" <${process.env.SMTP_USER}>`,
          to:      rows[0].email,
          subject: `Mise à jour demande ${numero}`,
          text:    message,
        });
        await pool.query(
          `UPDATE notifications SET statut = 'ENVOYE', envoye_le = NOW()
           WHERE demande_id = $1 AND canal = 'EMAIL'`,
          [demande_id]
        );
      } catch (mailErr) {
        console.error('[email]', mailErr.message);
      }
    }

    // SMS : log en dev, intégrer un provider (Orange, Twilio) en prod
    if (canal === 'SMS') {
      console.log(`[SMS → ${rows[0]?.telephone || 'N/A'}] ${message}`);
    }

    return res.json({ success: true });
  } catch (err) {
    console.error('[notifications]', err.message);
    return res.status(500).json({ success: false, message: 'Erreur notification' });
  }
});

app.get('/api/notifications/health', (req, res) =>
  res.json({ success: true, service: 'notification-service', status: 'ok' })
);

const PORT = process.env.NOTIFICATION_PORT || process.env.PORT || 3003;
app.listen(PORT, () => console.log(`Notification-service démarré sur le port ${PORT}`));
