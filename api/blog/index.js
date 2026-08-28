// Список постов: /blog
const posts = require('../_lib/posts');
const { layout, formatDate, sendHtml } = require('../_lib/layout');
const { escapeHtml } = require('../_lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return sendHtml(res, 405, '<h1>Method not allowed</h1>');
  }

  let rows = [];
  try {
    rows = await posts.listPublished();
  } catch (err) {
    console.error('Не удалось получить список постов:', err.message);
    return sendHtml(res, 500, layout({
      title: 'Блог временно недоступен — Relogid',
      path: '/blog',
      body: `      <section class="legal">
        <div class="container container--narrow">
          <h1 class="legal__title">Блог временно недоступен</h1>
          <p class="legal__lead">Мы уже разбираемся. Попробуйте зайти чуть позже
          или напишите на <a href="mailto:hello@relogid.com">hello@relogid.com</a>.</p>
        </div>
      </section>`
    }));
  }

  const items = rows.length
    ? rows.map(function (post) {
        return `          <li class="postcard">
            <p class="postcard__date">${escapeHtml(formatDate(post.published_at))}</p>
            <h2 class="postcard__title">
              <a href="/blog/${encodeURIComponent(post.slug)}">${escapeHtml(post.title)}</a>
            </h2>
            ${post.excerpt ? `<p class="postcard__excerpt">${escapeHtml(post.excerpt)}</p>` : ''}
          </li>`;
      }).join('\n')
    : `          <li class="postcard">
            <p class="postcard__excerpt">Пока здесь пусто. Первые материалы появятся скоро.</p>
          </li>`;

  const body = `      <section class="blog">
        <div class="container container--narrow">
          <p class="eyebrow">Блог</p>
          <h1 class="blog__title">О релокации на Кипр — по существу</h1>
          <p class="blog__lead">Разбираем процедуры, сроки и подводные камни переезда:
          то, что обычно приходится выяснять по частям у разных людей.</p>
          <ul class="postlist">
${items}
          </ul>
        </div>
      </section>`;

  return sendHtml(res, 200, layout({
    title: 'Блог о релокации на Кипр — Relogid',
    description: 'Статьи о переезде на Кипр: процедуры, сроки, документы и практика сопровождения.',
    path: '/blog',
    body: body
  }));
};
