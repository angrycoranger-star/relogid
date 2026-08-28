const auth = require('../_lib/auth');
const posts = require('../_lib/posts');
const { readBody, methodNotAllowed, fail } = require('../_lib/http');

module.exports = async (req, res) => {
  if (auth.denyUnauthorised(req, res)) return;

  const url = new URL(req.url, 'http://localhost');
  const id = Number.parseInt(url.searchParams.get('id'), 10);

  try {
    if (req.method === 'GET') {
      if (Number.isFinite(id)) {
        const post = await posts.byId(id);
        if (!post) return fail(res, 404, 'Пост не найден.');
        return res.status(200).json({ ok: true, post: post });
      }
      return res.status(200).json({ ok: true, posts: await posts.listAll() });
    }

    if (req.method === 'POST') {
      const body = await readBody(req);
      if (!body) return fail(res, 400, 'Некорректный запрос.');
      const result = await posts.create(body);
      if (result.error) return fail(res, 400, result.error);
      return res.status(201).json({ ok: true, post: result.post });
    }

    if (req.method === 'PATCH') {
      if (!Number.isFinite(id)) return fail(res, 400, 'Не указан пост.');
      const body = await readBody(req);
      if (!body) return fail(res, 400, 'Некорректный запрос.');
      const result = await posts.update(id, body);
      if (result.error) return fail(res, result.error === 'Пост не найден.' ? 404 : 400, result.error);
      return res.status(200).json({ ok: true, post: result.post });
    }

    if (req.method === 'DELETE') {
      if (!Number.isFinite(id)) return fail(res, 400, 'Не указан пост.');
      const removed = await posts.remove(id);
      if (!removed) return fail(res, 404, 'Пост не найден.');
      return res.status(200).json({ ok: true });
    }

    return methodNotAllowed(res, ['GET', 'POST', 'PATCH', 'DELETE']);
  } catch (err) {
    console.error('Ошибка в /api/admin/posts:', err.message);
    return fail(res, 500, 'Не удалось выполнить операцию.');
  }
};
