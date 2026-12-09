import { HugeiconsIcon } from '@hugeicons/react'
import { Calendar01Icon, Timer01Icon } from '@hugeicons/core-free-icons'

function timeLeftParts(timeLeft = {}) {
  return {
    days: Math.max(0, Number(timeLeft.days) || 0),
    hours: Math.max(0, Number(timeLeft.hours) || 0),
    mins: Math.max(0, Number(timeLeft.mins) || 0),
  }
}

function countdownText(timeLeft = {}) {
  const { days, hours, mins } = timeLeftParts(timeLeft)
  const parts = []
  if (days > 0) parts.push(`${days} day${days === 1 ? '' : 's'}`)
  if (hours > 0) parts.push(`${hours} hour${hours === 1 ? '' : 's'}`)
  if (parts.length === 0 && mins > 0) parts.push(`${mins} min${mins === 1 ? '' : 's'}`)
  if (parts.length === 0) return 'Starting soon'
  return `${parts.join(' ')} to go`
}

export default function WeeklyTestCard({ currentWeek, quizTime, quizDates, timeLeft, theme }) {
  return (
    <div className="bg-white border border-[#EBEBEB] rounded-2xl p-5 mb-4 shadow-sm">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${theme?.bg || 'bg-[#111]'} text-white`}>
            <HugeiconsIcon icon={Calendar01Icon} size={17} color="currentColor" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#111] font-display">Weekly test</p>
            <p className="text-[10px] text-[#888] font-label mt-0.5">One-hour test · Saturday/Sunday</p>
          </div>
        </div>
        <span className="text-[11px] font-semibold text-[#888] bg-[#F3F3F2] px-2.5 py-1 rounded-lg font-label shrink-0">{currentWeek}</span>
      </div>

      {quizTime ? (
        <div className="rounded-xl bg-green-50 border border-green-200 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-bold text-green-700 font-display">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            Weekly test is LIVE
          </div>
          <p className="text-[11px] text-green-700 font-label mt-1.5">Open now · once per day</p>
        </div>
      ) : (
        <div>
          <div className="flex items-center gap-2 text-[10px] text-[#888] uppercase tracking-[0.16em] font-label mb-3">
            <HugeiconsIcon icon={Timer01Icon} size={13} color="currentColor" />
            Countdown
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[#111] font-display leading-tight" aria-live="polite">
            {countdownText(timeLeft)}
          </p>
          {Array.isArray(quizDates?.dates) && quizDates.dates.length > 0 ? (
            <p className="text-[10px] text-[#AAA] font-label mt-2 truncate">
              Next scheduled slot shown from this week’s schedule
            </p>
          ) : null}
        </div>
      )}
    </div>
  )
}
