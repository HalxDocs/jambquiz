package coins

import "time"

// Shared WAT calendar-day helpers. Used by daily quests, XP and friend streaks.
var watZone = time.FixedZone("WAT", 3600)

const dayLayout = "2006-01-02"

func dayKeyWAT(t time.Time) string { return t.In(watZone).Format(dayLayout) }

func prevDay(key string) string {
	d, err := time.ParseInLocation(dayLayout, key, watZone)
	if err != nil {
		return key
	}
	return d.AddDate(0, 0, -1).Format(dayLayout)
}
