const axios = require('axios');

/** Prévient le citoyen. Un échec de notification n'interrompt jamais le traitement. */
async function notifier(data) {
  try {
    const url = process.env.NOTIFICATION_SERVICE_URL || 'http://notification-service:3003';
    await axios.post(`${url}/api/notifications/send`, data, { timeout: 5000 });
  } catch (err) {
    console.error('[notifier] Erreur notification:', err.message);
  }
}

module.exports = { notifier };
