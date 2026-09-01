// Общая обёртка страниц блога: та же шапка, футер и подключения,
// что и на статических страницах сайта.
const { escapeHtml } = require('./http');

function layout(options) {
  const title = escapeHtml(options.title);
  const description = escapeHtml(options.description || '');
  const canonical = 'https://relogid.com' + options.path;

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <link rel="canonical" href="${canonical}">
  <meta name="theme-color" content="#061E4C">
  <link rel="icon" href="/favicon.ico" sizes="32x32">
  <link rel="icon" href="/assets/favicon.svg?v=2" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">

  <meta property="og:type" content="${options.ogType || 'website'}">
  <meta property="og:site_name" content="Relogid">
  <meta property="og:locale" content="ru_RU">
  <meta property="og:url" content="${canonical}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="https://relogid.com/assets/og.png?v=2">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
${options.head || ''}
  <link rel="preload" href="/assets/fonts/manrope-var.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/styles.css?v=10">
</head>
<body>

  <header class="header">
    <div class="container header__inner">
      <a class="logo" href="/" aria-label="Relogid">
        <img class="logo__img" src="/assets/logo.svg?v=2" alt="Relogid"
             onload="this.classList.add('is-ready');this.nextElementSibling.remove()"
             onerror="this.remove()">
        <span class="logo__placeholder">Relogid</span>
      </a>
      <nav class="header__nav">
        <a href="/#how">Как мы работаем</a>
        <a href="/#services">Услуги</a>
        <a href="/blog">Блог</a>
      </nav>
      <a class="btn btn--primary btn--sm header__cta" href="/#form">Оставить заявку</a>
    </div>
  </header>

  <main>
${options.body}
  </main>

  <footer class="footer">
    <div class="container footer__inner">
      <div class="footer__brand">
        <span class="footer__logo">Relogid</span>
        <p class="footer__tagline">Релокация на Кипр для компаний и частных лиц.</p>
      </div>
      <div class="footer__contacts">
        <a href="mailto:hello@relogid.com">hello@relogid.com</a>
        <span>Larnaca, Cyprus</span>
      </div>
    </div>
    <div class="container footer__legal">
      <a href="/blog">Блог</a>
      <a href="/privacy">Политика конфиденциальности</a>
      <a href="/cookies">Файлы cookie</a>
      <a href="/terms">Условия использования</a>
      <a href="/contacts">Контакты и реквизиты</a>
    </div>
    <div class="container footer__bottom">
      <span>&copy; <span id="year">2026</span> Relogid</span>
    </div>
  </footer>

  <script defer src="/_vercel/insights/script.js"></script>
  <script src="/consent.js?v=1"></script>
  <script>
    var y = document.getElementById('year');
    if (y) y.textContent = String(new Date().getFullYear());
  </script>
${options.scripts || ''}
</body>
</html>`;
}

function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('ru-RU', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Nicosia'
  });
}

function sendHtml(res, status, html) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  // Свежесть важнее кэша: пост может быть отредактирован в любой момент.
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, must-revalidate');
  res.end(html);
}

module.exports = { layout, formatDate, sendHtml };
