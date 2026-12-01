import { useState } from 'react'
import { apiPost } from '../lib/api'
import SEO from '../components/seo/SEO'

// Public sponsor page: a parent or anyone can pay a student's subscription
// without an account. Paystack fulfils via webhook.
export default function Sponsor() {
  const studentId = (() => {
    try { return new URLSearchParams(window.location.search).get('sponsor') || '' } catch { return '' }
  })()
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')

  const pay = async () => {
    if (!studentId || loading) return
    setLoading(true); setErr('')
    try {
      const callbackUrl = window.location.origin + '/'
      const res = await apiPost('/api/sponsor', { studentId, callbackUrl })
      if (res?.authorization_url) { window.location.href = res.authorization_url; return }
      throw new Error(res?.error || 'Could not start payment')
    } catch (e) {
      setErr(e?.message || 'Could not start payment')
      setLoading(false)
    }
  }

  return (
    <>
      <SEO title="Sponsor a JAMB student" />
      <div className="min-h-screen bg-[#F8F8F7] flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-white border border-[#EBEBEB] rounded-2xl p-6 text-center">
          <p className="text-4xl mb-2">🎓</p>
          <h1 className="text-xl font-bold text-[#111] font-display mb-1">Sponsor a JAMB student</h1>
          <p className="text-sm text-[#888] font-label mb-4">
            Pay <span className="font-bold text-[#111]">₦800</span> to unlock one month of full access for the student. You don't need an account.
          </p>
          {!studentId ? (
            <p className="text-sm text-red-500 font-label">Missing student link.</p>
          ) : (
            <button onClick={pay} disabled={loading}
              className="w-full bg-[#111] text-white rounded-xl py-3.5 text-sm font-bold font-display hover:bg-[#222] active:scale-[0.99] transition-all disabled:opacity-50">
              {loading ? 'Starting…' : 'Pay ₦800 with Paystack'}
            </button>
          )}
          {err && <p className="text-xs text-red-500 font-label mt-3">{err}</p>}
          <p className="text-[10px] text-[#AAA] font-label mt-4">Secure payment via Paystack. The student gets access automatically.</p>
        </div>
      </div>
    </>
  )
}
