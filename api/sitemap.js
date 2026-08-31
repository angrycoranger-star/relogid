// Карта сайта. Динамическая: статические страницы плюс опубликованные посты.
const posts = require('./_lib/posts');

const STATIC = [
  { loc: '/', changefreq: 'monthly', priority: '1.0' },
  { loc: '/blog', changefreq: 'weekly', priority: '0.8' },
  { loc: '/contacts', changefreq: 'monthly', priority: '0.5' },
  { loc: '/privacy', changefreq: 'yearly', priority: '0.4' },
  { loc: '/terms', changefreq: 'yearly', priority: '0.4' },
  { loc: '/cookies', changefreq: 'yearly', priority: '0.3' },
  { loc: '/en', changefreq: 'monthly', priority: '0.9' },
  { loc: '/en/contacts', changefreq: 'monthly', priority: '0.5' },
  { loc: '/en/privacy', changefreq: 'yearly', priority: '0.4' },
  { loc: '/en/terms', changefreq: 'yearly', priority: '0.4' },
  { loc: '/en/cookies', changefreq: 'yearly', priority: '0.3' }
];

function url(loc, extra) {
  return '  <url>\n    <loc>https://relogid.com' + loc + '</loc>\n' + (extra || '') + '  </url>';
}

module.exports = async (req, res) => {
  const parts = STATIC.map(function (item) {
    return url(item.loc,
      '    <changefreq>' + item.changefreq + '</changefreq>\n' +
      '    <priority>' + item.priority + '</priority>\n');
  });

  try {
    const published = await posts.listPublished();
    published.forEach(function (post) {
      parts.push(url('/blog/' + encodeURIComponent(post.slug),
        '    <lastmod>' + new Date(post.published_at).toISOString().slice(0, 10) + '</lastmod>\n' +
        '    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n'));
    });
  } catch (err) {
    // База недоступна — отдаём хотя бы статическую часть, это лучше пустого ответа.
    console.error('Карта сайта без постов:', err.message);
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600, must-revalidate');
  res.end('<?xml version="1.0" encoding="UTF-8"?>\n' +
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
          parts.join('\n') + '\n</urlset>\n');
};
