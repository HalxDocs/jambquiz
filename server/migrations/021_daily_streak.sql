-- 021: daily streak protection. A student can spend coins to protect a missed
-- day so the streak survives; protected days count as active.
CREATE TABLE IF NOT EXISTS streak_protects (
  student_id TEXT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  day        TEXT NOT NULL,                 -- 'YYYY-MM-DD' in WAT (UTC+1)
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, day)
);
