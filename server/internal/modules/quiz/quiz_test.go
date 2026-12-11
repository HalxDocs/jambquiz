package quiz

import (
	"reflect"
	"testing"
	"time"
)

func TestGrade(t *testing.T) {
	g := GradeSubject([]int{0, 1, 2, 3}, []int{0, 2, -1, 3})
	if g.Correct != 2 || g.Wrong != 1 || g.Unanswered != 1 || g.Total != 4 || g.Score != 50 {
		t.Fatalf("%+v", g)
	}
	if GradeSubject([]int{}, []int{}).Score != 0 {
		t.Fatal("empty")
	}
}

func TestPickDeterministic(t *testing.T) {
	ids := []string{"a", "b", "c", "d", "e", "f", "g"}
	a := PickQuestions(ids, 4, "uid|Week 1|Mathematics")
	b := PickQuestions(ids, 4, "uid|Week 1|Mathematics")
	c := PickQuestions(ids, 4, "uid|Week 1|Physics")
	if !reflect.DeepEqual(a, b) {
		t.Fatal("same seed diverged")
	}
	if reflect.DeepEqual(a, c) {
		t.Fatal("different seeds converged suspiciously")
	}
	if len(a) != 4 {
		t.Fatal("count")
	}
}

func TestStandardQuizWindowUsesSaturdayAndSunday(t *testing.T) {
	cases := []struct {
		name string
		date string
		want bool
	}{
		{"Saturday at 5pm WAT", "2026-11-21T16:00:00Z", true},
		{"Sunday at 5pm WAT", "2026-11-22T16:00:00Z", true},
		{"Friday at 5pm WAT", "2026-11-20T16:00:00Z", false},
		{"Saturday before window", "2026-11-21T15:00:00Z", false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := isStandardWindowDate(tc.date); got != tc.want {
				t.Fatalf("isStandardWindowDate(%q) = %v, want %v", tc.date, got, tc.want)
			}
		})
	}
}

func TestWindowOpenUsesEveryScheduledDate(t *testing.T) {
	// The extra daily slots live in Dates; date1/date2 are the first two.
	qd := quizDates{
		Date1: "2027-02-01T16:00:00Z",
		Date2: "2027-02-02T16:00:00Z",
		Dates: []string{
			"2027-02-01T16:00:00Z",
			"2027-02-02T16:00:00Z",
			"2027-02-03T16:00:00Z",
		},
	}
	inside := time.Date(2027, 2, 3, 16, 30, 0, 0, time.UTC)
	if !windowOpen(qd, inside) {
		t.Fatal("third scheduled day should be open")
	}
	closed := time.Date(2027, 2, 2, 14, 0, 0, 0, time.UTC)
	if windowOpen(qd, closed) {
		t.Fatal("outside every slot should be closed")
	}
}

func TestBonusQuizIsNeverADailyCadence(t *testing.T) {
	daily := quizDates{Dates: []string{
		"2027-02-01T16:00:00Z", "2027-02-02T16:00:00Z", "2027-02-03T16:00:00Z",
	}}
	if isBonus(daily) {
		t.Fatal("a multi-day paid cadence must not be free")
	}
	singleWeekday := quizDates{Date1: "2027-02-03T16:00:00Z"}
	if !isBonus(singleWeekday) {
		t.Fatal("a single off-weekend slot stays a bonus quiz")
	}
}

func TestWatDayBounds(t *testing.T) {
	// 23:30 UTC on 1 Feb is already 00:30 WAT on 2 Feb.
	start, end := watDayBounds(time.Date(2027, 2, 1, 23, 30, 0, 0, time.UTC))
	if want := time.Date(2027, 2, 1, 23, 0, 0, 0, time.UTC); !start.Equal(want) {
		t.Fatalf("start = %s, want %s", start, want)
	}
	if end.Sub(start) != 24*time.Hour {
		t.Fatalf("window = %s", end.Sub(start))
	}
}

func TestWeeklyTestTimeReachedSaturdaySundayFivePMWAT(t *testing.T) {
	// WAT = UTC+1. Saturday/Sunday 5PM WAT = 4PM UTC.
	cases := []struct {
		name string
		at   time.Time
		want bool
	}{
		{"Friday after 5PM", time.Date(2026, 12, 11, 16, 0, 0, 0, time.UTC), false},
		{"Saturday before 5PM", time.Date(2026, 12, 12, 15, 59, 0, 0, time.UTC), false},
		{"Saturday at 5PM", time.Date(2026, 12, 12, 16, 0, 0, 0, time.UTC), true},
		{"Saturday after 5PM", time.Date(2026, 12, 12, 17, 0, 0, 0, time.UTC), true},
		{"Sunday at 5PM", time.Date(2026, 12, 13, 16, 0, 0, 0, time.UTC), true},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := weeklyTestTimeReached(tc.at); got != tc.want {
				t.Fatalf("weeklyTestTimeReached(%s)=%v want %v", tc.at, got, tc.want)
			}
		})
	}
}
