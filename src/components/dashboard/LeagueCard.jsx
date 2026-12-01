import { useEffect, useState } from 'react'
import { apiGet } from '../../lib/api'

const TIER_COLOR = {
  Bronze: 'text-amber-700 bg-amber-100',
  Silver: 'text-gray-600 bg-gray-100',
  Gold: 'text-yellow-700 bg-yellow-100',
  Platinum: 'text-indigo-700 bg-indigo-100',
  Diamond: 'text-cyan-700 bg-cyan-100',
}
const MOVE = { promoted: '📈 Promoted', relegated: '📉 Relegated', stayed: '—' }

export default function LeagueCard() {
  const [data, setData] = useState(null)
  useEffect(() => { apiGet('/api/boards/league').then((r) => { if (r?.ok) setData(r) }).catch(() => {}) }, [])

  if (!data) return null
  const { league = [], me, week } = data

  return (
    <div className="bg-white border border-[#EBEBEB] rounded-2xl p-4 mb-4">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-bold text-[#111] font-display">🏆 Weekly XP league</p>
        <span className="text-[10px] text-[#999] font-label">{week}</span>
      </div>

      {me && (
        <div className={`rounded-xl px-3 py-2 mb-3 text-[12px] font-semibold flex items-center justify-between ${TIER_COLOR[me.tier] || ''}`}>
          <span>You · #{me.rank} · {me.tier}</span>
          <span>{me.xp} XP · {MOVE[me.movement] || ''}</span>
        </div>
      )}

      {league.length === 0 ? (
        <p className="text-[11px] text-[#999] font-label">No XP this week yet. Take a quiz to climb.</p>
      ) : (
        <div className="space-y-1.5">
          {league.slice(0, 5).map((e) => (
            <div key={e.studentId} className="flex items-center gap-2 text-[12px]">
              <span className="w-5 text-[#999] font-label">{e.rank}</span>
              <span className="flex-1 truncate font-semibold text-[#111]">{e.nickname || e.name}</span>
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${TIER_COLOR[e.tier] || ''}`}>{e.tier}</span>
              <span className="font-bold text-[#111] w-14 text-right">{e.xp} XP</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
