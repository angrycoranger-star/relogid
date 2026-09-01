// Отдельный пост: /blog/<адрес>
const posts = require('../_lib/posts');
const { layout, formatDate, sendHtml } = require('../_lib/layout');
const { escapeHtml } = require('../_lib/http');
const markdown = require('../_lib/markdown');

function notFound(res) {
  return sendHtml(res, 404, layout({
    title: 'Пост не найден — Relogid',
    path: '/blog',
    head: '  <meta name="robots" content="noindex, follow">\n',
    body: `      <section class="legal">
        <div class="container container--narrow">
          <p class="eyebrow">404</p>
          <h1 class="legal__title">Такого поста нет</h1>
          <p class="legal__lead">Возможно, он ещё не опубликован или адрес набран с опечаткой.</p>
          <p><a href="/blog">Вернуться к списку статей</a></p>
        </div>
      </section>`
  }));
}

module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return sendHtml(res, 405, '<h1>Method not allowed</h1>');
  }

  const url = new URL(req.url, 'http://localhost');
  const slug = (url.searchParams.get('slug') || '').trim();
  if (!slug) return notFound(res);

  let post = null;
  try {
    post = await posts.publishedBySlug(slug);
  } catch (err) {
    console.error('Не удалось получить пост:', err.message);
    return sendHtml(res, 500, layout({
      title: 'Пост временно недоступен — Relogid',
      path: '/blog/' + slug,
      body: `      <section class="legal"><div class="container container--narrow">
        <h1 class="legal__title">Пост временно недоступен</h1>
        <p class="legal__lead">Попробуйте зайти чуть позже.</p>
      </div></section>`
    }));
  }

  if (!post) return notFound(res);

  const published = formatDate(post.published_at);
  // Две разметки: сама статья и хлебные крошки. Вторая нужна, чтобы в выдаче
  // вместо голого адреса показывался путь «Relogid → Блог → заголовок».
  const jsonLd = JSON.stringify([{
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Relogid', item: 'https://relogid.com/' },
      { '@type': 'ListItem', position: 2, name: 'Блог', item: 'https://relogid.com/blog' },
      { '@type': 'ListItem', position: 3, name: post.title }
    ]
  }, {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt || undefined,
    datePublished: post.published_at,
    dateModified: post.updated_at,
    inLanguage: 'ru',
    mainEntityOfPage: 'https://relogid.com/blog/' + post.slug,
    author: { '@type': 'Organization', name: 'Relogid' },
    publisher: {
      '@type': 'Organization',
      name: 'Relogid',
      logo: { '@type': 'ImageObject', url: 'https://relogid.com/assets/logo.svg?v=2' }
    }
  }]).replace(/</g, '\\u003c');

  const body = `      <article class="post">
        <div class="container container--narrow">
          <p class="post__back"><a href="/blog">← Все статьи</a></p>
          <p class="post__date">${escapeHtml(published)}</p>
          <h1 class="post__title">${escapeHtml(post.title)}</h1>
          ${post.excerpt ? `<p class="post__lead">${escapeHtml(post.excerpt)}</p>` : ''}
          <div class="post__body">
${markdown.render(post.body_md)}
          </div>
        </div>
      </article>

      <section class="ask" id="ask">
        <div class="container container--narrow">
          <h2 class="ask__title">Остался вопрос по теме?</h2>
          <p class="ask__lead">Напишите — ответим лично на почту. Вопросы на сайте
          не публикуются.</p>
          <form class="ask__form" id="ask-form" novalidate>
            <input type="hidden" name="slug" value="${escapeHtml(post.slug)}">
            <div class="honeypot" aria-hidden="true">
              <label>Website <input type="text" name="website" tabindex="-1" autocomplete="off"></label>
            </div>
            <label class="field">
              <span class="field__label">Имя</span>
              <input type="text" name="name" autocomplete="name" required>
            </label>
            <label class="field">
              <span class="field__label">Email</span>
              <input type="email" name="email" autocomplete="email" required>
            </label>
            <label class="field field--full">
              <span class="field__label">Вопрос</span>
              <textarea name="body" rows="4" required></textarea>
            </label>
            <button class="btn btn--primary" type="submit">Отправить вопрос</button>
            <p class="form__note" id="ask-note" role="status" aria-live="polite"></p>
          </form>
        </div>
      </section>`;

  return sendHtml(res, 200, layout({
    title: escapeHtml(post.title) + ' — Relogid',
    description: post.excerpt || post.title,
    path: '/blog/' + post.slug,
    ogType: 'article',
    head: '  <script type="application/ld+json">' + jsonLd + '</script>\n',
    body: body,
    scripts: '  <script src="/ask.js?v=1"></script>'
  }));
};
