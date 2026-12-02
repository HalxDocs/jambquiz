package coins

import (
	"context"
	"time"

	"github.com/274lab/server/pkg/ids"
)

// sharedStreak counts consecutive days BOTH a and b are active (practised).
func sharedStreak(aActive, bActive map[string]bool, today string) int {
	cur := 0
	d := today
	if !(aActive[today] && bActive[today]) {
		d = prevDay(today)
	}
	for aActive[d] && bActive[d] {
		cur++
		d = prevDay(d)
	}
	return cur
}

// FriendStreak is a paired shared-streak snapshot.
type FriendStreak struct {
	FriendID  string `json:"friendId"`
	Shared    int    `json:"sharedStreak"`
	BothToday bool   `json:"bothToday"`
	YouToday  bool   `json:"youToday"`
	ThemToday bool   `json:"themToday"`
}

func (s *Service) activeDays(ctx context.Context, studentID string) map[string]bool {
	out := map[string]bool{}
	rows, err := s.pool.Query(ctx, `SELECT DISTINCT date FROM scores WHERE student_id=$1 AND date IS NOT NULL`, studentID)
	if err != nil {
		return out
	}
	defer rows.Close()
	for rows.Next() {
		var t time.Time
		if err := rows.Scan(&t); err == nil {
			out[dayKeyWAT(t)] = true
		}
	}
	return out
}

// PairFriend creates a mutual pair (idempotent, order-normalized).
func (s *Service) PairFriend(ctx context.Context, studentID, friendID string) error {
	if studentID == "" || friendID == "" || studentID == friendID {
		return ErrBadInput
	}
	a, b := studentID, friendID
	if b < a {
		a, b = b, a
	}
	// verify friend exists
	var exists bool
	_ = s.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM students WHERE id=$1)`, friendID).Scan(&exists)
	if !exists {
		return ErrNotFound
	}
	_, err := s.pool.Exec(ctx, `INSERT INTO friend_pairs (id, student_a, student_b) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, ids.New(), a, b)
	return err
}

// FriendStreaks returns shared-streak for every paired friend.
func (s *Service) FriendStreaks(ctx context.Context, studentID string, now time.Time) ([]FriendStreak, error) {
	rows, err := s.pool.Query(ctx, `SELECT student_a, student_b FROM friend_pairs WHERE student_a=$1 OR student_b=$1`, studentID)
	if err != nil {
		return nil, err
	}
	friends := []string{}
	for rows.Next() {
		var a, b string
		if err := rows.Scan(&a, &b); err == nil {
			if a == studentID {
				friends = append(friends, b)
			} else {
				friends = append(friends, a)
			}
		}
	}
	rows.Close()

	today := dayKeyWAT(now)
	me := s.activeDays(ctx, studentID)
	out := make([]FriendStreak, 0, len(friends))
	for _, f := range friends {
		them := s.activeDays(ctx, f)
		shared := sharedStreak(me, them, today)
		out = append(out, FriendStreak{
			FriendID:  f,
			Shared:    shared,
			BothToday: me[today] && them[today],
			YouToday:  me[today],
			ThemToday: them[today],
		})
	}
	return out, nil
}
