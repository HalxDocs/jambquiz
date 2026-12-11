import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowRight01Icon, ChartLineData01Icon, Target01Icon } from '@hugeicons/core-free-icons'
import { projectedScore } from '../../lib/examGoal'

// One progress summary for Home. Full details live in Progress.
export default function ProgressSummary({ total, totalOut, student, scores, weakTopic, onViewProgress }) {
  const score = total == null || totalOut == null ? null : `${total} / ${totalOut}`
  const projected = projectedScore(scores)
  const targetScore = student?.targetScore ?? null
  const scoreGap = projected != null && targetScore != null ? targetScore - projected : null
  const percentage = total == null || !totalOut ? null : Math.round((total / totalOut) * 100)

  return (
    <div className="bg-white border border-[#EBEBEB] rounded-2xl p-4 mb-4 shadow-sm">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-[#F3F3F2] text-[#111] flex items-center justify-center shrink-0">
            <HugeiconsIcon icon={ChartLineData01Icon} size={17} color="currentColor" />
          </span>
          <div>
            <p className="text-sm font-bold text-[#111] font-display">Progress</p>
            <p className="text-[10px] text-[#888] font-label mt-0.5">Score · target · one focus</p>
          </div>
        </div>
        <button type="button" onClick={onViewProgress} className="text-[10px] font-bold text-[#555] hover:text-[#111] font-label inline-flex items-center gap-1">
          View progress <HugeiconsIcon icon={ArrowRight01Icon} size={12} color="currentColor" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className="rounded-xl bg-[#F8F8F7] border border-[#F0F0F0] px-3 py-2.5">
          <p className="text-[9px] text-[#999] uppercase tracking-wide font-label mb-1">Score</p>
          <p className="text-base font-bold text-[#111] font-display">{score || '—'}</p>
          {percentage != null && <p className="text-[9px] text-[#999] font-label mt-0.5">{percentage}%</p>}
        </div>
        <div className="rounded-xl bg-[#F8F8F7] border border-[#F0F0F0] px-3 py-2.5">
          <p className="text-[9px] text-[#999] uppercase tracking-wide font-label mb-1">Target</p>
          <p className="text-base font-bold text-[#111] font-display">{targetScore ?? '—'}</p>
          {scoreGap != null && (
            <p className="text-[9px] text-[#999] font-label mt-0.5">
              {scoreGap > 0 ? `${scoreGap} to close` : `${Math.abs(scoreGap)} ahead`}
            </p>
          )}
          {scoreGap == null && projected != null && <p className="text-[9px] text-[#999] font-label mt-0.5">Projected {projected}</p>}
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl bg-[#FAFAF9] border border-[#F0F0F0] px-3 py-2.5">
        <HugeiconsIcon icon={Target01Icon} size={14} color="currentColor" />
        <div className="min-w-0">
          <p className="text-[9px] text-[#999] uppercase tracking-wide font-label mb-0.5">Focus</p>
          <p className="text-[12px] font-semibold text-[#333] leading-snug truncate">{weakTopic || 'Keep practising — no weak topic identified yet'}</p>
        </div>
      </div>
    </div>
  )
}
