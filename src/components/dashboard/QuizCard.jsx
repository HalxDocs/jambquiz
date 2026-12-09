import { HugeiconsIcon } from '@hugeicons/react'
import { CheckmarkCircle02Icon, FlashIcon } from '@hugeicons/core-free-icons'

// Separate shortened daily test. It is always available any time, once per day;
// scheduled weekly test countdowns are shown separately on WeeklyTestCard.
export default function QuizCard({
  currentWeek,
  quizTime, // legacy prop; daily test isn't tied to the weekly countdown
  quizDates, // legacy prop
  timeLeft, // legacy prop
  hasAttemptedAllSubjects,
  todaySubjectsAttempted = [],
  theme,
  onStartQuiz,
  onSubscribe,
}) {
  const today = new Date()
  const weekend = today.getDay() === 0 || today.getDay() === 6
  const testLength = weekend ? '1 hour' : '10 minutes'
  const testShape = weekend ? 'Full test' : '12 questions · 3 per subject'
  const attemptedToday = todaySubjectsAttempted.length > 0
  const done = attemptedToday || (weekend && hasAttemptedAllSubjects)

  return (
    <div className="bg-white border border-[#EBEBEB] rounded-2xl p-5 mb-4 shadow-sm">
      <div className="flex justify-between items-center mb-4">
        <div className="flex items-center gap-2.5">
          <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${theme?.bg || 'bg-[#111]'} text-white`}>
            <HugeiconsIcon icon={FlashIcon} size={17} color="currentColor" />
          </span>
          <div>
            <p className="text-sm font-bold text-[#111] font-display">Daily quiz</p>
            <p className="text-[10px] text-[#888] font-label mt-0.5">{testLength} · any time · once per day</p>
          </div>
        </div>
        <span className="text-[11px] font-semibold text-[#888] bg-[#F3F3F2] px-2.5 py-1 rounded-lg font-label shrink-0">{currentWeek}</span>
      </div>

      <p className="text-xs text-[#888] font-label mb-4">
        {testShape}. Fresh random test today; take it whenever you want.
      </p>

      {done ? (
        <div className="bg-[#F3F3F2] rounded-xl p-4 text-center">
          <div className="flex items-center justify-center gap-2 text-sm font-bold text-[#111] font-display mb-1">
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} color="currentColor" />
            All done!
          </div>
          <p className="text-xs text-[#888] font-label">You've completed today's test. Come back tomorrow.</p>
          {todaySubjectsAttempted.length > 0 && (
            <div className="mb-0 mt-3 flex flex-wrap justify-center gap-1.5">
              {todaySubjectsAttempted.map((s) => (
                <span key={s} className="text-[10px] font-semibold bg-[#111] text-white px-2 py-0.5 rounded-full font-label inline-flex items-center gap-1">
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} size={10} color="currentColor" /> {s}
                </span>
              ))}
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={onStartQuiz}
          className={`w-full ${theme?.bg || 'bg-[#111]'} text-white rounded-xl py-3.5 text-sm font-bold ${theme?.hoverBg || 'hover:bg-[#222]'} active:scale-[0.99] transition-all font-display inline-flex items-center justify-center gap-2`}
        >
          Start Quiz
          <HugeiconsIcon icon={FlashIcon} size={15} color="currentColor" />
        </button>
      )}
    </div>
  )
}
