import { useEffect, useRef, useState } from 'react'
import { apiPost } from '../lib/api'
import SEO from '../components/seo/SEO'

// Shortened daily test. Any time, once per day. Ten minutes, twelve questions
// — three random questions from each of your four subjects. Separate from the
// Saturday/Sunday one-hour test; extra practice on days without it.

const PER_SUBJECT = 3
const SUBJECTS_NEEDED = 4
const TOTAL_SECONDS = 10 * 60

const DEFAULT_SUBJECTS = ['Mathematics', 'English Language', 'Physics', 'Chemistry']
const FALLBACK_SUBJECTS = [
  'Mathematics', 'English Language', 'Physics', 'Chemistry', 'Biology',
  'Government', 'Economics', 'Commerce', 'Literature in English',
  'Christian Religious Studies', 'Islamic Religious Studies',
]

function shuffled(list) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function pickSubjects(enrolled = []) {
  const out = []
  for (const s of enrolled) {
    if (s && !out.includes(s)) out.push(s)
    if (out.length === SUBJECTS_NEEDED) break
  }
  if (out.length < SUBJECTS_NEEDED) {
    const pool = out.length ? FALLBACK_SUBJECTS : DEFAULT_SUBJECTS
    for (const s of shuffled(pool)) {
      if (!out.includes(s)) out.push(s)
      if (out.length === SUBJECTS_NEEDED) break
    }
  }
  return out.slice(0, SUBJECTS_NEEDED)
}

export default function Trivia({ student }) {
  const [stage, setStage] = useState('intro') // intro | quiz | result
  const [questions, setQuestions] = useState([]) // [{...q, subject}]
  const [answers, setAnswers] = useState({}) // id -> picked
  const answersRef = useRef({})
  const questionsRef = useRef([])
  const sessionRef = useRef('')
  const [secondsLeft, setSecondsLeft] = useState(TOTAL_SECONDS)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')
  const [alreadyAttempted, setAlreadyAttempted] = useState(false)
  const timerRef = useRef(null)

  const subjects = pickSubjects(student?.subjects)

  const start = async () => {
    if (!student?.id) { setErr('Sign in first to take today’s test.'); return }
    setLoading(true); setErr('')
    try {
      const res = await apiPost('/api/trivia/start', { subjects })
      const flat = (res?.questions || []).map((q) => ({ ...q, subject: q.subject || '' }))
      if (res?.alreadyAttempted) {
        setQuestions(flat); questionsRef.current = flat
        setResult(res.result || { total: 0, correct: 0, scorePercent: 0, items: [] })
        setAlreadyAttempted(true); setStage('result')
        return
      }
      if (!flat.length) throw new Error('No questions available right now. Check back later.')
      sessionRef.current = res?.sessionId || ''
      setQuestions(flat); questionsRef.current = flat
      setAnswers({}); answersRef.current = {}
      setSecondsLeft(TOTAL_SECONDS); setStage('quiz')
    } catch (e) { setErr(e?.message || 'Could not start') } finally { setLoading(false) }
  }

  // countdown
  useEffect(() => {
    if (stage !== 'quiz') return
    timerRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) { clearInterval(timerRef.current); finish(); return 0 }
        return s - 1
      })
    }, 1000)
    return () => clearInterval(timerRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage])

  const choose = (qid, ans) => setAnswers((a) => { const n = { ...a, [qid]: ans }; answersRef.current = n; return n })

  const finish = async () => {
    clearInterval(timerRef.current)
    if (!sessionRef.current) return
    setLoading(true); setErr('')
    try {
      const payload = questionsRef.current.map((q) => ({ questionId: q.id, answer: answersRef.current[q.id] ?? -1 }))
      const res = await apiPost('/api/trivia/submit', { sessionId: sessionRef.current, answers: payload })
      setResult(res?.result || null); setStage('result'); setAlreadyAttempted(true)
    } catch (e) { setErr(e?.message || 'Could not grade'); setStage('result') } finally { setLoading(false) }
  }

  const answeredCount = Object.keys(answers).length
  const mmss = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`
  const totalQs = questions.length || SUBJECTS_NEEDED * PER_SUBJECT
  const correctCount = result?.correct ?? 0
  const resultTotal = result?.total ?? totalQs
  const scorePercent = result?.scorePercent ?? 0
  const byId = Object.fromEntries((result?.items || []).map((it) => [it.questionId, it]))

  return (
    <>
      <SEO title="Daily 10-Minute Test — 274Lab" description="Every day, any time, once. Ten minutes, twelve questions: three random questions from each of your four subjects." />
      <div className="min-h-screen bg-[#F8F8F7] px-4 py-8">
        <div className="max-w-md mx-auto">
          <a href="/" className="inline-flex items-center gap-1 text-[11px] text-[#888] hover:text-[#111] font-label mb-4 transition-colors">← Back home</a>

          {stage === 'intro' && (
            <div className="bg-white border border-[#EBEBEB] rounded-2xl p-6 text-center">
              <p className="text-4xl mb-2">⚡</p>
              <h1 className="text-2xl font-bold text-[#111] font-display mb-2">Today’s test</h1>
              <p className="text-sm text-[#888] font-label mb-1">Weekday test shortened · ten minutes</p>
              <p className="text-xs text-[#999] font-label mb-4">
                12 random questions — 3 from each of your 4 subjects. Any time, <span className="font-bold text-[#555]">once per day</span>. Fresh questions tomorrow. On Saturday & Sunday, the one-hour test is separate.
              </p>
              <p className="text-[10px] text-[#AAA] font-label mb-4">Subjects: {subjects.join(' · ')}</p>

              {!student?.id ? (
                <>
                  <a href="/" className="block w-full bg-[#111] text-white rounded-xl py-3.5 text-sm font-bold font-display">Sign in to start</a>
                  <p className="text-xs text-red-500 font-label mt-3">{err}</p>
                </>
              ) : (
                <>
                  <button onClick={start} disabled={loading} className="w-full bg-[#111] text-white rounded-xl py-3.5 text-sm font-bold font-display disabled:opacity-50">
                    {loading ? 'Loading…' : 'Start test'}
                  </button>
                  {err && <p className="text-xs text-red-500 font-label mt-3">{err}</p>}
                </>
              )}
            </div>
          )}

          {stage === 'quiz' && (
            <>
              <div className="flex items-center justify-between mb-3">
                <span className={`text-sm font-bold font-display ${secondsLeft <= 60 ? 'text-red-500' : 'text-[#111]'}`}>{mmss}</span>
                <span className="text-[11px] text-[#999] font-label">{answeredCount}/{questions.length} answered</span>
                <button onClick={finish} disabled={loading} className="text-[11px] font-bold px-3 py-1.5 rounded-lg bg-[#111] text-white disabled:opacity-50">Finish</button>
              </div>

              <div className="space-y-3">
                {questions.map((q, qi) => (
                  <div key={q.id} className="bg-white border border-[#EBEBEB] rounded-2xl p-4">
                    <div className="flex justify-between text-[10px] text-[#999] font-label mb-2">
                      <span>{q.subject}</span><span>{qi + 1} / {questions.length}</span>
                    </div>
                    {q.passage && <p className="text-[11px] text-[#666] font-body bg-[#F8F8F7] rounded-lg p-2.5 mb-2 leading-snug">{q.passage}</p>}
                    <p className="text-[14px] font-semibold text-[#111] font-body leading-snug mb-2">{q.question}</p>
                    {q.image && <img src={q.image} alt="" className="mb-2 max-h-36 w-full object-contain rounded-lg border border-[#EBEBEB]" />}
                    <div className="space-y-1.5">
                      {(q.options || []).map((opt, oi) => (
                        <button key={oi} onClick={() => choose(q.id, oi)}
                          className={`w-full text-left px-3 py-2 rounded-xl border text-[13px] font-body transition-all ${answers[q.id] === oi ? 'border-[#111] bg-[#111] text-white' : 'border-[#EBEBEB] text-[#111] hover:border-[#CCC]'}`}>
                          <span className="font-bold mr-1.5">{String.fromCharCode(65 + oi)}.</span>{opt}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {stage === 'result' && (
            <>
              <div className="bg-white border border-[#EBEBEB] rounded-2xl p-6 text-center mb-4">
                <h1 className="text-2xl font-bold text-[#111] font-display mb-1">{correctCount}/{resultTotal}</h1>
                <p className="text-sm text-[#888] font-label mb-1">{scorePercent}% correct{alreadyAttempted ? ' today' : ''}</p>
                {err && <p className="text-xs text-red-500 font-label">{err}</p>}
                <p className="text-[11px] text-[#999] font-label mt-3">You can’t retake today. Fresh random test tomorrow.</p>
                <div className="mt-4">
                  <a href="/" className="block w-full border border-[#E5E5E5] text-[#555] rounded-xl py-3 text-sm font-bold font-display">Home</a>
                </div>
              </div>

              <div className="space-y-3">
                {questions.map((q, qi) => {
                  const it = byId[q.id]
                  const picked = it?.answer ?? answers[q.id] ?? -1
                  const correctAns = it?.correctAnswer ?? -1
                  const ok = !!it?.correct
                  return (
                    <div key={q.id} className={`bg-white border rounded-2xl p-4 ${ok ? 'border-green-300' : 'border-red-300'}`}>
                      <div className="flex justify-between text-[10px] text-[#999] font-label mb-2">
                        <span>{q.subject}</span><span>{ok ? '✓ Correct' : picked === -1 ? '— Unanswered' : '✗ Wrong'}</span>
                      </div>
                      <p className="text-[13px] font-semibold text-[#111] font-body leading-snug mb-2"><span className="text-[#AAA] mr-1.5">{qi + 1}.</span>{q.question}</p>

                      {!ok && (
                        <>
                          {picked >= 0 && (
                            <p className="text-[12px] text-red-600 font-label mb-1">
                              You picked {String.fromCharCode(65 + picked)}{q.options?.[picked] ? `. ${q.options[picked]}` : ''}
                            </p>
                          )}
                          {correctAns >= 0 && (
                            <p className="text-[12px] text-green-700 font-label mb-1">
                              Correct answer {String.fromCharCode(65 + correctAns)}{q.options?.[correctAns] ? `. ${q.options[correctAns]}` : ''}
                            </p>
                          )}
                        </>
                      )}
                      {ok && correctAns >= 0 && q.options?.[correctAns] && (
                        <p className="text-[12px] text-green-700 font-label mb-1">
                          Answer {String.fromCharCode(65 + correctAns)}. {q.options[correctAns]}
                        </p>
                      )}
                      {it?.explanation && <p className="text-[11px] text-[#888] font-label mt-1.5 leading-relaxed">{it.explanation}</p>}
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  )
}
