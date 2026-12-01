-- 023: daily quests. One completion per student per WAT day per quest.
CREATE TABLE IF NOT EXISTS quests_completed (
  student_id TEXT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  day        TEXT NOT NULL,                 -- 'YYYY-MM-DD' WAT
  quest_id   TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, day, quest_id)
);
