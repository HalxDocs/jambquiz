package coins

import (
	"testing"
	"time"
)

func mk(days ...string) map[string]bool {
	m := map[string]bool{}
	for _, d := range days {
		m[d] = true
	}
	return m
}

func mustTime(s string) (t time.Time) {
	t, _ = time.Parse(time.RFC3339, s)
	return
}

func TestPrevDay(t *testing.T) {
	if prevDay("2026-12-01") != "2026-11-30" {
		t.Fatal("prevDay month rollover")
	}
	if prevDay("2027-01-01") != "2026-12-31" {
		t.Fatal("prevDay year rollover")
	}
}

func TestDayKeyWAT(t *testing.T) {
	// 23:30 UTC = next day 00:30 WAT
	if got := dayKeyWAT(mustTime("2026-12-04T23:30:00Z")); got != "2026-12-05" {
		t.Fatalf("WAT day rollover got %s", got)
	}
}

func TestSharedStreak(t *testing.T) {
	a := mk("2026-12-03", "2026-12-04", "2026-12-05")
	b := mk("2026-12-03", "2026-12-04") // not today
	// today not both → count back from yesterday; 12-04 both, 12-03 both → 2
	if got := sharedStreak(a, b, "2026-12-05"); got != 2 {
		t.Fatalf("want 2 got %d", got)
	}
	// both today → includes today
	b["2026-12-05"] = true
	if got := sharedStreak(a, b, "2026-12-05"); got != 3 {
		t.Fatalf("want 3 got %d", got)
	}
	// no overlap
	if got := sharedStreak(mk("2026-12-05"), mk("2026-12-04"), "2026-12-05"); got != 0 {
		t.Fatalf("want 0 got %d", got)
	}
}
