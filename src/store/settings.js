// Settings store — Go backend. Listeners become short polls.
import { apiGet, apiPut } from '../lib/api'

async function setActiveWeek(week) {
  const value = String(week || 'Week 1').slice(0, 50)
  await apiPut('/api/admin/settings/active-week', { week: value, source: 'manual' })
}

async function getActiveWeek() {
  try {
    const res = await apiGet('/api/settings/active-week')
    return res.week || 'Week 1'
  } catch {
    return 'Week 1'
  }
}

function listenActiveWeek(callback) {
  let stopped = false
  const poll = async () => {
    if (stopped) return
    try {
      const week = await getActiveWeek()
      if (!stopped) callback(week)
    } catch { /* offline — retry on next poll */ }
    if (!stopped) setTimeout(poll, 15000)
  }
  poll()
  return () => { stopped = true }
}

async function setQuizDates(week, datesOrDate1, date2) {
  // Accept both the new list and the old (date1, date2) call shape.
  const raw = Array.isArray(datesOrDate1) ? datesOrDate1 : [datesOrDate1, date2]
  const dates = raw.filter(Boolean).map((d) => String(d).slice(0, 50))
  await apiPut('/api/admin/settings/quiz-dates', {
    week,
    dates,
    date1: dates[0] || '',
    date2: dates[1] || '',
  })
}

async function getQuizDates(week) {
  try {
    const res = await apiGet(`/api/settings/quiz-dates?week=${encodeURIComponent(week || '')}`)
    const d = res.dates || {}
    const dates = Array.isArray(d.dates) && d.dates.length
      ? d.dates.filter(Boolean)
      : [d.date1, d.date2].filter(Boolean)
    return {
      date1: d.date1 || dates[0] || '',
      date2: d.date2 || dates[1] || '',
      dates,
      openFrom: d.openFrom || '',
      openUntil: d.openUntil || '',
    }
  } catch {
    return { date1: '', date2: '', dates: [], openFrom: '', openUntil: '' }
  }
}

function listenQuizDates(week, callback) {
  let stopped = false
  const poll = async () => {
    if (stopped) return
    try {
      const dates = await getQuizDates(week)
      if (!stopped) callback(dates)
    } catch { /* offline — retry on next poll */ }
    if (!stopped) setTimeout(poll, 15000)
  }
  poll()
  return () => { stopped = true }
}

// Normal weekend window: Saturday and Sunday, with a 5–6pm login window.
function isStandardWindowDate(d) {
  if (!d) return false
  const t = new Date(d)
  if (Number.isNaN(t.getTime())) return false
  const day = t.getDay()
  if (day !== 0 && day !== 6) return false
  const mins = t.getHours() * 60 + t.getMinutes()
  return mins >= 17 * 60 && mins < 19 * 60
}

function isBonusQuiz(quizDates) {
  // Three or more slots is the paid daily cadence, never a bonus week.
  if (Array.isArray(quizDates?.dates) && quizDates.dates.length > 2) return false
  const dates = Array.isArray(quizDates?.dates) && quizDates.dates.length
    ? quizDates.dates
    : [quizDates?.date1, quizDates?.date2].filter(Boolean)
  if (!dates.length) return false
  return !dates.some(isStandardWindowDate)
}

export { setActiveWeek, getActiveWeek, listenActiveWeek, setQuizDates, getQuizDates, listenQuizDates, isStandardWindowDate, isBonusQuiz }
