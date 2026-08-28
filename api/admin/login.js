const auth = require('../_lib/auth');
const { readBody, clientIp, methodNotAllowed, fail } = require('../_lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);

  if (!auth.configured()) {
    console.error('ADMIN_PASSWORD или SESSION_SECRET не заданы либо слишком короткие');
    return fail(res, 500, 'Админка не настроена.');
  }

  const ip = clientIp(req);
  if (auth.loginBlocked(ip)) {
    res.setHeader('Retry-After', '900');
    return fail(res, 429, 'Слишком много попыток входа. Попробуйте через 15 минут.');
  }

  const body = await readBody(req);
  if (!body) return fail(res, 400, 'Некорректный запрос.');

  if (!auth.checkPassword(body.password)) {
    auth.noteFailure(ip);
    // Одна и та же формулировка на любой отказ: не подсказываем, что именно неверно.
    return fail(res, 401, 'Неверный пароль.');
  }

  auth.noteSuccess(ip);
  auth.issue(res);
  return res.status(200).json({ ok: true });
};
