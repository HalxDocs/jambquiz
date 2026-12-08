import { useEffect, useState } from 'react'
import { getQuests, claimQuest } from '../../store/useStore'
import { useToastStore } from '../../store/toast'

export default function QuestsCard() {
  const [quests, setQuests] = useState([])
  const [xp, setXp] = useState({ xpToday: 0, xpFromQuiz: 0, xpFromQuests: 0 })
  const [busy, setBusy] = useState(null)

  const load = () => {
    getQuests().then((r) => {
      if (r?.ok) {
        setQuests(r.quests || [])
        setXp({
          xpToday: r.xpToday || 0,
          xpFromQuiz: r.xpFromQuiz || 0,
          xpFromQuests: r.xpFromQuests || 0,
        })
      }
    }).catch(() => {})
  }
  useEffect(() => { load() }, [])

  if (!quests.length && !xp.xpToday) return null

  const claim = async (id) => {
    if (busy) return
    setBusy(id)
    try {
      const res = await claimQuest(id)
      if (res?.ok) {
        useToastStore.getState().showToast('Quest claimed! +coins', 'success')
        load()
      } else {
        useToastStore.getState().showToast(res?.error || 'Not ready yet', 'error')
      }
    } catch {
      useToastStore.getState().showToast('Could not claim', 'error')
    } finally { setBusy(null) }
  }

  return (
    <div className="bg-white border border-[#EBEBEB] rounded-2xl p-4 mb-4">
      <div className="flex items-center justify-between mb-2">
        <p className="text-sm font-bold text-[#111] font-display">🎯 Daily quests + XP</p>
        <span className="text-[11px] font-bold px-2 py-1 rounded-full bg-[#F3F3F2] text-[#111] font-label">{xp.xpToday} XP today</span>
      </div>
      <p className="text-[10px] text-[#999] font-label mb-3">
        Today’s test + claimed quests earn XP. {xp.xpFromQuiz} XP from your test · {xp.xpFromQuests} XP from quests. Coins are separate rewards.
      </p>
      <div className="space-y-2">
        {quests.map((q) => (
          <div key={q.id} className="flex items-center gap-2.5">
            <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] shrink-0 ${q.done ? 'bg-green-500 text-white' : 'bg-[#F3F3F2] text-[#AAA]'}`}>
              {q.done ? '✓' : ''}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-[#111]">{q.title}</p>
              <p className="text-[10px] text-[#999] font-label">{q.desc}</p>
            </div>
            {q.claimed ? (
              <span className="text-[10px] font-bold text-green-600">+{q.reward} ✓</span>
            ) : (
              <button onClick={() => claim(q.id)} disabled={!q.done || busy === q.id}
                className="text-[10px] font-bold px-2.5 py-1.5 rounded-lg bg-[#111] text-white disabled:opacity-30">
                {busy === q.id ? '…' : `+${q.reward}`}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
