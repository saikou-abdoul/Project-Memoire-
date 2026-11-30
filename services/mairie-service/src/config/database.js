const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

pool.on('error', (err) => {
  console.error('[mairie] erreur du pool PostgreSQL :', err.message);
});

/**
 * Exécute plusieurs requêtes dans une seule transaction. Sert là où deux
 * écritures n'ont de sens qu'ensemble — un acte et l'événement qui l'annonce
 * au guichet, une transition d'état et sa ligne de journal.
 */
async function transaction(travail) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const resultat = await travail(client);
    await client.query('COMMIT');
    return resultat;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  query: (text, params) => pool.query(text, params),
  transaction,
  pool,
};
