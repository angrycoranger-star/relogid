const auth = require('../_lib/auth');
const db = require('../_lib/db');
const { readBody, methodNotAllowed, fail } = require('../_lib/http');

const STATUSES = ['new', 'answered', 'archived'];

module.exports = async (req, res) => {
  if (auth.denyUnauthorised(req, res)) return;

  const url = new URL(req.url, 'http://localhost');
  const id = Number.parseInt(url.searchParams.get('id'), 10);

  try {
    if (req.method === 'GET') {
      const rows = await db.query(
        `SELECT q.id, q.name, q.email, q.body, q.status, q.created_at,
                q.post_slug, p.title AS post_title
         FROM questions q
         LEFT JOIN posts p ON p.id = q.post_id
         ORDER BY q.created_at DESC
         LIMIT 500`
      );
      return res.status(200).json({ ok: true, questions: rows });
    }

    if (req.method === 'PATCH') {
      if (!Number.isFinite(id)) return fail(res, 400, 'Не указан вопрос.');
      const body = await readBody(req);
      if (!body || STATUSES.indexOf(body.status) === -1) return fail(res, 400, 'Некорректный статус.');
      const row = await db.one(
        'UPDATE questions SET status = $2 WHERE id = $1 RETURNING id, status',
        [id, body.status]
      );
      if (!row) return fail(res, 404, 'Вопрос не найден.');
      return res.status(200).json({ ok: true, question: row });
    }

    // Удаление нужно не только для порядка: по GDPR человек вправе
    // потребовать удалить своё обращение.
    if (req.method === 'DELETE') {
      if (!Number.isFinite(id)) return fail(res, 400, 'Не указан вопрос.');
      const row = await db.one('DELETE FROM questions WHERE id = $1 RETURNING id', [id]);
      if (!row) return fail(res, 404, 'Вопрос не найден.');
      return res.status(200).json({ ok: true });
    }

    return methodNotAllowed(res, ['GET', 'PATCH', 'DELETE']);
  } catch (err) {
    console.error('Ошибка в /api/admin/questions:', err.message);
    return fail(res, 500, 'Не удалось выполнить операцию.');
  }
};
