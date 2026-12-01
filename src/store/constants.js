const SUBJECTS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'English Language',
  'Government',
  'Literature in English',
  'Christian Religious Studies',
  'Islamic Religious Studies',
  'Commerce',
  'Economics',
]

const WEEKS = Array.from({ length: 26 }, (_, i) => `Week ${i + 1}`)

const SUBSCRIPTION_PRICE_NGN = 800

// One-time February–April plan. From February the daily tests unlock with
// either plan, but Accelerate covers the whole exam run in one payment.
const ACCELERATE_PRICE_NGN = 4000
const ACCELERATE_STARTS_AT = '2027-02-01T00:00:00+01:00'
const ACCELERATE_UNTIL = '2027-04-30T23:59:59+01:00'

function isAccelerateAvailable(now = new Date()) {
  const t = new Date(now).getTime()
  const start = new Date(ACCELERATE_STARTS_AT).getTime()
  return !Number.isNaN(t) && !Number.isNaN(start) && t >= start
}

// Lifelines (Ask a GOAT / Peek a Friend / 50-50 + squad picker) are live
// from Week 6 onward — current week included.
const LIFELINES_START_WEEK_NUM = 6
const LIFELINES_ENABLED = false // legacy global flag — kept for backwards compat
function isLifelinesEnabled(week) {
  const n = parseInt(String(week || '').replace(/\D/g, ''), 10)
  return Number.isFinite(n) && n >= LIFELINES_START_WEEK_NUM
}

const RANK_TIERS = [
  { name: 'GHOST',   min: 0,  color: 'gray' },
  { name: 'ROOKIE',  min: 1,  color: 'gray' },
  { name: 'LEARNER', min: 6,  color: 'yellow' },
  { name: 'CADET',   min: 11, color: 'blue' },
  { name: 'SCHOLAR', min: 16, color: 'purple' },
  { name: 'ELITE',   min: 21, color: 'green' },
]

const CARD_YELLOW_1 = 2
const CARD_YELLOW_2 = 4
const CARD_RED = 6

// Card level from consecutive black medal pairs (2 consecutive misses = 1 level)
function computeCardLevel(weeklyMedals) {
  let consecutive = 0, pairs = 0
  for (const m of weeklyMedals) {
    if (m === null) {
      consecutive++
      if (consecutive === 2) { pairs++; consecutive = 0 }
    } else {
      consecutive = 0
    }
  }
  return Math.min(pairs, 3)
}

export { SUBJECTS, WEEKS, SUBSCRIPTION_PRICE_NGN, ACCELERATE_PRICE_NGN, ACCELERATE_STARTS_AT, ACCELERATE_UNTIL, isAccelerateAvailable, LIFELINES_ENABLED, LIFELINES_START_WEEK_NUM, isLifelinesEnabled, RANK_TIERS, CARD_YELLOW_1, CARD_YELLOW_2, CARD_RED, computeCardLevel }
