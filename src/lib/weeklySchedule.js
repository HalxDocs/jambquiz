const WAT_OFFSET_MS = 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

function shiftedWatDate(now = new Date()) {
  const d = new Date(new Date(now).getTime() + WAT_OFFSET_MS)
  return d
}

// Saturday/Sunday at or after 5PM WAT. `now` is an absolute timestamp.
export function isWeeklyTestTimeReached(now = new Date()) {
  const d = shiftedWatDate(now)
  const day = d.getUTCDay()
  if (day !== 0 && day !== 6) return false
  const mins = d.getUTCHours() * 60 + d.getUTCMinutes()
  return mins >= 17 * 60
}

// Countdown to the next Saturday/Sunday 5PM WAT, rendered as Day/Hr/Min.
export function getTimeUntilWeeklyTest(now = new Date()) {
  const current = new Date(now).getTime()
  const shifted = shiftedWatDate(current)

  for (let i = 0; i < 14; i++) {
    const wallClock = new Date(Date.UTC(
      shifted.getUTCFullYear(),
      shifted.getUTCMonth(),
      shifted.getUTCDate() + i,
      17, 0, 0, 0
    ))
    const day = wallClock.getUTCDay()
    if (day !== 0 && day !== 6) continue
    const target = wallClock.getTime() - WAT_OFFSET_MS
    if (target <= current) continue
    const diff = target - current
    return {
      days: Math.floor(diff / DAY_MS),
      hours: Math.floor((diff % DAY_MS) / (60 * 60 * 1000)),
      mins: Math.floor((diff % (60 * 60 * 1000)) / (60 * 1000)),
    }
  }

  return { days: 0, hours: 0, mins: 0 }
}
