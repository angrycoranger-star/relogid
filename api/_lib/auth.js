// Авторизация админа. Пароль лежит в переменной окружения, в браузер
// не попадает; сессия — подписанная кука, читать её содержимое клиенту
// не нужно, поэтому она HttpOnly.
const crypto = require('crypto');

const COOKIE = 'relogid_admin';
const TTL_MS = 7 * 24 * 60 * 60 * 1000;

function secret() {
  var value = process.env.SESSION_SECRET || '';
  return value.length >= 16 ? value : '';
}

function configured() {
  return Boolean((process.env.ADMIN_PASSWORD || '').length >= 8 && secret());
}

// Сравнение постоянного времени: обычное === выдаёт длину общего префикса
// по времени ответа и позволяет подбирать пароль посимвольно.
function sameSecret(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) {
    // Всё равно считаем хэш, чтобы не отличать «неверная длина» по времени.
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function checkPassword(candidate) {
  if (!configured()) return false;
  return sameSecret(candidate || '', process.env.ADMIN_PASSWORD);
}

function sign(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const mac = crypto.createHmac('sha256', secret()).update(data).digest('base64url');
  return data + '.' + mac;
}

function verify(token) {
  if (!token || !secret()) return null;
  const parts = String(token).split('.');
  if (parts.length !== 2) return null;

  const expected = crypto.createHmac('sha256', secret()).update(parts[0]).digest('base64url');
  if (!sameSecret(parts[1], expected)) return null;

  try {
    const payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    if (!payload || typeof payload.exp !== 'number' || payload.exp < Date.now()) return null;
    return payload;
  } catch (err) {
    return null;
  }
}

function readCookie(req, name) {
  const header = (req.headers && req.headers.cookie) || '';
  const found = header.split(';').map(function (p) { return p.trim(); })
    .find(function (p) { return p.indexOf(name + '=') === 0; });
  return found ? decodeURIComponent(found.slice(name.length + 1)) : '';
}

function sessionCookie(token, maxAgeSeconds) {
  return [
    COOKIE + '=' + encodeURIComponent(token),
    'Path=/',
    'HttpOnly',
    'Secure',
    'SameSite=Lax',
    'Max-Age=' + maxAgeSeconds
  ].join('; ');
}

function issue(res) {
  res.setHeader('Set-Cookie', sessionCookie(sign({ exp: Date.now() + TTL_MS }), TTL_MS / 1000));
}

function clear(res) {
  res.setHeader('Set-Cookie', sessionCookie('', 0));
}

function isAuthorised(req) {
  return verify(readCookie(req, COOKIE)) !== null;
}

// Возвращает true, если запрос отклонён — вызывающий код просто выходит.
function denyUnauthorised(req, res) {
  if (isAuthorised(req)) return false;
  res.status(401).json({ ok: false, error: 'Требуется вход.' });
  return true;
}

/* Лимит попыток входа: защита от перебора пароля. */
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX = 8;
const attempts = new Map();

function loginBlocked(ip, now) {
  now = now || Date.now();
  for (const [key, item] of attempts) {
    if (item.resetAt <= now) attempts.delete(key);
  }
  const item = attempts.get(ip);
  if (!item || item.resetAt <= now) return false;
  return item.count >= LOGIN_MAX;
}

function noteFailure(ip, now) {
  now = now || Date.now();
  const item = attempts.get(ip);
  if (!item || item.resetAt <= now) attempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  else item.count += 1;
}

function noteSuccess(ip) {
  attempts.delete(ip);
}

module.exports = {
  COOKIE, configured, checkPassword, issue, clear, isAuthorised, denyUnauthorised,
  loginBlocked, noteFailure, noteSuccess,
  __test: { sign, verify, sameSecret, attempts, LOGIN_MAX }
};
