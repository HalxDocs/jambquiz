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

func TestComputeStreakBasic(t *testing.T) {
	today := "2026-12-05"
	// 3 consecutive days ending today
	cur, longest, pt := computeStreak(mk("2026-12-03", "2026-12-04", "2026-12-05"), mk(), today)
	if cur != 3 || longest != 3 || !pt {
		t.Fatalf("want 3/3/true got %d/%d/%v", cur, longest, pt)
	}
}

func TestComputeStreakAtRisk(t *testing.T) {
	today := "2026-12-05"
	// practiced through yesterday, not yet today → counted, at-risk handled by caller
	cur, _, pt := computeStreak(mk("2026-12-03", "2026-12-04"), mk(), today)
	if cur != 2 || pt {
		t.Fatalf("want 2/false got %d/%v", cur, pt)
	}
}

func TestComputeStreakBroken(t *testing.T) {
	today := "2026-12-05"
	// gap before yesterday → current resets
	cur, longest, _ := computeStreak(mk("2026-12-02", "2026-12-04"), mk(), today)
	// active day is yesterday (12-04); 12-03 missed → current=1, longest=1
	if cur != 1 || longest != 1 {
		t.Fatalf("want 1/1 got %d/%d", cur, longest)
	}
}

func TestComputeStreakProtectedDayCounts(t *testing.T) {
	today := "2026-12-05"
	// practiced 12-03 & 12-05, 12-04 protected → 3-day streak
	cur, _, _ := computeStreak(mk("2026-12-03", "2026-12-05"), mk("2026-12-04"), today)
	if cur != 3 {
		t.Fatalf("want 3 got %d", cur)
	}
}

func TestComputeStreakEmpty(t *testing.T) {
	cur, longest, pt := computeStreak(mk(), mk(), "2026-12-05")
	if cur != 0 || longest != 0 || pt {
		t.Fatalf("want 0/0/false got %d/%d/%v", cur, longest, pt)
	}
}

func TestChooseProtectDay(t *testing.T) {
	today := "2026-12-05"
	// practiced 12-03 & 12-04; today 12-05 not yet. No missed day in window → none
	if got := chooseProtectDay(mk("2026-12-03", "2026-12-04"), mk(), today); got != "" {
		t.Fatalf("want empty got %s", got)
	}
	// practiced 12-03, missed 12-04, practiced today → protect 12-04 reconnects
	if got := chooseProtectDay(mk("2026-12-03", "2026-12-05"), mk(), today); got != "2026-12-04" {
		t.Fatalf("want 2026-12-04 got %s", got)
	}
}

func TestPrevNextDay(t *testing.T) {
	if prevDay("2026-12-01") != "2026-11-30" {
		t.Fatal("prevDay month rollover")
	}
	if nextDay("2026-12-31") != "2027-01-01" {
		t.Fatal("nextDay year rollover")
	}
}

func TestDayKeyWAT(t *testing.T) {
	// 23:30 UTC = next day 00:30 WAT
	if got := dayKeyWAT(mustTime("2026-12-04T23:30:00Z")); got != "2026-12-05" {
		t.Fatalf("WAT day rollover got %s", got)
	}
}

func mustTime(s string) (t time.Time) {
	t, _ = time.Parse(time.RFC3339, s)
	return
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
