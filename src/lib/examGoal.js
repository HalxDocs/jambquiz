// Pure helpers for the JAMB countdown + score-gap card.

// projected JAMB total (0-400) from recent scores. Best per subject per week,
// scaled to a 4-subject total, averaged over up to the last `weeks` weeks.
export function projectedScore(scores, weeks = 4, subjects = 4) {
  const list = Array.isArray(scores) ? scores : []
  const byWeek = {}
  list.forEach((s) => {
    if (!s || !s.week || typeof s.score !== 'number') return
    const w = s.week
    if (!byWeek[w]) byWeek[w] = {}
    if (!byWeek[w][s.subject] || s.score > byWeek[w][s.subject]) byWeek[w][s.subject] = s.score
  })
  const totals = Object.keys(byWeek)
    .map((w) => {
      const vals = Object.values(byWeek[w])
      const sum = vals.reduce((a, b) => a + b, 0)
      const perSubj = sum / vals.length
      return Math.min(400, Math.round((perSubj * subjects)))
    })
    .sort((a, b) => a - b)
  if (!totals.length) return null
  const recent = totals.slice(-weeks)
  const avg = recent.reduce((a, b) => a + b, 0) / recent.length
  return Math.round(avg)
}

// days until a 'YYYY-MM-DD' exam date (WAT). null if no/invalid date; negative if past.
export function daysUntil(dateStr, now = new Date()) {
  if (!dateStr) return null
  const d = new Date(dateStr + 'T00:00:00+01:00')
  if (Number.isNaN(d.getTime())) return null
  const WAT = 3600000
  const todayWAT = new Date(now.getTime() + WAT)
  const todayMidnight = Date.UTC(todayWAT.getUTCFullYear(), todayWAT.getUTCMonth(), todayWAT.getUTCDate())
  const examMidnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
  return Math.round((examMidnight - todayMidnight) / 86400000)
}
