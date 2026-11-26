CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE IF NOT EXISTS inquiries (
  id            bigserial PRIMARY KEY,
  customer_name text NOT NULL,
  mobile        varchar(20) NOT NULL,
  request_type  text NOT NULL DEFAULT 'استعلام قیمت',
  source        text NOT NULL DEFAULT 'صفحه تماس',
  product       text,
  items         text,
  item_count    integer,
  priced_total  bigint,
  message       text,
  status        text NOT NULL DEFAULT 'جدید'
                CHECK (status IN ('جدید','در حال پیگیری','پاسخ داده شد','بسته شد')),
  admin_notes   text NOT NULL DEFAULT '',
  submitted_at  timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS inquiries_submitted_idx ON inquiries (submitted_at DESC);
CREATE INDEX IF NOT EXISTS inquiries_status_idx ON inquiries (status);

CREATE TABLE IF NOT EXISTS login_attempts (
  ip         text NOT NULL,
  at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS login_attempts_ip_idx ON login_attempts (ip, at);
