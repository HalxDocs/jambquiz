-- 026: school / teacher bulk licence (record + seats; no payment wired).
CREATE TABLE IF NOT EXISTS school_licenses (
  id         TEXT PRIMARY KEY,
  teacher_id TEXT NOT NULL REFERENCES teachers (id) ON DELETE CASCADE,
  school     TEXT NOT NULL DEFAULT '',
  seats      INTEGER NOT NULL DEFAULT 0,        -- total seats granted
  used_seats INTEGER NOT NULL DEFAULT 0,        -- manually tracked
  term       TEXT NOT NULL DEFAULT '',          -- e.g. '2026/2027 first term'
  active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_school_licenses_teacher ON school_licenses (teacher_id);
