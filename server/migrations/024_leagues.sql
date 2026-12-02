-- 024: persisted weekly league snapshot + payout idempotency.
CREATE TABLE IF NOT EXISTS leagues (
  student_id TEXT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  week       TEXT NOT NULL,                 -- ISO week '2026-W48'
  tier       TEXT NOT NULL DEFAULT 'Bronze',
  rank       INTEGER NOT NULL DEFAULT 0,
  xp         INTEGER NOT NULL DEFAULT 0,
  rewarded   BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, week)
);
