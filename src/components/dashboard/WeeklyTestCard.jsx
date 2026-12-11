import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowRight01Icon, Calendar01Icon, CheckmarkCircle02Icon, LockIcon, Timer01Icon } from '@hugeicons/core-free-icons'

function timeLeftParts(timeLeft = {}) {
  return {
    days: Math.max(0, Number(timeLeft.days) || 0),
    hours: Math.max(0, Number(timeLeft.hours) || 0),
    mins: Math.max(0, Number(timeLeft.mins) || 0),
  }
}

export default function WeeklyTestCard({ currentWeek, quizTime, quizDates, timeLeft, theme, onStart, done }) {
  const { days, hours, mins } = timeLeftParts(timeLeft)

  return (
    <div className="bg-white border border-[#EBEBEB] rounded-2xl p-5 mb-4 shadow-sm">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${theme?.bg || 'bg-[#111]'} text-white`}>
            <HugeiconsIcon icon={Calendar01Icon} size={17} color="currentColor" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#111] font-display">Weekly CBT</p>
            <p className="text-[10px] text-[#888] font-label mt-0.5">One-hour test · Sat/Sun 5PM · once per day</p>
          </div>
        </div>
        <span className="text-[11px] font-semibold text-[#888] bg-[#F3F3F2] px-2.5 py-1 rounded-lg font-label shrink-0">{currentWeek}</span>
      </div>

      {quizTime ? (
        <div className="rounded-xl bg-green-50 border border-green-200 px-4 py-3 mb-3">
          <div className="flex items-center gap-2 text-sm font-bold text-green-700 font-display">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            Weekly CBT is LIVE
          </div>
          <p className="text-[11px] text-green-700 font-label mt-1.5">Open now · choose this or the daily test</p>
        </div>
      ) : (
        <div className="mb-4">
          <div className="flex items-center gap-2 text-[10px] text-[#888] uppercase tracking-[0.16em] font-label mb-3">
            <HugeiconsIcon icon={Timer01Icon} size={13} color="currentColor" />
            Countdown
          </div>

          {/* Original Day / Hr / Min countdown, kept simple. */}
          <div className="flex items-end gap-3 mb-3" aria-live="polite" aria-label={`${days} days ${hours} hours ${mins} minutes left`}>
            {days > 0 && (
              <div className="min-w-[44px]">
                <span className="text-2xl font-bold text-[#111] font-display leading-none">{days}</span>
                <span className="block text-[9px] text-[#999] font-label mt-1.5 uppercase tracking-wide">Day{days === 1 ? '' : 's'}</span>
              </div>
            )}
            <div className="min-w-[44px]">
              <span className="text-2xl font-bold text-[#111] font-display leading-none">{hours}</span>
              <span className="block text-[9px] text-[#999] font-label mt-1.5 uppercase tracking-wide">Hr{hours === 1 ? '' : 's'}</span>
            </div>
            <div className="min-w-[44px]">
              <span className="text-2xl font-bold text-[#111] font-display leading-none">{mins}</span>
              <span className="block text-[9px] text-[#999] font-label mt-1.5 uppercase tracking-wide">Min{mins === 1 ? '' : 's'}</span>
            </div>
          </div>
          <p className="text-[11px] text-[#777] font-label leading-relaxed">
            {days > 0 ? `${days} day${days === 1 ? '' : 's'} ` : ''}
            {hours > 0 || days > 0 ? `${hours} hour${hours === 1 ? '' : 's'} ` : ''}
            {mins > 0 || hours > 0 || days > 0 ? `${mins} min${mins === 1 ? '' : 's'} ` : ''}
            left for next one-hour quiz
          </p>
        </div>
      )}

      {done ? (
        <div className="w-full rounded-xl py-3 px-4 text-center bg-[#F3F3F2] text-[#777] text-[12px] font-bold font-label inline-flex items-center justify-center gap-2">
          <HugeiconsIcon icon={CheckmarkCircle02Icon} size={15} color="currentColor" />
          All done today
        </div>
      ) : !quizTime ? (
        <button
          type="button"
          disabled
          aria-disabled="true"
          className="w-full rounded-xl py-3.5 px-3 text-[12px] font-bold text-[#AAA] bg-[#F3F3F2] border border-[#EBEBEB] cursor-not-allowed opacity-70 font-display inline-flex items-center justify-center gap-2"
        >
          <HugeiconsIcon icon={LockIcon} size={15} color="currentColor" />
          Start Test · Saturday/Sunday 5PM
        </button>
      ) : (
        <button
          type="button"
          onClick={onStart}
          className={`w-full ${theme?.bg || 'bg-[#111]'} text-white rounded-xl py-3.5 text-sm font-bold ${theme?.hoverBg || 'hover:bg-[#222]'} active:scale-[0.99] transition-all font-display inline-flex items-center justify-center gap-2`}
        >
          Start Test
          <HugeiconsIcon icon={ArrowRight01Icon} size={15} color="currentColor" />
        </button>
      )}
    </div>
  )
}
