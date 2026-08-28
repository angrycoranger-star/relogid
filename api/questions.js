// Вопрос со страницы поста. На сайте вопросы не публикуются: это канал
// обращений, поэтому запись уходит в базу и уведомлением в Telegram.
const db = require('./_lib/db');
const telegram = require('./_lib/telegram');
const { createLimiter } = require('./_lib/ratelimit');
const { readBody, clientIp, methodNotAllowed, fail } = require('./_lib/http');

const LIMITS = { name: 200, email: 254, body: 4000, slug: 120 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const limiter = createLimiter({ windowMs: 10 * 60 * 1000, max: 5 });

function trim(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);

  const body = await readBody(req);
  if (!body) return fail(res, 400, 'Некорректный запрос.');

  // Honeypot: поле скрыто от людей, его заполняют только боты.
  if (trim(body.website, 100)) return res.status(200).json({ ok: true });

  const gate = limiter.check(clientIp(req));
  if (gate.limited) {
    res.setHeader('Retry-After', String(gate.retryAfter));
    return fail(res, 429, 'Слишком много вопросов подряд. Попробуйте позже или напишите на hello@relogid.com.');
  }

  const name = trim(body.name, LIMITS.name);
  const email = trim(body.email, LIMITS.email);
  const text = trim(body.body, LIMITS.body);
  const slug = trim(body.slug, LIMITS.slug);

  if (!name) return fail(res, 400, 'Укажите имя.');
  if (!EMAIL_RE.test(email)) return fail(res, 400, 'Укажите корректный email.');
  if (text.length < 5) return fail(res, 400, 'Напишите вопрос подробнее.');

  try {
    const post = slug ? await db.one('SELECT id, title FROM posts WHERE slug = $1', [slug]) : null;

    await db.query(
      `INSERT INTO questions (post_id, post_slug, name, email, body)
       VALUES ($1, $2, $3, $4, $5)`,
      [post ? post.id : null, slug || null, name, email, text]
    );

    if (telegram.configured()) {
      const e = telegram.escapeHtml;
      const lines = [
        '<b>Вопрос из блога</b>',
        '',
        'Имя: ' + e(name),
        'Email: ' + e(email)
      ];
      if (post) lines.push('Пост: ' + e(post.title));
      lines.push('', e(text), '', '<i>' + e(telegram.nicosiaTime()) + ' · relogid.com</i>');

      // Вопрос уже сохранён; сбой уведомления не должен терять обращение.
      await telegram.send(lines.join('\n')).catch(function (err) {
        console.error('Вопрос сохранён, но уведомление не ушло:', err.message);
      });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Не удалось сохранить вопрос:', err.message);
    return fail(res, 500, 'Не удалось отправить вопрос.');
  }
};
