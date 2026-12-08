/**
 * config/db.js
 * ------------
 * Database configuration file.
 *
 * Creates a MySQL connection POOL with the mysql2 package and reads
 * every credential from environment variables (loaded from .env by
 * server.js). No username or password is ever written in this file.
 *
 * Why a pool? Opening a fresh MySQL connection for every request is
 * slow. A pool keeps a set of connections open and reuses them, which
 * is faster and handles many requests at once.
 */

const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'sql.freedb.tech',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true, // requests wait in a queue when all connections are busy
  connectionLimit: 10,      // maximum number of connections in the pool
  queueLimit: 0,            // no limit on how many requests may wait
  connectTimeout: 10000,    // stop trying to connect after 10 seconds
  decimalNumbers: true,     // return DECIMAL/INT columns as JS numbers
  dateStrings: ['DATE'],    // return DATE columns (date_of_birth) as "YYYY-MM-DD" strings
                            // while created_at (TIMESTAMP) still comes back as a JS Date

  // MySQL 8 (like FreeDB.tech) uses the secure sha256/caching_sha2
  // authentication plugins. When connecting without TLS, the driver must
  // be allowed to request the server's RSA public key, otherwise you get
  // the confusing error "PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED".
  allowPublicKeyRetrieval: true,

  // Optional encryption: set DB_SSL=true in .env to wrap the whole
  // connection in TLS (recommended whenever you move to production).
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined
});

/**
 * Verifies that the database is reachable by taking one connection
 * from the pool and running a ping. Used by server.js at startup and
 * by the /api/health endpoint.
 * Throws an error if the database cannot be reached.
 */
async function testConnection() {
  const connection = await pool.getConnection();
  await connection.ping();
  connection.release(); // give the connection back to the pool
  return true;
}

module.exports = { pool, testConnection };
