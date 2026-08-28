-- Схема блога. Выполните один раз на боевой базе:
--   psql "$POSTGRES_URL" -f db/schema.sql

CREATE TABLE IF NOT EXISTS posts (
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

-- Вопросы посетителей. На сайте не публикуются: это канал обращений,
-- поэтому здесь лежат персональные данные и срок хранения ограничен.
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

CREATE INDEX IF NOT EXISTS questions_inbox_idx ON questions (status, created_at DESC);
