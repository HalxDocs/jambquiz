// Offline week cache. Downloads current-week questions into localStorage so
// they can be read + practised offline. Grading still requires network.
import { apiGetPublic } from './api'

const key = (week) => `offline_week_${week}`

export async function downloadWeek(week, subjects) {
  const lists = await Promise.all(subjects.map(async (subj) => {
    try {
      const res = await apiGetPublic(`/api/questions?subject=${encodeURIComponent(subj)}&week=${encodeURIComponent(week)}`)
      return (res?.questions || []).map((q) => ({ ...q, subject: subj }))
    } catch { return [] }
  }))
  const flat = lists.flat()
  const payload = { week, savedAt: new Date().toISOString(), questions: flat }
  try { localStorage.setItem(key(week), JSON.stringify(payload)) } catch {}
  return payload
}

export function readWeek(week) {
  try {
    const raw = localStorage.getItem(key(week))
    return raw ? JSON.parse(raw) : null
  } catch { return null }
}

export function listOfflineWeeks() {
  const out = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.startsWith('offline_week_')) {
        const v = JSON.parse(localStorage.getItem(k) || '{}')
        out.push({ week: v.week || k.replace('offline_week_', ''), savedAt: v.savedAt, count: (v.questions || []).length })
      }
    }
  } catch {}
  return out
}

export function clearWeek(week) {
  try { localStorage.removeItem(key(week)) } catch {}
}
