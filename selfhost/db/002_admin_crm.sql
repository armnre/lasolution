ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT 'عادی' CHECK (priority IN ('عادی','فوری'));
ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS follow_up_at date;
ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS quoted_amount bigint;
CREATE INDEX IF NOT EXISTS inquiries_mobile_idx ON inquiries (mobile);
CREATE INDEX IF NOT EXISTS inquiries_follow_idx ON inquiries (follow_up_at) WHERE follow_up_at IS NOT NULL;
