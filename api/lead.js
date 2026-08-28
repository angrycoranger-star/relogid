// Приём заявок с лендинга и отправка их в Telegram.
// Токен и адрес чата берутся из переменных окружения Vercel:
//   TELEGRAM_BOT_TOKEN — токен от @BotFather
//   TELEGRAM_CHAT_ID   — id чата или группы, куда падают заявки
// В репозитории их быть не должно.

const LIMITS = {
  company: 200,
  contactName: 200,
  name: 200,
  email: 254,
  phone: 50,
  comment: 2000
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Ограничение частоты. Состояние живёт в памяти инстанса функции, а инстансов
// у serverless может быть несколько и они периодически пересоздаются, — значит
// это не строгая гарантия, а заслон от простого флуда с одного адреса.
// Жёсткий лимит настраивается на уровне Vercel Firewall, а не здесь.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map();

function clientIp(req) {
  const forwarded = req.headers && req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded) return forwarded.split(',')[0].trim();
  if (Array.isArray(forwarded) && forwarded.length) return String(forwarded[0]).trim();
  return (req.socket && req.socket.remoteAddress) || 'unknown';
}

function rateLimited(ip, now = Date.now()) {
  for (const [key, entry] of hits) {
    if (entry.resetAt <= now) hits.delete(key);
  }

  const entry = hits.get(ip);
  if (!entry || entry.resetAt <= now) {
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return { limited: false };
  }

  entry.count += 1;
  if (entry.count > MAX_PER_WINDOW) {
    return { limited: true, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { limited: false };
}

function str(value, max) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function validate(body) {
  const type = body.type === 'person' ? 'person' : 'company';
  const email = str(body.email, LIMITS.email);
  const phone = str(body.phone, LIMITS.phone);
  const comment = str(body.comment, LIMITS.comment);

  if (!EMAIL_RE.test(email)) return { error: 'Укажите корректный email.' };
  if (phone.length < 5) return { error: 'Укажите телефон.' };

  if (type === 'company') {
    const company = str(body.company, LIMITS.company);
    const contactName = str(body.contactName, LIMITS.contactName);
    const employees = Number.parseInt(body.employees, 10);

    if (!company) return { error: 'Укажите название компании.' };
    if (!contactName) return { error: 'Укажите контактное лицо.' };
    if (!Number.isFinite(employees) || employees < 1 || employees > 100000) {
      return { error: 'Укажите количество сотрудников.' };
    }
    return { lead: { type, company, contactName, email, phone, employees, comment } };
  }

  const name = str(body.name, LIMITS.name);
  const who = body.who === 'family' ? 'family' : 'alone';
  if (!name) return { error: 'Укажите имя.' };

  return { lead: { type, name, email, phone, who, comment } };
}

function buildMessage(lead) {
  const when = new Date().toLocaleString('ru-RU', {
    timeZone: 'Asia/Nicosia',
    dateStyle: 'short',
    timeStyle: 'short'
  });

  const lines = [];

  if (lead.type === 'company') {
    lines.push('<b>Новая заявка — компания</b>');
    lines.push('');
    lines.push(`Компания: ${escapeHtml(lead.company)}`);
    lines.push(`Контактное лицо: ${escapeHtml(lead.contactName)}`);
    lines.push(`Сотрудников к релокации: ${lead.employees}`);
  } else {
    lines.push('<b>Новая заявка — частное лицо</b>');
    lines.push('');
    lines.push(`Имя: ${escapeHtml(lead.name)}`);
    lines.push(`Кто едет: ${lead.who === 'family' ? 'с семьёй' : 'только заявитель'}`);
  }

  lines.push(`Email: ${escapeHtml(lead.email)}`);
  lines.push(`Телефон: ${escapeHtml(lead.phone)}`);

  if (lead.comment) {
    lines.push('');
    lines.push(`Комментарий: ${escapeHtml(lead.comment)}`);
  }

  lines.push('');
  lines.push(`<i>${escapeHtml(when)} · relogid.com</i>`);

  return lines.join('\n');
}

async function sendToTelegram(text, token, chatId) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true
      }),
      signal: controller.signal
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.ok) {
      // description приходит от Telegram и полезен в логах Vercel
      throw new Error(`telegram ${response.status}: ${payload.description || 'unknown error'}`);
    }
  } finally {
    clearTimeout(timer);
  }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const body = typeof req.body === 'string' ? safeParse(req.body) : (req.body || {});
  if (!body) return res.status(400).json({ ok: false, error: 'Некорректный запрос.' });

  // Honeypot: поле скрыто от людей, его заполняют только боты.
  if (str(body.website, 100)) {
    return res.status(200).json({ ok: true });
  }

  const { limited, retryAfter } = rateLimited(clientIp(req));
  if (limited) {
    res.setHeader('Retry-After', String(retryAfter));
    return res.status(429).json({
      ok: false,
      error: 'Слишком много заявок подряд. Попробуйте позже или напишите на hello@relogid.com.'
    });
  }

  const { lead, error } = validate(body);
  if (error) return res.status(400).json({ ok: false, error });

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.error('TELEGRAM_BOT_TOKEN или TELEGRAM_CHAT_ID не заданы');
    return res.status(500).json({ ok: false, error: 'Форма временно недоступна.' });
  }

  try {
    await sendToTelegram(buildMessage(lead), token, chatId);
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Не удалось отправить заявку:', err.message);
    return res.status(502).json({ ok: false, error: 'Не удалось отправить заявку.' });
  }
};

function safeParse(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

module.exports.__test = { validate, buildMessage, escapeHtml, rateLimited, clientIp, hits, MAX_PER_WINDOW };
