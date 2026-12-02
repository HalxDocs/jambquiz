-- 027: friend streaks. A pair shares a streak when BOTH practise the same day.
CREATE TABLE IF NOT EXISTS friend_pairs (
  id         TEXT PRIMARY KEY,
  student_a  TEXT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  student_b  TEXT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (student_a <> student_b),
  UNIQUE (student_a, student_b)
);
CREATE INDEX IF NOT EXISTS idx_friend_pairs_a ON friend_pairs (student_a);
CREATE INDEX IF NOT EXISTS idx_friend_pairs_b ON friend_pairs (student_b);
