import { useState } from 'react'
import { listOfflineWeeks, readWeek, clearWeek } from '../lib/offlineCache'
import SEO from '../components/seo/SEO'

// Offline practice from downloaded weeks. No grading offline.
export default function Offline() {
  const [weeks, setWeeks] = useState(() => listOfflineWeeks())
  const [view, setView] = useState(null) // {week, questions}

  const open = (week) => { const w = readWeek(week); if (w) setView(w) }
  const remove = (week) => { clearWeek(week); setWeeks(listOfflineWeeks()) }

  return (
    <>
      <SEO title="Offline practice" />
      <div className="min-h-screen bg-[#F8F8F7] px-4 py-8">
        <div className="max-w-md mx-auto">
          <a href="/" className="inline-flex items-center gap-1 text-[11px] text-[#888] hover:text-[#111] font-label mb-4 transition-colors">← Back home</a>
          <h1 className="text-2xl font-bold text-[#111] font-display mb-1">Offline practice</h1>
          <p className="text-[11px] text-[#999] font-label mb-4">Downloaded questions you can read + practise without internet. Grading needs to be online.</p>

          {!view && (
            weeks.length === 0 ? (
              <p className="text-sm text-[#999] font-label">No weeks downloaded. Use “Download for offline” while online.</p>
            ) : (
              <div className="space-y-2">
                {weeks.map((w) => (
                  <div key={w.week} className="bg-white border border-[#EBEBEB] rounded-xl p-3 flex items-center justify-between">
                    <button onClick={() => open(w.week)} className="text-left">
                      <p className="text-sm font-bold text-[#111]">{w.week}</p>
                      <p className="text-[10px] text-[#999] font-label">{w.count} questions · saved {w.savedAt ? new Date(w.savedAt).toLocaleDateString() : ''}</p>
                    </button>
                    <button onClick={() => remove(w.week)} className="text-[11px] text-red-500 font-label">Remove</button>
                  </div>
                ))}
              </div>
            )
          )}

          {view && (
            <div>
              <button onClick={() => setView(null)} className="text-[11px] text-[#888] font-label mb-3">← All weeks</button>
              <p className="text-sm font-bold text-[#111] mb-3">{view.week}</p>
              <div className="space-y-3">
                {(view.questions || []).map((q, i) => (
                  <div key={q.id || i} className="bg-white border border-[#EBEBEB] rounded-xl p-3">
                    <p className="text-[9px] text-[#999] font-label">{q.subject}</p>
                    <p className="text-[13px] font-semibold text-[#111] leading-snug mb-1.5">{q.question}</p>
                    <div className="space-y-1">
                      {(q.options || []).map((opt, oi) => (
                        <div key={oi} className="text-[12px] text-[#555] px-2 py-1 rounded-lg border border-[#F3F3F2]">
                          <span className="font-bold mr-1.5">{String.fromCharCode(65 + oi)}.</span>{opt}
                        </div>
                      ))}
                    </div>
                    {q.explanation && <p className="text-[10px] text-[#999] font-label mt-1.5">{q.explanation}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
