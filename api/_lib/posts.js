// Работа с постами: проверка данных, адреса и запросы к базе.
const db = require('./db');

const LIMITS = { title: 200, excerpt: 400, slug: 120, body: 60000 };

const TRANSLIT = {
  'а':'a','б':'b','в':'v','г':'g','д':'d','е':'e','ё':'e','ж':'zh','з':'z','и':'i','й':'i',
  'к':'k','л':'l','м':'m','н':'n','о':'o','п':'p','р':'r','с':'s','т':'t','у':'u','ф':'f',
  'х':'h','ц':'c','ч':'ch','ш':'sh','щ':'sch','ъ':'','ы':'y','ь':'','э':'e','ю':'yu','я':'ya'
};

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .split('')
    .map(function (ch) { return Object.prototype.hasOwnProperty.call(TRANSLIT, ch) ? TRANSLIT[ch] : ch; })
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, LIMITS.slug) || 'post';
}

function trim(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function validate(input) {
  const title = trim(input.title, LIMITS.title);
  if (!title) return { error: 'Укажите заголовок.' };

  const body = trim(input.body_md, LIMITS.body);
  if (!body) return { error: 'Текст поста не может быть пустым.' };

  const status = input.status === 'published' ? 'published' : 'draft';
  const slug = slugify(input.slug || title);

  return {
    post: {
      title: title,
      slug: slug,
      excerpt: trim(input.excerpt, LIMITS.excerpt),
      body_md: body,
      status: status
    }
  };
}

/* Уникальный адрес: при совпадении добавляем -2, -3 и так далее. */
async function uniqueSlug(slug, excludeId) {
  let candidate = slug;
  for (let n = 2; n < 100; n++) {
    const clash = await db.one(
      'SELECT id FROM posts WHERE slug = $1 AND ($2::int IS NULL OR id <> $2)',
      [candidate, excludeId || null]
    );
    if (!clash) return candidate;
    candidate = slug.slice(0, LIMITS.slug - 4) + '-' + n;
  }
  return slug + '-' + Date.now();
}

async function create(input) {
  const checked = validate(input);
  if (checked.error) return checked;

  const post = checked.post;
  post.slug = await uniqueSlug(post.slug, null);

  const row = await db.one(
    `INSERT INTO posts (slug, title, excerpt, body_md, status, published_at)
     VALUES ($1, $2, $3, $4, $5, CASE WHEN $5 = 'published' THEN now() ELSE NULL END)
     RETURNING *`,
    [post.slug, post.title, post.excerpt, post.body_md, post.status]
  );
  return { post: row };
}

async function update(id, input) {
  const checked = validate(input);
  if (checked.error) return checked;

  const post = checked.post;
  post.slug = await uniqueSlug(post.slug, id);

  const row = await db.one(
    `UPDATE posts SET
       slug = $2, title = $3, excerpt = $4, body_md = $5, status = $6,
       published_at = CASE
         WHEN $6 = 'published' AND published_at IS NULL THEN now()
         WHEN $6 = 'draft' THEN NULL
         ELSE published_at END,
       updated_at = now()
     WHERE id = $1
     RETURNING *`,
    [id, post.slug, post.title, post.excerpt, post.body_md, post.status]
  );
  if (!row) return { error: 'Пост не найден.' };
  return { post: row };
}

async function remove(id) {
  const row = await db.one('DELETE FROM posts WHERE id = $1 RETURNING id', [id]);
  return Boolean(row);
}

function listAll() {
  return db.query(
    `SELECT id, slug, title, excerpt, status, published_at, updated_at
     FROM posts ORDER BY COALESCE(published_at, updated_at) DESC`
  );
}

function listPublished() {
  return db.query(
    `SELECT slug, title, excerpt, published_at
     FROM posts WHERE status = 'published' AND published_at IS NOT NULL
     ORDER BY published_at DESC`
  );
}

function byId(id) {
  return db.one('SELECT * FROM posts WHERE id = $1', [id]);
}

function publishedBySlug(slug) {
  return db.one(
    `SELECT * FROM posts WHERE slug = $1 AND status = 'published' AND published_at IS NOT NULL`,
    [slug]
  );
}

module.exports = {
  slugify, validate, create, update, remove,
  listAll, listPublished, byId, publishedBySlug, LIMITS
};
