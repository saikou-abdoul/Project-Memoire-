const { createClient } = require('redis');

const client = createClient({ url: process.env.REDIS_URL });

client.on('error', (err) => console.error('Erreur Redis:', err.message));
client.on('connect', () => console.log('Redis connecté'));

(async () => { await client.connect(); })();

module.exports = client;
