-- 022: student-set exam goal for the JAMB countdown + score-gap card.
ALTER TABLE students ADD COLUMN IF NOT EXISTS jamb_date TEXT;          -- 'YYYY-MM-DD'
ALTER TABLE students ADD COLUMN IF NOT EXISTS target_score INTEGER;    -- 0-400
