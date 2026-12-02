import { useEffect, useState } from 'react'
import { getFriendStreaks, pairFriend } from '../../store/useStore'
import { useToastStore } from '../../store/toast'

export default function FriendStreakCard() {
  const [friends, setFriends] = useState([])
  const [fid, setFid] = useState('')

  const load = () => { getFriendStreaks().then((r) => { if (r?.ok) setFriends(r.friends || []) }).catch(() => {}) }
  useEffect(() => { load() }, [])

  const add = async () => {
    if (!fid.trim()) return
    try {
      const res = await pairFriend(fid.trim())
      if (res?.ok) { setFid(''); load(); useToastStore.getState().showToast('Friend paired!', 'success') }
      else useToastStore.getState().showToast(res?.error || 'Could not pair', 'error')
    } catch { useToastStore.getState().showToast('Could not pair', 'error') }
  }

  return (
    <div className="bg-white border border-[#EBEBEB] rounded-2xl p-4 mb-4">
      <p className="text-sm font-bold text-[#111] font-display mb-3">👯 Friend streaks</p>

      {friends.length === 0 ? (
        <p className="text-[11px] text-[#999] font-label mb-3">Pair a friend by student id. Shared streak when you BOTH practise the same day.</p>
      ) : (
        <div className="space-y-1.5 mb-3">
          {friends.map((f) => (
            <div key={f.friendId} className="flex items-center gap-2 text-[12px]">
              <span className="flex-1 truncate font-semibold text-[#111]">{f.friendId}</span>
              {f.bothToday ? <span className="text-green-600">✓ both</span> : <span className="text-[#AAA]">{f.youToday ? 'you' : f.themToday ? 'them' : ''}</span>}
              <span className="font-bold text-[#111]">🔥 {f.sharedStreak}</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <input value={fid} onChange={(e) => setFid(e.target.value)} placeholder="friend student id"
          className="flex-1 rounded-lg border border-[#EBEBEB] px-2 py-1.5 text-[12px]" />
        <button onClick={add} className="text-[11px] font-bold px-3 py-1.5 rounded-lg bg-[#111] text-white">Pair</button>
      </div>
    </div>
  )
}
