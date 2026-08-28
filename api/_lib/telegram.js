// Отправка уведомлений в Telegram. Токен и адрес чата читаются из окружения
// и в клиентский код не попадают.

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function configured() {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
}

async function send(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) throw new Error('TELEGRAM_BOT_TOKEN или TELEGRAM_CHAT_ID не заданы');

  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, 10000);

  try {
    const response = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: text,
        parse_mode: 'HTML',
        disable_web_page_preview: true
      }),
      signal: controller.signal
    });

    const payload = await response.json().catch(function () { return {}; });
    if (!response.ok || !payload.ok) {
      throw new Error('telegram ' + response.status + ': ' + (payload.description || 'unknown error'));
    }
  } finally {
    clearTimeout(timer);
  }
}

function nicosiaTime() {
  return new Date().toLocaleString('ru-RU', {
    timeZone: 'Asia/Nicosia', dateStyle: 'short', timeStyle: 'short'
  });
}

module.exports = { send, configured, escapeHtml, nicosiaTime };
