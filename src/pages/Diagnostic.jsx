import { useState } from 'react'
import { apiGetPublic, apiPostPublic } from '../lib/api'
import SEO from '../components/seo/SEO'

// Public no-login JAMB diagnostic. Lead magnet + SEO. Server grades.
export default function Diagnostic() {
  const [stage, setStage] = useState('intro') // intro | quiz | result
  const [questions, setQuestions] = useState([])
  const [idx, setIdx] = useState(0)
  const [picks, setPicks] = useState({}) // questionId -> answer
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')

  const start = async () => {
    setLoading(true); setErr('')
    try {
      const res = await apiGetPublic('/api/diagnostic?limit=10')
      const qs = res?.questions || []
      if (!qs.length) throw new Error('No questions available right now.')
      setQuestions(qs); setIdx(0); setPicks({}); setStage('quiz')
    } catch (e) { setErr(e?.message || 'Could not start') } finally { setLoading(false) }
  }

  const choose = (qid, ans) => setPicks((p) => ({ ...p, [qid]: ans }))
  const current = questions[idx]
  const answered = current ? picks[current.id] != null : false

  const next = () => {
    if (idx + 1 < questions.length) setIdx(idx + 1)
    else finish()
  }

  const finish = async () => {
    setLoading(true)
    try {
      const answers = questions.map((q) => ({ questionId: q.id, answer: picks[q.id] ?? -1 }))
      const res = await apiPostPublic('/api/diagnostic/grade', { answers })
      setResult(res?.result || null); setStage('result')
    } catch (e) { setErr(e?.message || 'Could not grade') } finally { setLoading(false) }
  }

  return (
    <>
      <SEO title="Free JAMB Readiness Check — 274Lab" description="Answer 10 JAMB questions, no sign-up. Get an honest projected score in 2 minutes." />
      <div className="min-h-screen bg-[#F8F8F7] px-4 py-10">
        <div className="max-w-md mx-auto">
          <a href="/" className="inline-flex items-center gap-1 text-[11px] text-[#888] hover:text-[#111] font-label mb-4 transition-colors">← Back home</a>
          {stage === 'intro' && (
            <div className="bg-white border border-[#EBEBEB] rounded-2xl p-6 text-center">
              <p className="text-4xl mb-2">🎯</p>
              <h1 className="text-2xl font-bold text-[#111] font-display mb-2">Free JAMB readiness check</h1>
              <p className="text-sm text-[#888] font-label mb-4">10 real JAMB-style questions. No sign-up. Honest projected score in 2 minutes.</p>
              <button onClick={start} disabled={loading} className="w-full bg-[#111] text-white rounded-xl py-3.5 text-sm font-bold font-display disabled:opacity-50">
                {loading ? 'Loading…' : 'Start check'}
              </button>
              {err && <p className="text-xs text-red-500 font-label mt-3">{err}</p>}
            </div>
          )}

          {stage === 'quiz' && current && (
            <div className="bg-white border border-[#EBEBEB] rounded-2xl p-5">
              <div className="flex justify-between text-[11px] text-[#999] font-label mb-3">
                <span>{current.subject}</span><span>{idx + 1} / {questions.length}</span>
              </div>
              <p className="text-[15px] font-semibold text-[#111] font-body leading-snug mb-3">{current.question}</p>
              {current.image && <img src={current.image} alt="" className="mb-3 max-h-40 w-full object-contain rounded-lg border border-[#EBEBEB]" />}
              <div className="space-y-2 mb-4">
                {(current.options || []).map((opt, oi) => (
                  <button key={oi} onClick={() => choose(current.id, oi)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl border text-sm font-body transition-all ${picks[current.id] === oi ? 'border-[#111] bg-[#111] text-white' : 'border-[#EBEBEB] text-[#111] hover:border-[#CCC]'}`}>
                    <span className="font-bold mr-2">{String.fromCharCode(65 + oi)}.</span>{opt}
                  </button>
                ))}
              </div>
              <button onClick={next} disabled={!answered || loading} className="w-full bg-[#111] text-white rounded-xl py-3 text-sm font-bold font-display disabled:opacity-40">
                {loading ? '…' : idx + 1 < questions.length ? 'Next' : 'See my score'}
              </button>
            </div>
          )}

          {stage === 'result' && result && (
            <div className="space-y-4">
              <div className="bg-[#111] text-white rounded-2xl p-6 text-center">
                <p className="text-[10px] font-semibold text-[#666] uppercase tracking-[0.2em] font-label mb-1">Projected JAMB</p>
                <p className="text-5xl font-bold font-display text-[#F5C518]">{result.projectedJamb}</p>
                <p className="text-xs text-[#888] font-label mt-1">{result.correct}/{result.total} correct · {result.scorePercent}%</p>
                <p className="text-[11px] text-[#AAA] font-label mt-3">This is a rough estimate from 10 questions. A full timed mock is the real test.</p>
              </div>
              <div className="space-y-2">
                {(result.items || []).map((it, i) => (
                  <div key={it.questionId || i} className="bg-white border border-[#EBEBEB] rounded-xl p-3 text-[12px]">
                    <p className="font-semibold text-[#111]">{it.correct ? '✓' : '✗'} {it.subject}</p>
                    {!it.correct && <p className="text-[#888] mt-1">Correct answer: {String.fromCharCode(65 + it.correctAnswer)}</p>}
                    {it.explanation && <p className="text-[#999] mt-1 font-label">{it.explanation}</p>}
                  </div>
                ))}
              </div>
              <a href="/" className="block w-full bg-[#25D366] text-white rounded-xl py-3.5 text-sm font-bold font-display text-center">
                Get full daily practice free →
              </a>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
