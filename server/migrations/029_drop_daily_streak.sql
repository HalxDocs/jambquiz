-- Remove the separate daily-streak / streak-protection feature.
-- Friend streaks, consistency ranks and normal daily scoring are independent.
DROP TABLE IF EXISTS streak_protects;

-- A daily-streak quest duplicates the "take today's test" quest. Remove any
-- historical completions for it; coin rewards already paid are not clawed back.
DELETE FROM quests_completed WHERE quest_id = 'streak';
