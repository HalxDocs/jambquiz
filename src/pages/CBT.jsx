import { useEffect, useMemo, useRef, useState } from 'react'
import { apiGetPublic, apiPostPublic } from '../lib/api'
import SEO from '../components/seo/SEO'
import { downloadWeek } from '../lib/offlineCache'
import { useToastStore } from '../store/toast'

const DEFAULT_SUBJECTS = ['Mathematics', 'English Language', 'Physics', 'Chemistry']
const PER_SUBJECT = 10
const TOTAL_SECONDS = 60 * 60 // 60-min mock

// Timed standalone CBT mock. Graded server-side; does not consume a daily attempt.
export default function CBT({ student }) {
  const subjects = (student?.subjects && student.subjects.length ? student.subjects : DEFAULT_SUBJECTS).slice(0, 4)
  const [stage, setStage] = useState('intro') // intro | exam | result
  const [questions, setQuestions] = useState([]) // [{...q, subject}]
  const [answers, setAnswers] = useState({}) // id -> answer
  const answersRef = useRef({})
  const [activeSubject, setActiveSubject] = useState(subjects[0])
  const [secondsLeft, setSecondsLeft] = useState(TOTAL_SECONDS)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')
  const timerRef = useRef(null)

  const week = useRef('Week 1')
  useEffect(() => {
    apiGetPublic('/api/settings/active-week').then((r) => { if (r?.week) week.current = r.week }).catch(() => {})
  }, [])

  const start = async () => {
    setLoading(true); setErr('')
    try {
      const lists = await Promise.all(subjects.map(async (subj) => {
        const res = await apiGetPublic(`/api/questions?subject=${encodeURIComponent(subj)}&week=${encodeURIComponent(week.current)}`)
        const qs = (res?.questions || []).slice(0, PER_SUBJECT).map((q) => ({ ...q, subject: subj }))
        return qs
      }))
      const flat = lists.flat()
      if (!flat.length) throw new Error('No questions for this week yet.')
      setQuestions(flat); setAnswers({}); answersRef.current = {}; setSecondsLeft(TOTAL_SECONDS); setActiveSubject(subjects[0]); setStage('exam')
    } catch (e) { setErr(e?.message || 'Could not start') } finally { setLoading(false) }
  }

  // countdown
  useEffect(() => {
    if (stage !== 'exam') return
    timerRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) { clearInterval(timerRef.current); finish(); return 0 }
        return s - 1
      })
    }, 1000)
    return () => clearInterval(timerRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage])

  const subjectQuestions = useMemo(() => questions.filter((q) => q.subject === activeSubject), [questions, activeSubject])
  const answeredCount = Object.keys(answers).length

  const choose = (qid, ans) => setAnswers((a) => { const n = { ...a, [qid]: ans }; answersRef.current = n; return n })

  const finish = async () => {
    clearInterval(timerRef.current)
    setLoading(true)
    try {
      const payload = questions.map((q) => ({ questionId: q.id, answer: answersRef.current[q.id] ?? -1 }))
      const res = await apiPostPublic('/api/diagnostic/grade', { answers: payload })
      const r = res?.result || null
      // per-subject breakdown
      const perSubject = {}
      ;(r?.items || []).forEach((it) => {
        const subj = it.subject || 'Other'
        if (!perSubject[subj]) perSubject[subj] = { correct: 0, total: 0 }
        perSubject[subj].total++
        if (it.correct) perSubject[subj].correct++
      })
      setResult({ ...r, perSubject }); setStage('result')
    } catch (e) { setErr(e?.message || 'Could not grade'); setStage('result') } finally { setLoading(false) }
  }

  const mmss = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`

  return (
    <>
      <SEO title="JAMB CBT Mock Simulation" description="Timed 4-subject CBT mock. Real exam format. No sign-up." />
      <div className="min-h-screen bg-[#F8F8F7] px-4 py-8">
        <div className="max-w-md mx-auto">
          <a href="/" className="inline-flex items-center gap-1 text-[11px] text-[#888] hover:text-[#111] font-label mb-4 transition-colors">← Back home</a>
          {stage === 'intro' && (
            <div className="bg-white border border-[#EBEBEB] rounded-2xl p-6 text-center">
              <p className="text-4xl mb-2">🖥️</p>
              <h1 className="text-2xl font-bold text-[#111] font-display mb-2">JAMB CBT mock</h1>
              <p className="text-sm text-[#888] font-label mb-1">{subjects.join(' · ')}</p>
              <p className="text-xs text-[#999] font-label mb-4">{PER_SUBJECT} questions/subject · {TOTAL_SECONDS / 60} min · timed</p>
              <button onClick={async () => { try { const p = await downloadWeek(week.current, subjects); setErr(''); useToastStore.getState().showToast(`Saved ${p.questions.length} for offline`, 'success') } catch { setErr('Could not download for offline') } }} className="w-full mb-2 bg-white border border-[#EBEBEB] text-[#111] rounded-xl py-2.5 text-xs font-bold font-display">⬇ Download for offline</button>
              <a href="/offline" className="block text-[10px] text-[#888] font-label mt-1 mb-1">View offline downloads →</a>
              <button onClick={start} disabled={loading} className="w-full bg-[#111] text-white rounded-xl py-3.5 text-sm font-bold font-display disabled:opacity-50">
                {loading ? 'Loading…' : 'Start timed mock'}
              </button>
              {err && <p className="text-xs text-red-500 font-label mt-3">{err}</p>}
            </div>
          )}

          {stage === 'exam' && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] text-[#999] font-label">{answeredCount}/{questions.length} answered</span>
                <span className={`text-sm font-bold font-display ${secondsLeft < 300 ? 'text-red-500' : 'text-[#111]'}`}>⏱ {mmss}</span>
              </div>
              {/* subject tabs */}
              <div className="flex gap-1.5 mb-3 overflow-x-auto">
                {subjects.map((subj) => (
                  <button key={subj} onClick={() => setActiveSubject(subj)}
                    className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg whitespace-nowrap ${activeSubject === subj ? 'bg-[#111] text-white' : 'bg-white border border-[#EBEBEB] text-[#555]'}`}>
                    {subj}
                  </button>
                ))}
              </div>
              <div className="space-y-3">
                {subjectQuestions.map((q, i) => (
                  <div key={q.id} className="bg-white border border-[#EBEBEB] rounded-xl p-4">
                    <p className="text-[10px] text-[#999] font-label mb-1">Q{i + 1}</p>
                    <p className="text-[14px] font-semibold text-[#111] font-body leading-snug mb-2">{q.question}</p>
                    {q.image && <img src={q.image} alt="" className="mb-2 max-h-40 w-full object-contain rounded-lg border border-[#EBEBEB]" />}
                    <div className="space-y-1.5">
                      {(q.options || []).map((opt, oi) => (
                        <button key={oi} onClick={() => choose(q.id, oi)}
                          className={`w-full text-left px-3 py-2 rounded-lg border text-sm font-body ${answers[q.id] === oi ? 'border-[#111] bg-[#111] text-white' : 'border-[#EBEBEB] text-[#111]'}`}>
                          <span className="font-bold mr-2">{String.fromCharCode(65 + oi)}.</span>{opt}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <button onClick={finish} disabled={loading} className="w-full mt-4 bg-green-600 text-white rounded-xl py-3.5 text-sm font-bold font-display disabled:opacity-50">
                {loading ? 'Grading…' : 'Submit & grade'}
              </button>
            </div>
          )}

          {stage === 'result' && (
            <div className="space-y-4">
              <div className="bg-[#111] text-white rounded-2xl p-6 text-center">
                <p className="text-[10px] font-semibold text-[#666] uppercase tracking-[0.2em] font-label mb-1">Predicted JAMB</p>
                <p className="text-5xl font-bold font-display text-[#F5C518]">{result?.scorePercent != null ? result.scorePercent * 4 : '—'}</p>
                <p className="text-xs text-[#888] font-label mt-1">{result?.correct}/{result?.total} correct · {result?.scorePercent}%</p>
                <p className="text-[11px] text-[#AAA] font-label mt-2">Rough estimate; full-length practice + timing sharpens it. Percentile not shown (not enough population data).</p>
              </div>
              {result?.perSubject && (
                <div className="bg-white border border-[#EBEBEB] rounded-2xl p-4 space-y-2">
                  {Object.entries(result.perSubject).map(([subj, v]) => (
                    <div key={subj} className="flex justify-between text-[12px]">
                      <span className="font-semibold text-[#111]">{subj}</span>
                      <span className="text-[#888]">{v.correct}/{v.total}</span>
                    </div>
                  ))}
                </div>
              )}
              {err && <p className="text-xs text-red-500 font-label">{err}</p>}
              <button onClick={() => { setStage('intro'); setResult(null) }} className="w-full bg-[#111] text-white rounded-xl py-3 text-sm font-bold font-display">New mock</button>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
