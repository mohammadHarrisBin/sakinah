-- Sakinah waitlist and partner enquiries.
-- All data stays in the site's own Cloudflare D1 database.

CREATE TABLE IF NOT EXISTS waitlist (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  area TEXT NOT NULL,
  location TEXT NOT NULL,
  day TEXT NOT NULL,
  start_time TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL,
  quoted_price_sgd INTEGER NOT NULL,
  price_range TEXT NOT NULL,
  price_other_sgd REAL,
  source TEXT NOT NULL DEFAULT 'website'
);

-- One place per email and slot. Joining again with the same slot updates the
-- answers instead of creating a duplicate.
CREATE UNIQUE INDEX IF NOT EXISTS waitlist_slot_unique
  ON waitlist (email, area, day, start_time, duration_minutes);

CREATE INDEX IF NOT EXISTS waitlist_created_at_idx
  ON waitlist (created_at);

CREATE TABLE IF NOT EXISTS partners (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL,
  area TEXT NOT NULL,
  space_details TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'website'
);

CREATE INDEX IF NOT EXISTS partners_created_at_idx
  ON partners (created_at);
