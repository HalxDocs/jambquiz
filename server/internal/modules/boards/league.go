package boards

import (
	"context"
	"sort"
	"time"

	"github.com/274lab/server/pkg/ids"
)

var watLeague = time.FixedZone("WAT", 3600)

// League tiers by weekly XP.
const (
	tierBronze   = "Bronze"
	tierSilver   = "Silver"
	tierGold     = "Gold"
	tierPlatinum = "Platinum"
	tierDiamond  = "Diamond"
)

func leagueTier(xp int) string {
	switch {
	case xp >= 500:
		return tierDiamond
	case xp >= 300:
		return tierPlatinum
	case xp >= 150:
		return tierGold
	case xp >= 50:
		return tierSilver
	default:
		return tierBronze
	}
}

func tierRank(tier string) int {
	switch tier {
	case tierDiamond:
		return 4
	case tierPlatinum:
		return 3
	case tierGold:
		return 2
	case tierSilver:
		return 1
	default:
		return 0
	}
}

// LeagueEntry is one student's weekly league standing.
type LeagueEntry struct {
	StudentID string `json:"studentId"`
	Name      string `json:"name"`
	Nickname  string `json:"nickname"`
	XP        int    `json:"xp"`
	Rank      int    `json:"rank"`
	Tier      string `json:"tier"`
	Movement  string `json:"movement"` // promoted | relegated | stayed
	Reward    int    `json:"reward"`   // top-3 coins reward suggestion
}

func weekBounds(now time.Time) (start, end time.Time, key string) {
	local := now.In(watLeague)
	// Monday 00:00 WAT
	wd := int(local.Weekday())
	if wd == 0 {
		wd = 7
	}
	monday := time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, watLeague).AddDate(0, 0, -(wd - 1))
	start = monday.UTC()
	end = monday.AddDate(0, 0, 7).UTC()
	y, w := monday.ISOWeek()
	key = isoKey(y, w)
	return
}

func isoKey(y, w int) string {
	return time.Date(y, 1, 1, 0, 0, 0, 0, time.UTC).Format("2006") + "-W" + pad2(w)
}

func pad2(n int) string {
	if n < 10 {
		return "0" + itoa2(n)
	}
	return itoa2(n)
}

func itoa2(n int) string {
	if n == 0 {
		return "0"
	}
	d := []byte{}
	for n > 0 {
		d = append([]byte{byte('0' + n%10)}, d...)
		n /= 10
	}
	return string(d)
}

func (s *Service) weeklyXP(ctx context.Context, start, end time.Time) ([]LeagueEntry, error) {
	const q = `
WITH sc AS (
  SELECT student_id, COUNT(*) FILTER (WHERE is_retake=false) AS quizzes, COALESCE(SUM(correct),0) AS correct
  FROM scores WHERE date >= $1 AND date < $2 GROUP BY student_id
),
qc AS (
  SELECT student_id, COUNT(*) AS quests FROM quests_completed WHERE created_at >= $1 AND created_at < $2 GROUP BY student_id
)
SELECT st.id, st.name, st.nickname,
  (COALESCE(sc.quizzes,0)*10 + COALESCE(sc.correct,0) + COALESCE(qc.quests,0)*15) AS xp
FROM students st
LEFT JOIN sc ON sc.student_id = st.id
LEFT JOIN qc ON qc.student_id = st.id
WHERE NOT st.suspended AND (COALESCE(sc.quizzes,0) > 0 OR COALESCE(qc.quests,0) > 0)
ORDER BY xp DESC`
	rows, err := s.pool.Query(ctx, q, start, end)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []LeagueEntry{}
	for rows.Next() {
		var e LeagueEntry
		if err := rows.Scan(&e.StudentID, &e.Name, &e.Nickname, &e.XP); err != nil {
			continue
		}
		out = append(out, e)
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].XP > out[j].XP })
	for i := range out {
		out[i].Rank = i + 1
		out[i].Tier = leagueTier(out[i].XP)
		switch i {
		case 0:
			out[i].Reward = 100
		case 1:
			out[i].Reward = 50
		case 2:
			out[i].Reward = 25
		}
	}
	return out, nil
}

// League returns this week's XP league + movement vs last week, and `me`.

// PayoutLeague snapshots the just-finished ISO week into leagues and grants
// top-3 coins once per student (idempotent via rewarded flag).
func (s *Service) PayoutLeague(ctx context.Context, now time.Time) (granted int, err error) {
	start, end, _ := weekBounds(now)
	// use previous completed week
	prevStart, prevEnd := start.AddDate(0, 0, -7), end.AddDate(0, 0, -7)
	_, pw := prevStart.ISOWeek()
	key := isoKey(prevStart.Year(), pw)
	cur, err := s.weeklyXP(ctx, prevStart, prevEnd)
	if err != nil {
		return 0, err
	}
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)
	for _, e := range cur {
		var reward int
		switch e.Rank {
		case 1:
			reward = 100
		case 2:
			reward = 50
		case 3:
			reward = 25
		}
		// snapshot
		if _, err := tx.Exec(ctx, `INSERT INTO leagues (student_id, week, tier, rank, xp, updated_at)
			VALUES ($1,$2,$3,$4,$5,now())
			ON CONFLICT (student_id, week) DO UPDATE SET tier=$3, rank=$4, xp=$5, updated_at=now()`,
			e.StudentID, key, e.Tier, e.Rank, e.XP); err != nil {
			return 0, err
		}
		if reward == 0 {
			continue
		}
		// grant once
		var already bool
		_ = tx.QueryRow(ctx, `SELECT rewarded FROM leagues WHERE student_id=$1 AND week=$2`, e.StudentID, key).Scan(&already)
		if already {
			continue
		}
		var uid string
		_ = tx.QueryRow(ctx, `SELECT COALESCE(uid,'') FROM students WHERE id=$1`, e.StudentID).Scan(&uid)
		if _, err := tx.Exec(ctx, `UPDATE students SET coins = coins + $1, updated_at=now() WHERE id=$2`, reward, e.StudentID); err != nil {
			return 0, err
		}
		if _, err := tx.Exec(ctx, `INSERT INTO coin_ledger (id, student_id, uid, delta, reason, ref)
			VALUES ($1,$2,$3,$4,'league',$5)`, lid(), e.StudentID, uid, reward, key); err != nil {
			return 0, err
		}
		if _, err := tx.Exec(ctx, `UPDATE leagues SET rewarded=true WHERE student_id=$1 AND week=$2`, e.StudentID, key); err != nil {
			return 0, err
		}
		granted++
	}
	if err := tx.Commit(ctx); err != nil {
		return 0, err
	}
	return granted, nil
}

func lid() string { return ids.New() }

func (s *Service) League(ctx context.Context, now time.Time, selfID string) (list []LeagueEntry, me *LeagueEntry, key string, err error) {
	start, end, key := weekBounds(now)
	cur, err := s.weeklyXP(ctx, start, end)
	if err != nil {
		return nil, nil, key, err
	}
	prevStart, prevEnd := start.AddDate(0, 0, -7), end.AddDate(0, 0, -7)
	prev, _ := s.weeklyXP(ctx, prevStart, prevEnd)
	prevTier := map[string]int{}
	for _, p := range prev {
		prevTier[p.StudentID] = tierRank(p.Tier)
	}
	for i := range cur {
		nowTier := tierRank(cur[i].Tier)
		old, had := prevTier[cur[i].StudentID]
		switch {
		case had && nowTier > old:
			cur[i].Movement = "promoted"
		case had && nowTier < old:
			cur[i].Movement = "relegated"
		default:
			cur[i].Movement = "stayed"
		}
		if cur[i].StudentID == selfID {
			m := cur[i]
			me = &m
		}
	}
	return cur, me, key, nil
}
