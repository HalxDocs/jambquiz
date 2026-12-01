import { useEffect, useState } from 'react'
import { getStreak, protectStreak } from '../../store/useStore'
import { useToastStore } from '../../store/toast'

// Daily streak: consecutive WAT days with at least one quiz. Spend coins to
// protect a missed day so the streak survives.
export default function StreakCard({ student }) {
  const [streak, setStreak] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = () => {
    getStreak().then((r) => { if (r?.ok) setStreak(r.streak) }).catch(() => {})
  }
  useEffect(() => { load() }, [student?.id])

  if (!streak) return null

  const { current, longest, practicedToday, atRisk, canProtect, protectCost, coins } = streak

  const onProtect = async () => {
    if (busy || !canProtect) return
    setBusy(true)
    try {
      const res = await protectStreak()
      if (res?.ok) {
        setStreak(res.streak)
        useToastStore.getState().showToast('Streak protected!', 'success')
      } else {
        useToastStore.getState().showToast(res?.error || 'Could not protect streak', 'error')
      }
    } catch {
      useToastStore.getState().showToast('Could not protect streak', 'error')
    } finally { setBusy(false) }
  }

  return (
    <div className="bg-white border border-[#EBEBEB] rounded-2xl p-4 mb-4">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🔥</span>
          <p className="text-sm font-bold text-[#111] font-display">Daily streak</p>
        </div>
        <span className="text-[10px] font-semibold text-[#999] font-label">{coins} coins</span>
      </div>

      <div className="flex items-end gap-2 mt-1">
        <span className="text-3xl font-bold font-display text-[#111]">{current}</span>
        <span className="text-xs text-[#888] font-label mb-1">day{current === 1 ? '' : 's'} in a row</span>
        {longest > 0 && <span className="text-[10px] text-[#AAA] font-label mb-1 ml-auto">best {longest}</span>}
      </div>

      {practicedToday ? (
        <p className="text-[11px] text-green-600 font-semibold font-label mt-1">✓ Streak kept today</p>
      ) : atRisk ? (
        <p className="text-[11px] text-amber-600 font-semibold font-label mt-1">⚠️ Practise today to keep your streak</p>
      ) : (
        <p className="text-[11px] text-[#999] font-label mt-1">Answer any quiz today to start a streak</p>
      )}

      {canProtect && (
        <button
          onClick={onProtect}
          disabled={busy}
          className="w-full mt-3 bg-[#111] text-white rounded-xl py-2.5 text-[12px] font-bold font-display hover:bg-[#222] active:scale-[0.99] transition-all disabled:opacity-50"
        >
          {busy ? 'Protecting…' : `🛡️ Protect streak — ${protectCost} coins`}
        </button>
      )}
    </div>
  )
}
