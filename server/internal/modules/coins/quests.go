package coins

import (
	"context"
	"time"

	"github.com/274lab/server/pkg/ids"
)

// Quest is a daily goal. Reward is coins. Completion is auto-detected.
type Quest struct {
	ID      string `json:"id"`
	Title   string `json:"title"`
	Desc    string `json:"desc"`
	Reward  int    `json:"reward"`
	Done    bool   `json:"done"`    // condition satisfied today
	Claimed bool   `json:"claimed"` // reward already taken today
}

var dailyQuests = []Quest{
	{ID: "quiz1", Title: "Answer a quiz", Desc: "Complete 1 test today", Reward: 15},
	{ID: "subjects2", Title: "Two subjects", Desc: "Submit 2 different subjects today", Reward: 20},
	{ID: "streak", Title: "Keep your streak", Desc: "Practise today", Reward: 10},
}

var watQuestZone = time.FixedZone("WAT", 3600)

func questDay(t time.Time) string { return t.In(watQuestZone).Format("2006-01-02") }

func (s *Service) questCondition(ctx context.Context, studentID, id, day string, dayStart, dayEnd time.Time) bool {
	switch id {
	case "quiz1":
		var n int
		_ = s.pool.QueryRow(ctx, `SELECT COUNT(*) FROM scores WHERE student_id=$1 AND is_retake=false AND date >= $2 AND date < $3`, studentID, dayStart, dayEnd).Scan(&n)
		return n >= 1
	case "subjects2":
		var n int
		_ = s.pool.QueryRow(ctx, `SELECT COUNT(DISTINCT subject) FROM scores WHERE student_id=$1 AND is_retake=false AND date >= $2 AND date < $3`, studentID, dayStart, dayEnd).Scan(&n)
		return n >= 2
	case "streak":
		var n int
		_ = s.pool.QueryRow(ctx, `SELECT COUNT(*) FROM scores WHERE student_id=$1 AND date >= $2 AND date < $3`, studentID, dayStart, dayEnd).Scan(&n)
		return n >= 1
	}
	return false
}

func watDayStartUTC(day string) (start, end time.Time) {
	d, err := time.ParseInLocation("2006-01-02", day, watQuestZone)
	if err != nil {
		return time.Time{}, time.Time{}
	}
	return d.UTC(), d.Add(24 * time.Hour).UTC()
}

// DailyQuests returns today's quests with done/claimed flags.
func (s *Service) DailyQuests(ctx context.Context, studentID string, now time.Time) ([]Quest, error) {
	day := questDay(now)
	start, end := watDayStartUTC(day)
	claimed := map[string]bool{}
	rows, err := s.pool.Query(ctx, `SELECT quest_id FROM quests_completed WHERE student_id=$1 AND day=$2`, studentID, day)
	if err == nil {
		for rows.Next() {
			var q string
			if err := rows.Scan(&q); err == nil {
				claimed[q] = true
			}
		}
		rows.Close()
	}
	out := make([]Quest, 0, len(dailyQuests))
	for _, q := range dailyQuests {
		q.Done = s.questCondition(ctx, studentID, q.ID, day, start, end)
		q.Claimed = claimed[q.ID]
		out = append(out, q)
	}
	return out, nil
}

// ClaimQuest verifies condition + not already claimed, marks done, rewards coins.
func (s *Service) ClaimQuest(ctx context.Context, studentID, questID string, now time.Time) (int, error) {
	var reward int = -1
	for _, q := range dailyQuests {
		if q.ID == questID {
			reward = q.Reward
			break
		}
	}
	if reward < 0 {
		return 0, ErrBadInput
	}
	day := questDay(now)
	start, end := watDayStartUTC(day)

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)

	// condition must hold
	// (re-check inside txn using a separate query on the pool is fine; scores are stable)
	if !s.questCondition(ctx, studentID, questID, day, start, end) {
		return 0, ErrBadInput
	}

	var coins int
	var uid string
	if err := tx.QueryRow(ctx, `SELECT coins, COALESCE(uid,'') FROM students WHERE id=$1 FOR UPDATE`, studentID).Scan(&coins, &uid); err != nil {
		return 0, ErrNotFound
	}
	// mark claimed; ON CONFLICT DO NOTHING then check rows affected
	ct, err := tx.Exec(ctx, `INSERT INTO quests_completed (student_id, day, quest_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, studentID, day, questID)
	if err != nil {
		return 0, err
	}
	if ct.RowsAffected() == 0 {
		return coins, ErrRateLimited // already claimed today
	}
	coins += reward
	if _, err := tx.Exec(ctx, `UPDATE students SET coins=$1, updated_at=now() WHERE id=$2`, coins, studentID); err != nil {
		return 0, err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO coin_ledger (id, student_id, uid, delta, reason, ref)
		VALUES ($1,$2,$3,$4,'quest',$5)`, ids.New(), studentID, uid, reward, questID); err != nil {
		return 0, err
	}
	if err := tx.Commit(ctx); err != nil {
		return 0, err
	}
	return coins, nil
}

// DailyXP breaks down today's XP: test completion + correct answers + claimed
// daily quests. Separate from coin rewards; nothing pays out. Returns total,
// quiz XP, quest XP.
func (s *Service) DailyXP(ctx context.Context, studentID string, now time.Time) (total, fromQuiz, fromQuests int, err error) {
	day := questDay(now)
	start, end := watDayStartUTC(day)

	var attempted bool
	var correct int
	if err := s.pool.QueryRow(ctx, `SELECT
		EXISTS(SELECT 1 FROM scores WHERE student_id=$1 AND is_retake=false AND date >= $2 AND date < $3),
		COALESCE((SELECT SUM(correct) FROM scores WHERE student_id=$1 AND is_retake=false AND date >= $2 AND date < $3),0)`,
		studentID, start, end).Scan(&attempted, &correct); err != nil {
		return 0, 0, 0, err
	}
	if attempted {
		fromQuiz += 10 // completing today's test
	}
	fromQuiz += correct // one XP per correct answer

	var claimed int
	if err := s.pool.QueryRow(ctx, `SELECT COUNT(*) FROM quests_completed WHERE student_id=$1 AND day=$2`, studentID, day).Scan(&claimed); err != nil {
		return 0, 0, 0, err
	}
	fromQuests = claimed * 15

	total = fromQuiz + fromQuests
	return total, fromQuiz, fromQuests, nil
}
