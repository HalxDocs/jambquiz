-- 028: one shortened 10-minute test per student per day (trivia / weekday test).
CREATE TABLE IF NOT EXISTS trivia_completions (
  id         TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  day        DATE NOT NULL,                       -- WAT calendar day
  correct    INTEGER NOT NULL,
  total      INTEGER NOT NULL,
  questions  JSONB NOT NULL DEFAULT '[]',         -- public questions shown
  results    JSONB NOT NULL DEFAULT '[]',         -- per-question grading + key + explanation
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, day)
);
CREATE INDEX IF NOT EXISTS idx_trivia_completions_day ON trivia_completions (day);
