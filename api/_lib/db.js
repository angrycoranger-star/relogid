// Пул соединений с Postgres. В serverless инстанс переиспользуется между
// вызовами, пока «тёплый», поэтому пул создаётся один раз на инстанс.
const { Pool } = require('pg');

let pool = null;

function connectionString() {
  return process.env.POSTGRES_URL || process.env.DATABASE_URL || '';
}

function getPool() {
  if (pool) return pool;

  const url = connectionString();
  if (!url) throw new Error('POSTGRES_URL или DATABASE_URL не заданы');

  pool = new Pool({
    connectionString: url,
    // Управляемые базы требуют TLS; локальная тестовая — нет.
    ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false },
    max: 3,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 8000
  });
  return pool;
}

async function query(text, params) {
  const result = await getPool().query(text, params);
  return result.rows;
}

async function one(text, params) {
  const rows = await query(text, params);
  return rows.length ? rows[0] : null;
}

module.exports = { query, one, getPool, connectionString };
