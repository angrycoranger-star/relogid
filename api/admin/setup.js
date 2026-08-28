// Создание таблиц из панели. Нужно, чтобы не требовать от владельца сайта
// ни psql, ни SQL-редактора провайдера: вход в панель к базе не обращается,
// поэтому кнопку можно нажать ещё до того, как схема применена.
const auth = require('../_lib/auth');
const db = require('../_lib/db');
const { SQL, TABLES } = require('../_lib/schema');
const { methodNotAllowed, fail } = require('../_lib/http');

async function existingTables() {
  const rows = await db.query(
    `SELECT tablename FROM pg_tables
     WHERE schemaname = 'public' AND tablename = ANY($1)`,
    [TABLES]
  );
  return rows.map(function (row) { return row.tablename; });
}

module.exports = async (req, res) => {
  if (auth.denyUnauthorised(req, res)) return;

  if (req.method !== 'GET' && req.method !== 'POST') {
    return methodNotAllowed(res, ['GET', 'POST']);
  }

  if (!db.connectionString()) {
    return res.status(200).json({
      ok: true, ready: false, connected: false, tables: [],
      error: 'Не задана переменная POSTGRES_URL или DATABASE_URL.'
    });
  }

  try {
    if (req.method === 'POST') await db.query(SQL);

    const tables = await existingTables();
    return res.status(200).json({
      ok: true,
      connected: true,
      ready: TABLES.every(function (name) { return tables.indexOf(name) !== -1; }),
      tables: tables
    });
  } catch (err) {
    console.error('Ошибка настройки базы:', err.message);
    if (req.method === 'GET') {
      // Не удалось даже спросить — значит база недоступна, а не «нет таблиц».
      return res.status(200).json({
        ok: true, ready: false, connected: false, tables: [],
        error: 'База недоступна: ' + err.message
      });
    }
    return fail(res, 500, 'Не удалось создать таблицы: ' + err.message);
  }
};
