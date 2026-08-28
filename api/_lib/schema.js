// Схема блога. Единственный источник правды: этот же текст лежит
// в db/schema.sql для ручного применения, а тест сверяет их совпадение.
//
// Все команды идемпотентны (IF NOT EXISTS), поэтому применять можно
// сколько угодно раз — данные не пострадают.
const SQL = `CREATE TABLE IF NOT EXISTS posts (
  id            SERIAL PRIMARY KEY,
  slug          TEXT NOT NULL UNIQUE,
  title         TEXT NOT NULL,
  excerpt       TEXT NOT NULL DEFAULT '',
  body_md       TEXT NOT NULL DEFAULT '',
  status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  published_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS posts_public_idx ON posts (status, published_at DESC);

CREATE TABLE IF NOT EXISTS questions (
  id          SERIAL PRIMARY KEY,
  post_id     INTEGER REFERENCES posts (id) ON DELETE SET NULL,
  post_slug   TEXT,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  body        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'answered', 'archived')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS questions_inbox_idx ON questions (status, created_at DESC);`;

const TABLES = ['posts', 'questions'];

module.exports = { SQL, TABLES };
