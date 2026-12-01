import { useState } from 'react'
import { projectedScore, daysUntil } from '../../lib/examGoal'
import { updateStudent } from '../../store/useStore'

// JAMB countdown + projected score + gap to target. Conversion card: show the
// honest gap, then offer to close it.
export default function ExamGapCard({ student, scores, setStudent }) {
  const [editing, setEditing] = useState(false)
  const [target, setTarget] = useState(student?.targetScore != null ? String(student.targetScore) : '')
  const [date, setDate] = useState(student?.jambDate || '')
  const [saving, setSaving] = useState(false)

  const projected = projectedScore(scores)
  const targetScore = student?.targetScore ?? null
  const days = daysUntil(student?.jambDate)
  const gap = (projected != null && targetScore != null) ? targetScore - projected : null

  const save = async () => {
    setSaving(true)
    try {
      const data = {
        jambDate: date || '',
        targetScore: target === '' ? null : Math.max(0, Math.min(400, parseInt(target, 10) || 0)),
      }
      const updated = await updateStudent(student.id, data)
      setStudent(updated || { ...student, ...data })
      setEditing(false)
    } catch {} finally { setSaving(false) }
  }

  return (
    <div className="bg-[#111] text-white rounded-2xl p-5 mb-4">
      <div className="flex items-center justify-between mb-3">
        <p className="text-[10px] font-semibold text-[#666] uppercase tracking-[0.2em] font-label">JAMB Goal</p>
        <button onClick={() => setEditing((v) => !v)} className="text-[10px] font-bold text-[#F5C518] font-label">
          {editing ? 'Cancel' : 'Set goal'}
        </button>
      </div>

      {!editing && (
        <>
          <div className="flex items-end gap-4 mb-3">
            {days != null ? (
              <div>
                <p className="text-3xl font-bold font-display leading-none">{days >= 0 ? days : 0}</p>
                <p className="text-[10px] text-[#888] font-label mt-1">days to JAMB</p>
              </div>
            ) : (
              <button onClick={() => setEditing(true)} className="text-[11px] text-[#888] font-label underline">Set your JAMB date</button>
            )}
            {projected != null && (
              <div className="ml-auto text-right">
                <p className="text-3xl font-bold font-display leading-none text-[#F5C518]">{projected}</p>
                <p className="text-[10px] text-[#888] font-label mt-1">projected / 400</p>
              </div>
            )}
          </div>

          {projected == null && (
            <p className="text-[11px] text-[#888] font-label">Take a quiz to see your projected JAMB score.</p>
          )}

          {gap != null && (
            <div className={`rounded-xl px-3 py-2 text-[12px] font-semibold font-label ${gap > 0 ? 'bg-amber-500/15 text-amber-300' : 'bg-green-500/15 text-green-300'}`}>
              {gap > 0
                ? `${gap} points behind your target of ${targetScore}. Close the gap with daily practice.`
                : `On track — ${Math.abs(gap)} points ahead of your target of ${targetScore}.`}
            </div>
          )}
          {gap == null && targetScore == null && projected != null && (
            <button onClick={() => setEditing(true)} className="text-[11px] text-[#888] font-label underline">Set a target score to see your gap</button>
          )}
        </>
      )}

      {editing && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <label className="flex-1 text-[10px] text-[#888] font-label">Target score (0-400)
              <input type="number" min="0" max="400" value={target} onChange={(e) => setTarget(e.target.value)}
                className="w-full mt-1 rounded-lg px-2 py-1.5 text-sm text-[#111]" placeholder="e.g. 280" />
            </label>
            <label className="flex-1 text-[10px] text-[#888] font-label">JAMB date
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
                className="w-full mt-1 rounded-lg px-2 py-1.5 text-sm text-[#111]" />
            </label>
          </div>
          <button onClick={save} disabled={saving} className="w-full bg-white text-[#111] rounded-xl py-2 text-[12px] font-bold font-display disabled:opacity-50">
            {saving ? 'Saving…' : 'Save goal'}
          </button>
        </div>
      )}
    </div>
  )
}
