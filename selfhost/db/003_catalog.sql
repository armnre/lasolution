-- Catalogue moves from a bundled JSON file into PostgreSQL so the admin panel can edit it.
CREATE TABLE IF NOT EXISTS categories (
  slug        text PRIMARY KEY,
  name        text NOT NULL,
  descr       text NOT NULL DEFAULT '',
  families    jsonb NOT NULL DEFAULT '[]',
  parent      text NOT NULL DEFAULT '',
  sort        integer NOT NULL DEFAULT 0,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS brands (
  slug        text PRIMARY KEY,
  name        text NOT NULL UNIQUE,
  data        jsonb NOT NULL,
  sort        integer NOT NULL DEFAULT 0,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS series (
  ch          text PRIMARY KEY,
  data        jsonb NOT NULL,
  sort        integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id          bigserial PRIMARY KEY,
  slug        text NOT NULL UNIQUE,
  category    text NOT NULL,
  brand       text NOT NULL,
  status      text NOT NULL DEFAULT 'published' CHECK (status IN ('published','draft','hidden')),
  data        jsonb NOT NULL,
  sort        integer NOT NULL DEFAULT 0,
  source_url  text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS products_cat_idx ON products (category);
CREATE INDEX IF NOT EXISTS products_brand_idx ON products (brand);
CREATE INDEX IF NOT EXISTS products_status_idx ON products (status);
CREATE INDEX IF NOT EXISTS products_source_idx ON products (source_url);

CREATE TABLE IF NOT EXISTS scrape_jobs (
  id           bigserial PRIMARY KEY,
  url          text NOT NULL,
  mode         text NOT NULL DEFAULT 'auto' CHECK (mode IN ('auto','single','listing','sitemap')),
  status       text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','done','failed','cancelled')),
  options      jsonb NOT NULL DEFAULT '{}',
  found        integer NOT NULL DEFAULT 0,
  processed    integer NOT NULL DEFAULT 0,
  error        text,
  log          text NOT NULL DEFAULT '',
  created_at   timestamptz NOT NULL DEFAULT now(),
  started_at   timestamptz,
  finished_at  timestamptz
);
CREATE INDEX IF NOT EXISTS scrape_jobs_status_idx ON scrape_jobs (status, created_at);

CREATE TABLE IF NOT EXISTS scrape_items (
  id           bigserial PRIMARY KEY,
  job_id       bigint NOT NULL REFERENCES scrape_jobs(id) ON DELETE CASCADE,
  url          text NOT NULL,
  status       text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','imported','rejected','duplicate','failed')),
  data         jsonb NOT NULL DEFAULT '{}',
  error        text,
  product_slug text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (job_id, url)
);
CREATE INDEX IF NOT EXISTS scrape_items_job_idx ON scrape_items (job_id, status);

CREATE TABLE IF NOT EXISTS activity_log (
  id         bigserial PRIMARY KEY,
  at         timestamptz NOT NULL DEFAULT now(),
  actor      text NOT NULL,
  ip         text,
  action     text NOT NULL,
  entity     text NOT NULL DEFAULT '',
  entity_id  text NOT NULL DEFAULT '',
  detail     jsonb NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS activity_at_idx ON activity_log (at DESC);

CREATE TABLE IF NOT EXISTS settings (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
