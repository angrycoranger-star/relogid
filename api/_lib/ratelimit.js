// Ограничение частоты запросов. Состояние живёт в памяти инстанса функции,
// а инстансов у serverless может быть несколько и они периодически
// пересоздаются, — значит это заслон от простого флуда, а не строгая
// гарантия. Жёсткий лимит настраивается на уровне Vercel Firewall.

function createLimiter(options) {
  const windowMs = options.windowMs;
  const max = options.max;
  const hits = new Map();

  function check(key, now) {
    now = now || Date.now();

    for (const [id, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(id);
    }

    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return { limited: false };
    }

    entry.count += 1;
    if (entry.count > max) {
      return { limited: true, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
    }
    return { limited: false };
  }

  return { check: check, hits: hits, max: max };
}

module.exports = { createLimiter };
