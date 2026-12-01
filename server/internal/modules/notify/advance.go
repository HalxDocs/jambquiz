package notify

import (
	"context"
	"encoding/json"
	"fmt"
	"github.com/274lab/server/pkg/sms"
	"strings"
	"time"
)

// RunAdvanceWeek rolls the active week forward once its quizzes ended,
// auto-schedules the next week, and tracks missed streaks/suspensions.
func (s *Service) RunAdvanceWeek(ctx context.Context, now time.Time) (string, error) {
	week := s.activeWeek(ctx)
	var source string
	var data []byte
	_ = s.pool.QueryRow(ctx, `SELECT data FROM settings WHERE key='activeWeek'`).Scan(&data)
	var ad struct {
		Source string `json:"source"`
	}
	_ = json.Unmarshal(data, &ad)
	source = ad.Source
	manualWeek := source == "manual"

	qd := s.getQuizDates(ctx, week)
	times := quizTimes(qd)
	if len(times) == 0 {
		return "", nil
	}
	lastQuizEnd := times[0]
	for _, t := range times[1:] {
		if t.After(lastQuizEnd) {
			lastQuizEnd = t
		}
	}
	fireTime := lastQuizEnd.Add(3 * time.Hour)
	if now.Before(fireTime) {
		return "", nil
	}

	// Stale fast-forward (no penalties for weeks that never ran).
	if now.Sub(fireTime).Milliseconds() > maxStaleMs {
		if manualWeek {
			return "", nil
		}
		var num int
		if _, err := fmt.Sscanf(week, "Week %d", &num); err != nil || num < 1 {
			return "", nil
		}
		const day = 24 * time.Hour
		elapsed := int(now.Sub(fireTime).Round(7*day) / (7 * day))
		if elapsed < 1 {
			elapsed = 1
		}
		if elapsed > 25 {
			elapsed = 25
		}
		target := num + elapsed
		if target > 26 {
			target = 26
		}
		if target == num {
			return "", nil
		}
		targetWeek := fmt.Sprintf("Week %d", target)
		targetDates := []string{}
		if len(qd.Dates) > 0 {
			targetDates = shiftQuizDates(qd.Dates, elapsed)
		} else {
			d1Time, d2Time := nextWeekendQuizTimes(lastQuizEnd, elapsed+1)
			targetDates = []string{
				d1Time.UTC().Format(time.RFC3339),
				d2Time.UTC().Format(time.RFC3339),
			}
		}
		targetID := "quizDates_" + sanitizeWeek(targetWeek)
		if blob := quizDatesBlob("quizDates_"+targetWeek, targetDates); blob != "" {
			s.pool.Exec(ctx, `INSERT INTO settings (key, data) VALUES ($1,$2)
				ON CONFLICT (key) DO UPDATE SET data=$2, updated_at=now()`,
				targetID, blob)
		}
		s.pool.Exec(ctx, `INSERT INTO settings (key, data) VALUES ('activeWeek',$1)
			ON CONFLICT (key) DO UPDATE SET data=$1, updated_at=now()`,
			fmt.Sprintf(`{"value":%q,"source":"auto"}`, targetWeek))
		s.pool.Exec(ctx, `INSERT INTO admin_settings (id, data) VALUES ($1,$2) ON CONFLICT (id) DO NOTHING`,
			"advance_week_"+strings.ReplaceAll(week, " ", "_"),
			fmt.Sprintf(`{"week":%q,"advancedTo":%q,"fastForward":true}`, week, targetWeek))
		return targetWeek, nil
	}

	// Once-per-week guard (self-healing when the advance never stuck).
	guardID := "advance_week_" + strings.ReplaceAll(week, " ", "_")
	var guardData []byte
	_ = s.pool.QueryRow(ctx, `SELECT data FROM admin_settings WHERE id=$1`, guardID).Scan(&guardData)
	if guardData != nil {
		var g struct {
			AdvancedTo string `json:"advancedTo"`
		}
		_ = json.Unmarshal(guardData, &g)
		if g.AdvancedTo != "" && g.AdvancedTo != week {
			s.pool.Exec(ctx, `DELETE FROM admin_settings WHERE id=$1`, guardID)
		} else {
			return "", nil
		}
	}

	var num int
	if _, err := fmt.Sscanf(week, "Week %d", &num); err != nil || num < 1 || num >= 26 {
		return "", nil
	}
	next := fmt.Sprintf("Week %d", num+1)
	s.pool.Exec(ctx, `INSERT INTO settings (key, data) VALUES ('activeWeek',$1)
		ON CONFLICT (key) DO UPDATE SET data=$1, updated_at=now()`,
		fmt.Sprintf(`{"value":%q,"source":"auto"}`, next))

	// Auto-schedule next week's dates (+7d) when missing.
	nextID := "quizDates_" + sanitizeWeek(next)
	var hasNext bool
	_ = s.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM settings WHERE key=$1)`, nextID).Scan(&hasNext)
	if !hasNext && len(times) > 0 {
		nextDates := []string{}
		if len(qd.Dates) > 0 {
			nextDates = shiftQuizDates(qd.Dates, 1)
		} else {
			nd1Time, nd2Time := nextWeekendQuizTimes(lastQuizEnd, 1)
			nextDates = []string{
				nd1Time.UTC().Format(time.RFC3339),
				nd2Time.UTC().Format(time.RFC3339),
			}
		}
		if blob := quizDatesBlob("quizDates_"+next, nextDates); blob != "" {
			s.pool.Exec(ctx, `INSERT INTO settings (key, data) VALUES ($1,$2) ON CONFLICT (key) DO NOTHING`,
				nextID, blob)
		}
	}

	// Missed streaks: new joiners (after window opened) and the un-onboarded
	// are never penalized.
	withScores := map[string]bool{}
	rows, err := s.pool.Query(ctx, `SELECT DISTINCT student_id FROM scores WHERE week=$1`, week)
	if err == nil {
		for rows.Next() {
			var sid string
			if err := rows.Scan(&sid); err == nil {
				withScores[sid] = true
			}
		}
		rows.Close()
	}
	weekStart := times[0]
	for _, st := range s.allStudents(ctx) {
		var joined *time.Time
		var trial *time.Time
		var subjects []string
		var streak int
		var suspended bool
		_ = s.pool.QueryRow(ctx, `SELECT joined_at, trial_started_at, subjects, missed_streak, suspended
			FROM students WHERE id=$1`, st.id).Scan(&joined, &trial, &subjects, &streak, &suspended)
		joinTs := joined
		if joinTs == nil {
			joinTs = trial
		}
		enrolled := (joinTs == nil || !joinTs.After(weekStart)) && len(subjects) > 0
		switch {
		case withScores[st.id]:
			if streak > 0 {
				s.pool.Exec(ctx, `UPDATE students SET missed_streak=0, updated_at=now() WHERE id=$1`, st.id)
			}
		case enrolled:
			streak++
			if streak >= 6 && !suspended {
				s.pool.Exec(ctx, `UPDATE students SET missed_streak=$1, suspended=true, updated_at=now() WHERE id=$2`, streak, st.id)
				s.sendSuspensionSMS(ctx, st.id, st.name, streak)
			} else {
				s.pool.Exec(ctx, `UPDATE students SET missed_streak=$1, updated_at=now() WHERE id=$2`, streak, st.id)
			}
		default:
			if streak > 0 {
				s.pool.Exec(ctx, `UPDATE students SET missed_streak=0, updated_at=now() WHERE id=$1`, st.id)
			}
		}
	}

	s.pool.Exec(ctx, `INSERT INTO admin_settings (id, data) VALUES ($1,$2)
		ON CONFLICT (id) DO UPDATE SET data=$2, updated_at=now()`,
		guardID, fmt.Sprintf(`{"week":%q,"advancedTo":%q}`, week, next))
	return next, nil
}

// shiftQuizDates moves a full schedule forward by whole weeks, keeping the
// same days and times. Used when a week advances so a daily cadence survives.
func shiftQuizDates(dates []string, weeks int) []string {
	out := make([]string, 0, len(dates))
	for _, d := range dates {
		t, err := time.Parse(time.RFC3339, d)
		if err != nil {
			continue
		}
		out = append(out, t.AddDate(0, 0, 7*weeks).UTC().Format(time.RFC3339))
	}
	return out
}

func quizDatesBlob(key string, dates []string) string {
	if len(dates) == 0 {
		return ""
	}
	date1, date2 := dates[0], ""
	if len(dates) > 1 {
		date2 = dates[1]
	}
	blob, _ := json.Marshal(map[string]any{
		"key": key, "date1": date1, "date2": date2, "dates": dates, "autoScheduled": true,
	})
	return string(blob)
}

// nextWeekendQuizTimes returns Saturday and Sunday slots at 5pm Lagos time.
// weeksAhead is measured from the weekend containing the last scheduled quiz,
// so an old Friday/Saturday schedule rolls forward into the new Saturday/Sunday
// pattern as weeks advance.
func nextWeekendQuizTimes(lastQuizEnd time.Time, weeksAhead int) (time.Time, time.Time) {
	wat := time.FixedZone("WAT", 3600)
	local := lastQuizEnd.In(wat)
	saturdayOffset := (int(time.Saturday) - int(local.Weekday()) + 7) % 7
	if local.Weekday() == time.Sunday {
		saturdayOffset = -1
	}
	saturday := time.Date(local.Year(), local.Month(), local.Day()+saturdayOffset,
		17, 0, 0, 0, wat).AddDate(0, 0, 7*weeksAhead)
	sunday := saturday.AddDate(0, 0, 1)
	return saturday, sunday
}

func (s *Service) sendSuspensionSMS(ctx context.Context, studentID, name string, streak int) {
	if s.cfg.TermiiKey == "" {
		return
	}
	var parent, teacher, recovery string
	_ = s.pool.QueryRow(ctx, `SELECT parent_phone, teacher_phone, COALESCE(recovery_code,'') FROM students WHERE id=$1`,
		studentID).Scan(&parent, &teacher, &recovery)
	phones := []string{sms.Normalize(parent), sms.Normalize(teacher)}
	phones = filterNonEmpty(phones)
	if len(phones) == 0 || recovery == "" {
		return
	}
	text := "Hi,\n\n" + orName(name) + " account was suspended for missing " + itoa(streak) +
		" weekly tests.\n\nTo recover account, let him enter the code: " + recovery +
		". But don't give them until they show readiness to study.\n\nPowered by 274Lab"
	for _, p := range phones {
		r := s.sms.Send(ctx, p, text)
		if !r.OK {
			s.recordSmsFailure(ctx, p, text, r.Error, studentID, "", "partner", "suspension")
		}
	}
}

func filterNonEmpty(in []string) []string {
	out := []string{}
	for _, v := range in {
		if v != "" {
			out = append(out, v)
		}
	}
	return out
}
