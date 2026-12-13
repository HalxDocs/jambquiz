-- 030: daily quiz and Weekly CBT are separate once-per-day allowances.
-- Store the mode on sessions and score rows so either can be taken on the
-- same day without blocking the other.
ALTER TABLE quiz_sessions ADD COLUMN IF NOT EXISTS test_type TEXT NOT NULL DEFAULT 'weekly';
ALTER TABLE scores ADD COLUMN IF NOT EXISTS test_type TEXT NOT NULL DEFAULT 'weekly';

-- Historical shortened-test rows contain three questions per subject; full
-- tests contain the normal larger per-subject set.
UPDATE scores
SET test_type = CASE
  WHEN is_retake THEN 'retake'
  WHEN total = 3 THEN 'daily'
  ELSE 'weekly'
END;

UPDATE quiz_sessions
SET test_type = CASE
  WHEN is_retake THEN 'retake'
  ELSE test_type
END;
