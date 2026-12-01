package coins

import (
	"context"
	"sort"
	"time"

	"github.com/274lab/server/pkg/ids"
	"github.com/jackc/pgx/v5"
)

// CoinsOnProtect is what it costs to protect a missed day with coins.
const CoinsOnProtect = 50

// protectWindowDays limits how far back a missed day can be protected.
const protectWindowDays = 7

var watZone = time.FixedZone("WAT", 3600)

const dayLayout = "2006-01-02"

// dayKeyWAT returns the WAT calendar day key 'YYYY-MM-DD' for t.
func dayKeyWAT(t time.Time) string { return t.In(watZone).Format(dayLayout) }

func prevDay(key string) string {
	d, err := time.ParseInLocation(dayLayout, key, watZone)
	if err != nil {
		return key
	}
	return d.AddDate(0, 0, -1).Format(dayLayout)
}

func nextDay(key string) string {
	d, err := time.ParseInLocation(dayLayout, key, watZone)
	if err != nil {
		return key
	}
	return d.AddDate(0, 0, 1).Format(dayLayout)
}

// active reports whether a day counts: practised or protected.
func active(day string, practiced, protected map[string]bool) bool {
	return practiced[day] || protected[day]
}

// computeStreak returns current + longest consecutive-day runs over the union
// of practiced and protected days. `today` is a WAT day key. If today is not
// yet active, the current streak is counted up to yesterday (streak at risk
// but not yet broken).
func computeStreak(practiced, protected map[string]bool, today string) (current, longest int, practicedToday bool) {
	practicedToday = practiced[today]

	// current
	d := today
	if !active(today, practiced, protected) {
		d = prevDay(today)
	}
	for active(d, practiced, protected) {
		current++
		d = prevDay(d)
	}

	// longest: collect sorted unique active days, find longest run
	days := map[string]bool{}
	for k := range practiced {
		days[k] = true
	}
	for k := range protected {
		days[k] = true
	}
	keys := make([]string, 0, len(days))
	for k := range days {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	run := 0
	for i, k := range keys {
		if i == 0 || nextDay(keys[i-1]) != k {
			run = 1
		} else {
			run++
		}
		if run > longest {
			longest = run
		}
	}
	if current > longest {
		longest = current
	}
	return current, longest, practicedToday
}

// chooseProtectDay picks the most recent missed day in the protect window that,
// if protected, would restore or extend the streak. Returns "" if none.
func chooseProtectDay(practiced, protected map[string]bool, today string) string {
	d := prevDay(today)
	for i := 0; i < protectWindowDays; i++ {
		if !active(d, practiced, protected) {
			// only protect if there is an active day before it to reconnect to
			if active(prevDay(d), practiced, protected) {
				return d
			}
		}
		d = prevDay(d)
	}
	return ""
}

// Streak is the public daily-streak snapshot.
type Streak struct {
	Current        int  `json:"current"`
	Longest        int  `json:"longest"`
	PracticedToday bool `json:"practicedToday"`
	AtRisk         bool `json:"atRisk"`
	ProtectCost    int  `json:"protectCost"`
	CanProtect     bool `json:"canProtect"`
	Coins          int  `json:"coins"`
}

func (s *Service) practicedDays(ctx context.Context, studentID string) (map[string]bool, error) {
	rows, err := s.pool.Query(ctx, `SELECT DISTINCT date FROM scores WHERE student_id=$1 AND date IS NOT NULL`, studentID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := map[string]bool{}
	for rows.Next() {
		var t time.Time
		if err := rows.Scan(&t); err != nil {
			continue
		}
		out[dayKeyWAT(t)] = true
	}
	return out, nil
}

func (s *Service) protectedDays(ctx context.Context, studentID string) (map[string]bool, error) {
	rows, err := s.pool.Query(ctx, `SELECT day FROM streak_protects WHERE student_id=$1`, studentID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := map[string]bool{}
	for rows.Next() {
		var d string
		if err := rows.Scan(&d); err == nil {
			out[d] = true
		}
	}
	return out, nil
}

// DailyStreak computes the student's daily streak snapshot.
func (s *Service) DailyStreak(ctx context.Context, studentID string, now time.Time) (Streak, error) {
	practiced, err := s.practicedDays(ctx, studentID)
	if err != nil {
		return Streak{}, err
	}
	protected, err := s.protectedDays(ctx, studentID)
	if err != nil {
		return Streak{}, err
	}
	var coins int
	if err := s.pool.QueryRow(ctx, `SELECT coins FROM students WHERE id=$1`, studentID).Scan(&coins); err != nil {
		return Streak{}, err
	}
	today := dayKeyWAT(now)
	cur, longest, practicedToday := computeStreak(practiced, protected, today)
	canProtect := chooseProtectDay(practiced, protected, today) != "" && coins >= CoinsOnProtect
	return Streak{
		Current:        cur,
		Longest:        longest,
		PracticedToday: practicedToday,
		AtRisk:         !practicedToday && cur > 0,
		ProtectCost:    CoinsOnProtect,
		CanProtect:     canProtect,
		Coins:          coins,
	}, nil
}

// ProtectDay spends CoinsOnProtect to protect a missed day (server-chosen).
func (s *Service) ProtectDay(ctx context.Context, studentID string, now time.Time) (Streak, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return Streak{}, err
	}
	defer tx.Rollback(ctx)

	var coins int
	var uid string
	if err := tx.QueryRow(ctx, `SELECT coins, COALESCE(uid,'') FROM students WHERE id=$1 FOR UPDATE`, studentID).Scan(&coins, &uid); err != nil {
		return Streak{}, ErrNotFound
	}
	if coins < CoinsOnProtect {
		return Streak{}, ErrNoCoins
	}

	// build practiced/protected inside txn
	practiced, protected, err := loadDaysTx(ctx, tx, studentID)
	if err != nil {
		return Streak{}, err
	}
	today := dayKeyWAT(now)
	day := chooseProtectDay(practiced, protected, today)
	if day == "" {
		return Streak{}, ErrBadInput
	}

	if _, err := tx.Exec(ctx, `UPDATE students SET coins=$1, updated_at=now() WHERE id=$2`, coins-CoinsOnProtect, studentID); err != nil {
		return Streak{}, err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO streak_protects (student_id, day) VALUES ($1,$2) ON CONFLICT DO NOTHING`, studentID, day); err != nil {
		return Streak{}, err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO coin_ledger (id, student_id, uid, delta, reason, ref)
		VALUES ($1,$2,$3,$4,'streak_protect',$5)`, ids.New(), studentID, uid, -CoinsOnProtect, day); err != nil {
		return Streak{}, err
	}
	if err := tx.Commit(ctx); err != nil {
		return Streak{}, err
	}
	return s.DailyStreak(ctx, studentID, now)
}

func loadDaysTx(ctx context.Context, tx pgx.Tx, studentID string) (practiced, protected map[string]bool, err error) {
	practiced = map[string]bool{}
	protected = map[string]bool{}
	rows, err := tx.Query(ctx, `SELECT DISTINCT date FROM scores WHERE student_id=$1 AND date IS NOT NULL`, studentID)
	if err != nil {
		return nil, nil, err
	}
	for rows.Next() {
		var t time.Time
		if err := rows.Scan(&t); err == nil {
			practiced[dayKeyWAT(t)] = true
		}
	}
	rows.Close()

	prows, err := tx.Query(ctx, `SELECT day FROM streak_protects WHERE student_id=$1`, studentID)
	if err != nil {
		return nil, nil, err
	}
	for prows.Next() {
		var d string
		if err := prows.Scan(&d); err == nil {
			protected[d] = true
		}
	}
	prows.Close()
	return practiced, protected, nil
}
