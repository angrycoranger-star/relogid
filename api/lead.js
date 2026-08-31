// Приём заявок с лендинга и отправка их в Telegram.
// Токен и адрес чата берутся из переменных окружения Vercel:
//   TELEGRAM_BOT_TOKEN — токен от @BotFather
//   TELEGRAM_CHAT_ID   — id чата или группы, куда падают заявки
// В репозитории их быть не должно.

const telegram = require('./_lib/telegram');
const { createLimiter } = require('./_lib/ratelimit');
const { clientIp } = require('./_lib/http');

const LIMITS = {
  company: 200,
  contactName: 200,
  name: 200,
  email: 254,
  phone: 50,
  comment: 2000
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Заявка приходит с русской или с английской версии лендинга. Отвечаем
// на языке страницы, чтобы посетитель не получил ответ на чужом языке.
const MESSAGES = {
  ru: {
    badRequest: 'Некорректный запрос.',
    email: 'Укажите корректный email.',
    phone: 'Укажите телефон.',
    company: 'Укажите название компании.',
    contactName: 'Укажите контактное лицо.',
    employees: 'Укажите количество сотрудников.',
    name: 'Укажите имя.',
    tooMany: 'Слишком много заявок подряд. Попробуйте позже или напишите на hello@relogid.com.',
    unavailable: 'Форма временно недоступна.',
    failed: 'Не удалось отправить заявку.'
  },
  en: {
    badRequest: 'Malformed request.',
    email: 'Please enter a valid email address.',
    phone: 'Please enter a phone number.',
    company: 'Please enter the company name.',
    contactName: 'Please enter a contact person.',
    employees: 'Please enter the number of employees.',
    name: 'Please enter your name.',
    tooMany: 'Too many enquiries in a row. Try again later or write to hello@relogid.com.',
    unavailable: 'The form is temporarily unavailable.',
    failed: 'The enquiry could not be sent.'
  }
};

function langOf(body) {
  return body && body.lang === 'en' ? 'en' : 'ru';
}

const limiter = createLimiter({ windowMs: 10 * 60 * 1000, max: 5 });

function str(value, max) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

function validate(body) {
  const lang = langOf(body);
  const m = MESSAGES[lang];
  const type = body.type === 'person' ? 'person' : 'company';
  const email = str(body.email, LIMITS.email);
  const phone = str(body.phone, LIMITS.phone);
  const comment = str(body.comment, LIMITS.comment);

  if (!EMAIL_RE.test(email)) return { error: m.email };
  if (phone.length < 5) return { error: m.phone };

  if (type === 'company') {
    const company = str(body.company, LIMITS.company);
    const contactName = str(body.contactName, LIMITS.contactName);
    const employees = Number.parseInt(body.employees, 10);

    if (!company) return { error: m.company };
    if (!contactName) return { error: m.contactName };
    if (!Number.isFinite(employees) || employees < 1 || employees > 100000) {
      return { error: m.employees };
    }
    return { lead: { type, lang, company, contactName, email, phone, employees, comment } };
  }

  const name = str(body.name, LIMITS.name);
  const who = body.who === 'family' ? 'family' : 'alone';
  if (!name) return { error: m.name };

  return { lead: { type, lang, name, email, phone, who, comment } };
}

function buildMessage(lead) {
  const when = telegram.nicosiaTime();

  const lines = [];

  if (lead.type === 'company') {
    lines.push('<b>Новая заявка — компания</b>');
    lines.push('');
    lines.push(`Компания: ${telegram.escapeHtml(lead.company)}`);
    lines.push(`Контактное лицо: ${telegram.escapeHtml(lead.contactName)}`);
    lines.push(`Сотрудников к релокации: ${lead.employees}`);
  } else {
    lines.push('<b>Новая заявка — частное лицо</b>');
    lines.push('');
    lines.push(`Имя: ${telegram.escapeHtml(lead.name)}`);
    lines.push(`Кто едет: ${lead.who === 'family' ? 'с семьёй' : 'только заявитель'}`);
  }

  lines.push(`Email: ${telegram.escapeHtml(lead.email)}`);
  lines.push(`Телефон: ${telegram.escapeHtml(lead.phone)}`);

  if (lead.comment) {
    lines.push('');
    lines.push(`Комментарий: ${telegram.escapeHtml(lead.comment)}`);
  }

  if (lead.lang === 'en') {
    lines.push('');
    lines.push('Язык заявки: English — отвечать по-английски.');
  }

  lines.push('');
  lines.push(`<i>${telegram.escapeHtml(when)} · relogid.com</i>`);

  return lines.join('\n');
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const body = typeof req.body === 'string' ? safeParse(req.body) : (req.body || {});
  if (!body) return res.status(400).json({ ok: false, error: MESSAGES.ru.badRequest });

  const m = MESSAGES[langOf(body)];

  // Honeypot: поле скрыто от людей, его заполняют только боты.
  if (str(body.website, 100)) {
    return res.status(200).json({ ok: true });
  }

  const { limited, retryAfter } = limiter.check(clientIp(req));
  if (limited) {
    res.setHeader('Retry-After', String(retryAfter));
    return res.status(429).json({
      ok: false,
      error: m.tooMany
    });
  }

  const { lead, error } = validate(body);
  if (error) return res.status(400).json({ ok: false, error });

  if (!telegram.configured()) {
    console.error('TELEGRAM_BOT_TOKEN или TELEGRAM_CHAT_ID не заданы');
    return res.status(500).json({ ok: false, error: m.unavailable });
  }

  try {
    await telegram.send(buildMessage(lead));
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Не удалось отправить заявку:', err.message);
    return res.status(502).json({ ok: false, error: m.failed });
  }
};

function safeParse(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

module.exports.__test = { validate, buildMessage, hits: limiter.hits, MAX_PER_WINDOW: limiter.max };
