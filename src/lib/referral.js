// Referral capture. An invite link `/?ref=<number>` is stored so it can be
// applied when a student registers, even across navigation.
const KEY = 'pending_ref'

export function captureRefFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search)
    const ref = (params.get('ref') || '').replace(/\D/g, '').slice(0, 6)
    if (ref) localStorage.setItem(KEY, ref)
  } catch {}
}

export function pendingRef() {
  try {
    return (localStorage.getItem(KEY) || '').replace(/\D/g, '').slice(0, 6)
  } catch {
    return ''
  }
}

export function clearPendingRef() {
  try { localStorage.removeItem(KEY) } catch {}
}

export function inviteLink(referralNo) {
  const base = (typeof window !== 'undefined' ? window.location.origin : 'https://www.274lab.com')
  const no = String(referralNo || '').replace(/\D/g, '')
  return no ? `${base}/?ref=${no}` : base
}

export function sponsorLink(studentId) {
  const base = (typeof window !== 'undefined' ? window.location.origin : 'https://www.274lab.com')
  const id = String(studentId || '')
  return id ? `${base}/?sponsor=${encodeURIComponent(id)}` : base
}
