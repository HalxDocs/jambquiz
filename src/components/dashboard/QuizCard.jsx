export default function QuizCard({
  currentWeek,
  quizTime, // legacy prop; scheduled tests are available anytime once per day
  quizDates,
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
    <div className="bg-white border border-[#EBEBEB] rounded-2xl p-5 mb-4">
      <div className="flex justify-between items-center mb-4">
        <p className="text-sm font-bold text-[#111] font-display">This Week's Quiz</p>
        <span className="text-[11px] font-semibold text-[#888] bg-[#F3F3F2] px-2.5 py-1 rounded-lg font-label">{currentWeek}</span>
      </div>

      <div className="flex items-center gap-2 mb-3">
        <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
        <p className="text-sm font-bold text-green-700 font-display">
          {weekend ? 'Saturday/Sunday test' : 'Weekday test'} · {testLength}
        </p>
      </div>
      <p className="text-xs text-[#888] mb-4 font-label">
        {testShape}. Any time today, once per day. {weekend ? 'One-hour test' : 'Shortened weekday test'}.
      </p>

      {done ? (
        <div className="bg-[#F3F3F2] rounded-xl p-3 text-center">
          <p className="text-sm font-bold text-[#111] font-display mb-0.5">All done!</p>
          <p className="text-xs text-[#888] font-label">You've completed today's test. Come back tomorrow.</p>
          {todaySubjectsAttempted.length > 0 && (
            <div className="mb-3 mt-3 flex flex-wrap justify-center gap-1.5">
              {todaySubjectsAttempted.map((s) => (
                <span key={s} className={`text-[10px] font-semibold ${theme.bg} text-white px-2 py-0.5 rounded-full font-label`}>✓ {s}</span>
              ))}
            </div>
          )}
        </div>
      ) : (
        <button onClick={onStartQuiz} className={`w-full ${theme.bg} text-white rounded-xl py-3.5 text-sm font-bold ${theme.hoverBg} active:scale-[0.99] transition-all font-display`}>
          Start {weekend ? '1-hour' : '10-minute'} Test →
        </button>
      )}
    </div>
  )
}
