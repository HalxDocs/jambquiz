import { useState, useEffect, useRef, useMemo } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowLeft01Icon, ArrowRight01Icon, BandageIcon, BookOpen01Icon,
  CloudDownloadIcon, Coins01Icon, ComputerIcon,
  CrownIcon, FlashIcon, GridIcon, LockIcon, Mail01Icon, Moon01Icon,
  PlayIcon, SparklesIcon, Sun01Icon, Target01Icon,
} from '@hugeicons/core-free-icons'
import {
  listenActiveWeek, listenScores, getTopics, normalizeTopic,
  getAccessStatus, getConsistencyRank, listenQuizDates, WEEKS, logEvent,
  getStudentScores, getCoinBalance, getWeekGoats, listGoats, getStudentById,
} from '../store/useStore'
import { CARD_YELLOW_1, CARD_YELLOW_2, CARD_RED, computeCardLevel, isLifelinesEnabled } from '../store/constants'
import { registerPushNotifications, savePushSubscriptionToFirestore, saveNotificationStateToFirestore, subscribeWithCurrentKey } from '../services/pushNotifications'
import { useUserNotificationStore } from '../store/notificationStore'
import { useThemeStore } from '../store/theme'
import RankToast from '../components/dashboard/RankToast'
import PatchesModal from '../components/dashboard/PatchesModal'
import PatchTopicsModal from '../components/dashboard/PatchTopicsModal'
import SEO from '../components/seo/SEO'
import MedalTrack from '../components/dashboard/MedalTrack'
import CoinPill from '../components/ui/CoinPill'
import FeaturePopup from '../components/dashboard/FeaturePopup'
import SubscriptionBanner from '../components/dashboard/SubscriptionBanner'
import ExamGapCard from '../components/dashboard/ExamGapCard'
import QuestsCard from '../components/dashboard/QuestsCard'
import FriendStreakCard from '../components/dashboard/FriendStreakCard'
import KeyPointsCard from '../components/dashboard/KeyPointsCard'
import ScoreHero from '../components/dashboard/ScoreHero'
import TopicsList from '../components/dashboard/TopicsList'
import SubjectCard from '../components/dashboard/SubjectCard'
import QuizCard from '../components/dashboard/QuizCard'
import WeeklyTestCard from '../components/dashboard/WeeklyTestCard'
import AppealOverlay from '../components/dashboard/AppealOverlay'
import CardWarningPopup from '../components/dashboard/CardWarningPopup'
import { notificationScheduler } from '../services/notificationSchedular'
import { getCurrentRevisionBatch, revisionTopicKey, isRevisionCompleted } from '../lib/revisionQueue'
import { prefetch } from '../lib/prefetch'
import { getTimeUntilWeeklyTest, isWeeklyTestTimeReached } from '../lib/weeklySchedule'
import { needsIosInstall } from '../lib/platform'
import { isPromptDismissed, dismissPrompt } from '../lib/promptDismissal'

const RANK_BADGES = {
  gray: 'bg-[#1C1C1C] text-[#AAA] border-[#333]',
  yellow: 'bg-yellow-950 text-yellow-300 border-yellow-800',
  blue: 'bg-blue-950 text-blue-300 border-blue-800',
  purple: 'bg-purple-950 text-purple-300 border-purple-800',
  green: 'bg-green-950 text-green-300 border-green-800',
}

function isQuizTime(quizDates) {
  const now = Date.now()
  // Explicit admin window wins: used for free weeks and catch-up access.
  if (quizDates?.openFrom && quizDates?.openUntil) {
    const from = new Date(quizDates.openFrom).getTime()
    const until = new Date(quizDates.openUntil).getTime()
    if (!isNaN(from) && !isNaN(until)) return now >= from && now < until
  }
  const slots = Array.isArray(quizDates?.dates) && quizDates.dates.length
    ? quizDates.dates
    : [quizDates?.date1, quizDates?.date2].filter(Boolean)
  if (slots.length) {
    // 2 hours, matching the server's windowOpen. This used to be 1 hour, so the
    // dashboard showed "not now" for the whole second half of the live window.
    const WINDOW = 2 * 60 * 60 * 1000
    for (const d of slots) {
      if (!d) continue
      const t = new Date(d).getTime()
      if (now >= t && now < t + WINDOW) return true
    }
    return false
  }
  const nowD = new Date()
  const day = nowD.getDay()
  const h = nowD.getHours()
  const m = nowD.getMinutes()
  const mins = h * 60 + m
  return (day === 0 || day === 6) && mins >= 17 * 60 && mins < 19 * 60
}

function getTimeUntilQuiz(quizDates) {
  const now = Date.now()
  if (quizDates?.openFrom && quizDates?.openUntil) {
    const until = new Date(quizDates.openUntil).getTime()
    if (!isNaN(until)) {
      const diff = until - now
      if (diff <= 0) return { days: 0, hours: 0, mins: 0 }
      return {
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        mins: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
      }
    }
  }
  const slots = (Array.isArray(quizDates?.dates) && quizDates.dates.length
    ? quizDates.dates
    : [quizDates?.date1, quizDates?.date2].filter(Boolean)
  ).map((d) => new Date(d).getTime()).filter((t) => !isNaN(t))
  if (slots.length) {
    const upcoming = slots.filter((t) => t > now).sort((a, b) => a - b)
    if (!upcoming.length) return { days: 0, hours: 0, mins: 0 }
    const diff = upcoming[0] - now
    return {
      days: Math.floor(diff / (1000 * 60 * 60 * 24)),
      hours: Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
      mins: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
    }
  }
  const nowD = new Date()
  const day = nowD.getDay()
  const h = nowD.getHours()
  let daysUntil
  if (day === 6 && h < 17) daysUntil = 0
  else daysUntil = (6 - day + 7) % 7 || 7
  const target = new Date(nowD)
  target.setDate(nowD.getDate() + daysUntil)
  target.setHours(17, 0, 0, 0)
  const diff = target - nowD
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
    mins: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
  }
}

export default function Dashboard({ student, setView, setStudent, setSelectedSubjectDetail, setRetakeData, onRequestSignOut }) {
  const [quizDates, setQuizDates] = useState(null)
  const [quizTime, setQuizTime] = useState(false)
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, mins: 0 })
  const [scores, setScores] = useState([])
  const [currentWeek, setCurrentWeek] = useState('Week 1')
  const [weekTopics, setWeekTopics] = useState({})
  const [rankUpToast, setRankUpToast] = useState(null)
  const prevRankRef = useRef(null)
  const firstLoadRef = useRef(true)
  const rankToastRef = useRef(null)
  const patchesToastRef = useRef(null)

  const [patchesActive, setPatchesActive] = useState(() => localStorage.getItem('patches_active') === '1')
  // Simple home + progressive disclosure. Keep every feature; just don't put
  // every card on the first screen.
  const [dashboardSection, setDashboardSection] = useState('home') // home | patches | rewards | more
  const [currentPatchIdx, setCurrentPatchIdx] = useState(0)
  const [showPatchesModal, setShowPatchesModal] = useState(false)
  const [showPatchTopics, setShowPatchTopics] = useState(false)
  const [patchTopicNames, setPatchTopicNames] = useState({})
  const [selectedPatchSubjects, setSelectedPatchSubjectsLocal] = useState([])

  const [keyPointIdx, setKeyPointIdx] = useState(0)
  const [kpDismissed, setKpDismissed] = useState(false)
  const [patchesToast, setPatchesToast] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)

  const theme = useThemeStore((s) => s.theme)
  const isDark = theme === 'dark'
  const toggleTheme = useThemeStore((s) => s.toggleTheme)

  const [showAppeal, setShowAppeal] = useState(false)
  const [appealResolved, setAppealResolved] = useState(false)
  const [showCardWarning, setShowCardWarning] = useState(false)

  // Derived red-card state — safe even when student is null
  const missedStreak = student?.missedStreak || 0
  const isSuspended = student?.suspended || false
  const isRedCard = missedStreak >= CARD_RED || isSuspended

  useEffect(() => { if (isRedCard) setShowAppeal(true) }, [isRedCard])

  // Show error after 8 seconds if student data never arrives
  useEffect(() => {
    if (student?.id && typeof student === 'object') return
    const t = setTimeout(() => setLoadFailed(true), 8000)
    return () => clearTimeout(t)
  }, [student])
  useEffect(() => {
    if (missedStreak > 0 && !isRedCard) {
      setShowCardWarning(true)
    }
  }, [missedStreak, isRedCard])

  const handleAppealed = () => {
    setShowAppeal(false)
    setAppealResolved(true)
    if (setStudent) {
      setStudent({ ...student, missedStreak: 0, suspended: false })
    }
  }

  const [pushPermission, setPushPermission] = useState(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'denied'
  )
  // iOS only allows Web Push for a Home Screen install. App.jsx already shows a
  // global "Add to Home Screen" prompt on those devices, so the notification
  // banner stands down here to avoid two prompts stacking at the bottom.
  const [iosInstallNeeded, setIosInstallNeeded] = useState(false)
  useEffect(() => { setIosInstallNeeded(needsIosInstall()) }, [])
  const [pushPromptHidden, setPushPromptHidden] = useState(() => isPromptDismissed('push_prompt'))

  useEffect(() => {
    const unsubWeek = listenActiveWeek((week) => setCurrentWeek(week))
    const unsubScores = listenScores((allScores) => {
      const mine = [...allScores].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      setScores(mine)
      const { rank } = getConsistencyRank(mine)
      if (firstLoadRef.current) { prevRankRef.current = rank; firstLoadRef.current = false }
      else if (prevRankRef.current && rank !== prevRankRef.current) {
        setRankUpToast(rank); prevRankRef.current = rank
        clearTimeout(rankToastRef.current)
        rankToastRef.current = setTimeout(() => setRankUpToast(null), 5000)
      }
    }, student.id)
    return () => { unsubWeek(); unsubScores(); clearTimeout(rankToastRef.current) }
  }, [student])

  useEffect(() => {
    if (currentWeek && student?.subjects?.length) {
      notificationScheduler.start(currentWeek, student?.subjects || [], scores, student.id)
    }
    return () => notificationScheduler.stop()
  }, [currentWeek, student.id])

  useEffect(() => {
    if (!currentWeek) return
    const unsubDates = listenQuizDates(currentWeek, (dates) => { setQuizDates(dates); setQuizTime(isQuizTime(dates)); setTimeLeft(getTimeUntilQuiz(dates)) })
    const t = setInterval(() => { setQuizDates((prev) => { const qd = prev; setQuizTime(isQuizTime(qd)); setTimeLeft(getTimeUntilQuiz(qd)); return qd }) }, 10000)
    return () => { unsubDates(); clearInterval(t) }
  }, [currentWeek])

  useEffect(() => {
    let active = true
    getTopics(currentWeek).then((t) => { if (active) setWeekTopics(t || {}) }).catch(() => {})
    setKpDismissed(false); setKeyPointIdx(0)
    return () => { active = false }
  }, [currentWeek])

  useEffect(() => { if (!student?.id) return; logEvent(student.id, 'page_view', { page: 'dashboard' }) }, [student?.id])

  const [weekGoats, setWeekGoats] = useState([])
  const [showFeatures, setShowFeatures] = useState(false)
  useEffect(() => {
    if (!currentWeek) return
    if (!isLifelinesEnabled(currentWeek)) { setShowFeatures(false); return }
    try { if (localStorage.getItem('274lab_seen_lifelines_popup') !== '1') setShowFeatures(true) } catch { setShowFeatures(true) }
  }, [currentWeek])

  // Refresh full profile + coin balance (server is source of truth). This is
  // what unlocks paid features the moment a payment fulfills — even if the
  // webhook landed while the app was closed or on another screen.
  useEffect(() => {
    let active = true
    getStudentById(student.id)
      .then((fresh) => {
        if (active && fresh) {
          setStudent((prev) => {
            const merged = { ...fresh, coins: prev?.coins ?? fresh.coins }
            const prevUntil = prev?.subscriptionUntil ? new Date(prev.subscriptionUntil).getTime() : 0
            const freshUntil = fresh?.subscriptionUntil ? new Date(fresh.subscriptionUntil).getTime() : 0
            if (prevUntil > Date.now() && freshUntil <= Date.now()) {
              merged.subscriptionUntil = prev.subscriptionUntil
            }
            return merged
          })
        }
      })
      .catch(() => {})
    getCoinBalance(student.id)
      .then((r) => { if (active && r && r.ok) setStudent({ ...student, coins: r.coins, referralNo: r.referralNo || student.referralNo }) })
      .catch(() => {})
    return () => { active = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student.id])

  // GOATs assigned to the current week (professions shown, names hidden)
  useEffect(() => {
    if (!currentWeek) return
    let active = true
    ;(async () => {
      try {
        const [ids, all] = await Promise.all([getWeekGoats(currentWeek), listGoats()])
        if (!active) return
        const byId = Object.fromEntries(all.map((g) => [g.id, g]))
        setWeekGoats(ids.map((id) => byId[id]).filter(Boolean))
      } catch { if (active) setWeekGoats([]) }
    })()
    return () => { active = false }
  }, [currentWeek])

  useEffect(() => {
    if (!student?.id) return
    let stopped = false
    const refresh = async () => {
      try {
        const fresh = await getStudentById(student.id)
        if (!fresh || stopped) return
        // Don't overwrite an optimistic Active (just paid) with stale data
        setStudent((prev) => {
          const merged = { ...prev, ...fresh }
          const prevUntil = prev?.subscriptionUntil ? new Date(prev.subscriptionUntil).getTime() : 0
          const dataUntil = fresh?.subscriptionUntil ? new Date(fresh.subscriptionUntil).getTime() : 0
          if (prevUntil > Date.now() && dataUntil <= Date.now()) {
            merged.subscriptionUntil = prev.subscriptionUntil
          }
          return merged
        })
      } catch {}
      if (!stopped) setTimeout(refresh, 30000)
    }
    refresh()
    return () => { stopped = true }
  }, [student?.id])

  const handleEnableNotifications = async () => {
    const sub = await registerPushNotifications()
    if (sub) {
      useUserNotificationStore.getState().setPushSubscription(sub)
      useUserNotificationStore.getState().setPushPermission('granted')
      savePushSubscriptionToFirestore(student.id, sub)
    }
    setPushPermission(typeof Notification !== 'undefined' ? Notification.permission : 'denied')
  }

  useEffect(() => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      const access = getAccessStatus(student)
      if (access.status === 'expired') return
      let stopped = false
      ;(async () => {
        try {
          const reg = await navigator.serviceWorker.ready
          // Always resolve a subscription bound to the CURRENT VAPID key.
          // Returning early when one already existed left students holding
          // subscriptions created under a rotated-out key: the server signed
          // with the new key, FCM answered 403, and no push ever arrived.
          const sub = await subscribeWithCurrentKey(reg)
          if (stopped || !sub) return
          useUserNotificationStore.getState().setPushSubscription(sub)
          useUserNotificationStore.getState().setPushPermission('granted')
          // Always re-save. The server prunes dead endpoints, and a pruned
          // subscription that is never re-sent stays missing forever.
          savePushSubscriptionToFirestore(student.id, sub)
        } catch (err) {
          console.warn('[Push] subscription refresh failed', err)
        }
      })()
      return () => { stopped = true }
    }
  }, [student.id])

  // Inject/remove patches dark mode styles
  useEffect(() => {
    const existing = document.getElementById('patches-mode-styles')
    if (patchesActive) {
      if (!existing) {
        const style = document.createElement('style')
        style.id = 'patches-mode-styles'
        style.textContent = `
          html.patches-mode { background: #0a0a0a !important; }
          html.patches-mode > body { background: #0a0a0a !important; color: #ddd !important; }
          html.patches-mode .bg-\\[\\#F8F8F7\\] { background: #0d0d0d !important; }
          html.patches-mode .bg-white { background-color: #161616 !important; }
          html.patches-mode .border-\\[\\#EBEBEB\\] { border-color: #2a1515 !important; }
          html.patches-mode .border-\\[\\#E5E5E5\\] { border-color: #3a1818 !important; }
          html.patches-mode .border-\\[\\#F3F3F2\\] { border-color: #2a1515 !important; }
          html.patches-mode .text-\\[\\#111\\] { color: #ff5555 !important; }
          html.patches-mode .text-\\[\\#333\\] { color: #ddd !important; }
          html.patches-mode .text-\\[\\#555\\] { color: #cc8888 !important; }
          html.patches-mode .text-\\[\\#666\\] { color: #cc6666 !important; }
          html.patches-mode .text-\\[\\#888\\] { color: #cc6666 !important; }
          html.patches-mode .text-\\[\\#AAA\\] { color: #aa5555 !important; }
          html.patches-mode .text-\\[\\#CCC\\] { color: #884444 !important; }
          html.patches-mode .text-\\[\\#999\\] { color: #aa5555 !important; }
          html.patches-mode .bg-\\[\\#F3F3F2\\] { background-color: #1a1a1a !important; }
          html.patches-mode .bg-\\[\\#FAFAF9\\] { background-color: #1a1a1a !important; }
          html.patches-mode .bg-\\[\\#F5F5F5\\] { background-color: #1a1a1a !important; }
          html.patches-mode .from-\\[\\#1a1a1a\\] { background: #0a0a0a !important; }
          html.patches-mode .to-\\[\\#111\\] { background: #0a0a0a !important; }
          html.patches-mode .bg-gradient-to-b { background: linear-gradient(to bottom, #0d0d0d, #080808) !important; }
          html.patches-mode .bg-\\[\\#FFF8E7\\] { background-color: #1a1515 !important; }
          html.patches-mode select { background-color: #161616 !important; color: #ddd !important; }
          html.patches-mode input { background-color: #161616 !important; color: #ddd !important; }
        `
        document.head.appendChild(style)
      }
      document.documentElement.classList.add('patches-mode')
      setPatchesToast(true)
      clearTimeout(patchesToastRef.current)
      patchesToastRef.current = setTimeout(() => setPatchesToast(false), 5000)
    } else {
      document.documentElement.classList.remove('patches-mode')
      if (existing) existing.remove()
    }
    return () => {
      document.documentElement.classList.remove('patches-mode')
      const s = document.getElementById('patches-mode-styles')
      if (s) s.remove()
      clearTimeout(patchesToastRef.current)
    }
  }, [patchesActive])

  useEffect(() => { useUserNotificationStore.getState().setPatchesActive(patchesActive) }, [patchesActive])

  const currentWeekIdx = WEEKS?.indexOf(currentWeek ?? 'Week 1') ?? 0
  const rankData = getConsistencyRank(scores)
  const weeklyMedals = (WEEKS || []).map((week) => (scores || []).some((s) => s?.week === week) ? 'gold' : null)
  // Fresh accounts (zero scores) have no history: no "started" week to dim and no
  // card level to compute. Everything renders brand-new until their first quiz.
  const hasAnyScores = (scores || []).length > 0
  const firstScoreIdx = hasAnyScores ? Math.min(...(scores || []).map(s => WEEKS?.indexOf(s?.week ?? '') ?? -1).filter(i => i >= 0)) : null
  const activeMedals = hasAnyScores ? weeklyMedals.slice(firstScoreIdx, currentWeekIdx + 1) : []
  const cardLevel = computeCardLevel(activeMedals)

  const todaySubjectsAttempted = scores
    .filter((s) => !s.isRetake)
    .filter((s) => s.week === currentWeek && new Date(s.date).toDateString() === new Date().toDateString())
    .map((s) => s.subject)
  const scoreTestType = (s) => {
    if (s?.testType) return s.testType
    return Number(s?.total) === 3 ? 'daily' : 'weekly'
  }
  const todayDailySubjectsAttempted = scores
    .filter((s) => !s.isRetake && scoreTestType(s) === 'daily')
    .filter((s) => s.week === currentWeek && new Date(s.date).toDateString() === new Date().toDateString())
    .map((s) => s.subject)
  const todayWeeklySubjectsAttempted = scores
    .filter((s) => !s.isRetake && scoreTestType(s) === 'weekly')
    .filter((s) => s.week === currentWeek && new Date(s.date).toDateString() === new Date().toDateString())
    .map((s) => s.subject)
  const hasAttemptedAllSubjects = (student?.subjects?.length || 0) > 0 && (student.subjects || []).every((sub) => todaySubjectsAttempted.includes(sub))

  // Patches are free for tests the student actually sat. Catch-up topics from
  // tests they missed (latecomers) need an active paid plan.
  const hasPaidPlan = getAccessStatus(student).status === 'active'
  const hasTakenTest = (scores || []).some((s) => s?.subject && s?.week)

  const getBestBySubject = () => { const best = {}; (scores || []).forEach((s) => { if (!best[s.subject] || s.score > best[s.subject].score) best[s.subject] = s }); return best }
  const getTotalScore = () => { const best = getBestBySubject(); const subjects = Object.values(best); if (subjects.length < 4) return null; const top4 = subjects.slice(0, 4); return { total: top4.reduce((a, s) => a + s.score, 0), totalOut: top4.reduce((a, s) => a + (s.outOf || 100), 0) } }
  const getSubjectScore = (sub) => getBestBySubject()[sub] || null
  const getSubjectPct = (sub) => { const sc = getSubjectScore(sub); if (!sc) return null; return Math.round((sc.score / (sc.outOf || 100)) * 100) }

  const totalScore = getTotalScore()
  const thisWeekTopics = (student?.subjects || []).map((sub) => ({ subject: sub, topic: normalizeTopic(weekTopics[sub]) })).filter((t) => t.topic && t.topic.name)

  const allKeyPoints = (student?.subjects || []).flatMap((sub) => { const topic = normalizeTopic(weekTopics[sub]); if (!topic?.keyPoints) return []; return topic.keyPoints.filter((kp) => kp?.trim()).map((kp) => ({ subject: sub, point: kp })) })
  const weakSubjects = (student?.subjects || []).filter((sub) => { const pct = getSubjectPct(sub); return pct !== null && pct < 50 })

  // Topic-level failures: best attempt per subject+week scoring below 50%,
  // excluding topics already passed on retake (tracked in localStorage).
  const failedTopics = useMemo(() => {
    const best = {}
    scores.forEach((s) => {
      if (!s.subject || !s.week) return
      const key = revisionTopicKey(s.subject, s.week)
      if (!best[key] || s.score > best[key].score) best[key] = s
    })
    // Late registrants: add previous weeks they never attempted as 0% so they appear in Patch queue
    const currentIdx = WEEKS?.indexOf(currentWeek ?? 'Week 1') ?? 0
    if (currentIdx > 0 && student?.subjects?.length) {
      const previousWeeks = WEEKS.slice(0, currentIdx)
      ;(student?.subjects || []).forEach((sub) => {
        previousWeeks.forEach((week) => {
          const key = revisionTopicKey(sub, week)
          if (!best[key]) {
            // `missing: true` marks a test the student never sat. Those are
            // catch-up topics and need a paid plan; attempted mistakes are free.
            best[key] = { subject: sub, week, score: 0, outOf: 100, missing: true }
          }
        })
      })
    }
    return Object.values(best)
      .map((s) => ({ ...s, pct: Math.round((s.score / (s.outOf || 100)) * 100) }))
      .filter((s) => s.pct < 50)
      .filter((s) => !isRevisionCompleted(revisionTopicKey(s.subject, s.week)))
      .sort((a, b) => a.subject.localeCompare(b.subject))
  }, [scores, currentWeek, student?.subjects])
  const currentWeekWeakKeyPoints = weakSubjects.flatMap((sub) => { const topic = normalizeTopic(weekTopics[sub]); if (!topic?.keyPoints) return []; return topic.keyPoints.filter((kp) => kp?.trim()).map((kp) => ({ subject: sub, point: kp })) })

  // Revision queue — includes missing previous weeks for late registrants (12 subjects = 3 tests).
  // Unpaid students only revise topics from tests they actually took.
  const revisionBatch = useMemo(() => {
    const allScores = [...(scores || [])]
    const currentIdx = WEEKS?.indexOf(currentWeek ?? 'Week 1') ?? 0
    if (hasPaidPlan && currentIdx > 0 && student?.subjects?.length) {
      const previousWeeks = WEEKS.slice(0, currentIdx)
      ;(student?.subjects || []).forEach((sub) => {
        previousWeeks.forEach((week) => {
          const key = revisionTopicKey(sub, week)
          const exists = allScores.some((s) => revisionTopicKey(s.subject, s.week) === key)
          if (!exists) {
            allScores.push({ subject: sub, week, score: 0, outOf: 100, missing: true })
          }
        })
      })
    }
    return getCurrentRevisionBatch(allScores)
  }, [scores, currentWeek, student?.subjects, hasPaidPlan])


  // Fetch key points from revision batch topics (may span different weeks)
  const [revisionKeyPoints, setRevisionKeyPoints] = useState([])
  useEffect(() => {
    if (!patchesActive || !revisionBatch.length) { setRevisionKeyPoints([]); return }
    let active = true
    const weeks = [...new Set(revisionBatch.map((item) => item.week))]
    Promise.all(weeks.map((w) => getTopics(w))).then((results) => {
      if (!active) return
      const points = []
      results.forEach((topicsData, i) => {
        if (!topicsData) return
        const week = weeks[i]
        revisionBatch.filter((item) => item.week === week).forEach((item) => {
          const topic = normalizeTopic(topicsData[item.subject])
          if (topic?.keyPoints) {
            topic.keyPoints.filter((kp) => kp?.trim()).forEach((kp) => points.push({ subject: item.subject, point: kp }))
          }
        })
      })
      setRevisionKeyPoints(points)
    }).catch(() => {})
    return () => { active = false }
  }, [patchesActive, revisionBatch])

  const patchKeyPoints = revisionKeyPoints.length > 0 ? revisionKeyPoints : currentWeekWeakKeyPoints

  useEffect(() => { if (!allKeyPoints.length || kpDismissed) return; const t = setInterval(() => setKeyPointIdx((i) => (i + 1) % allKeyPoints.length), 5000); return () => clearInterval(t) }, [allKeyPoints.length, kpDismissed])
  useEffect(() => { if (!patchesActive || !patchKeyPoints.length) return; const t = setInterval(() => setCurrentPatchIdx((i) => (i + 1) % patchKeyPoints.length), 6000); return () => clearInterval(t) }, [patchesActive, patchKeyPoints.length])

  useEffect(() => { if (patchesActive) { const saved = localStorage.getItem('patches_selected_subjects'); if (saved) { try { const parsed = JSON.parse(saved); setSelectedPatchSubjectsLocal(parsed); useUserNotificationStore.getState().setSelectedPatchSubjects(parsed) } catch {} } } }, [])

  // Resolve topic display names for the failed-topics list.
  useEffect(() => {
    if (!failedTopics.length) { setPatchTopicNames({}); return }
    let active = true
    const weeks = [...new Set(failedTopics.map((t) => t.week))]
    Promise.all(weeks.map((w) => getTopics(w))).then((results) => {
      if (!active) return
      const map = {}
      results.forEach((topicsData, i) => {
        if (!topicsData) return
        const week = weeks[i]
        failedTopics.filter((t) => t.week === week).forEach((t) => {
          const topic = normalizeTopic(topicsData[t.subject])
          map[revisionTopicKey(t.subject, t.week)] = topic?.name || t.week
        })
      })
      setPatchTopicNames(map)
    }).catch(() => {})
    return () => { active = false }
  }, [failedTopics])

  const patchTopics = failedTopics.map((t) => ({
    ...t,
    topicName: patchTopicNames[revisionTopicKey(t.subject, t.week)] || t.week,
    // Late/missed tests are visible so the student sees what to catch up on,
    // but the corrections stay locked until they have an active plan.
    locked: !!t.missing && !hasPaidPlan,
  }))
  const lockedPatchCount = patchTopics.filter((t) => t.locked).length

  const handleOpenPatchesModal = () => { setShowPatchesModal(true) }
  const handleConfirmPatches = () => {
    // Only subscribe notifications to topics the student can actually open.
    const usable = (failedTopics || []).filter((t) => !(t.missing && !hasPaidPlan))
    const subjects = [...new Set(usable.map((t) => t.subject))]
    const notifySubjects = subjects.length > 0 ? subjects : ((weakSubjects || []).length > 0 ? weakSubjects : (student?.subjects || []))
    setPatchesActive(true); localStorage.setItem('patches_active', '1'); localStorage.setItem('patches_selected_subjects', JSON.stringify(notifySubjects))
    setSelectedPatchSubjectsLocal(notifySubjects); useUserNotificationStore.getState().setSelectedPatchSubjects(notifySubjects); useUserNotificationStore.getState().setPatchesActive(true)
    setCurrentPatchIdx(0); setShowPatchesModal(false)
    saveNotificationStateToFirestore(student.id, { patchesActive: true, selectedPatchSubjects: notifySubjects, seenPoints: useUserNotificationStore.getState().seenPoints, currentCycleIndex: useUserNotificationStore.getState().currentCycleIndex, lastNotifiedAt: useUserNotificationStore.getState().lastNotifiedAt })
  }
  const handleOpenPatchTopics = () => setShowPatchTopics(true)
  const handleTopicCorrection = (item) => {
    if (item.locked) { setView('subscribe'); return }
    setSelectedSubjectDetail(item.subject); setView('subject-detail')
  }
  const handleTopicRetake = (item) => {
    if (item.locked) { setView('subscribe'); return }
    if (setRetakeData) { setRetakeData({ subject: item.subject, week: item.week, questions: item.questions }); setView('quiz') }
  }
  const handleDeactivatePatches = () => {
    setPatchesActive(false); localStorage.removeItem('patches_active'); localStorage.removeItem('patches_selected_subjects')
    useUserNotificationStore.getState().setPatchesActive(false); useUserNotificationStore.getState().setSelectedPatchSubjects([])
    saveNotificationStateToFirestore(student.id, { patchesActive: false, selectedPatchSubjects: [], seenPoints: useUserNotificationStore.getState().seenPoints, currentCycleIndex: useUserNotificationStore.getState().currentCycleIndex, lastNotifiedAt: useUserNotificationStore.getState().lastNotifiedAt })
  }

  const P = patchesActive ? { bg: 'bg-red-700', hoverBg: 'hover:bg-red-800', textColor: 'text-red-700' } : { bg: 'bg-[#111]', hoverBg: 'hover:bg-[#222]', textColor: 'text-[#111]' }
  const weeklyTestUnlocked = isWeeklyTestTimeReached()
  // Patches exist to retake a test you sat. A latecomer with missed tests can
  // still open Patches to see the catch-up list, but those rows stay locked
  // until they have a paid plan.
  const patchesAvailable = hasTakenTest || failedTopics.length > 0
  const patchesBlockedReason = !patchesAvailable ? 'Take a test first — patches are for retaking a test you sat' : ''

  if (!student?.id || typeof student !== 'object') {
    return <div className="min-h-screen bg-[#F8F8F7] flex items-center justify-center p-8"><div className="bg-white border border-[#EBEBEB] rounded-2xl p-8 text-center max-w-sm">
      <p className="text-sm text-[#888] font-label">{loadFailed ? 'Could not load your account — please sign in again.' : 'Loading your dashboard…'}</p>
      {loadFailed && <button onClick={() => { localStorage.clear(); window.location.href = '/'; }} className="mt-4 w-full bg-[#111] text-white rounded-xl py-2.5 text-sm font-bold hover:bg-[#222] font-display">Go to Sign In</button>}
      {!loadFailed && <div className="mt-3 w-5 h-5 border-2 border-[#111] border-t-transparent rounded-full animate-spin mx-auto" />}
    </div></div>
  }

  return (
    <>
      <SEO title="Dashboard" />
    <div className="min-h-screen bg-[#F8F8F7]">
      {showFeatures && <FeaturePopup onClose={() => setShowFeatures(false)} />}
      <RankToast rank={rankUpToast} onDismiss={() => setRankUpToast(null)} />
      {patchesToast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-sm">
          <div className="bg-red-700 text-white rounded-2xl shadow-xl px-5 py-4 flex items-center gap-3">
            <span className="text-2xl shrink-0">🚨</span>
            <div className="flex-1">
              <p className="text-sm font-bold font-display">Patches Activated!</p>
              <p className="text-xs text-red-200 font-label mt-0.5">Time to work on your weak topics</p>
            </div>
            <button onClick={() => setPatchesToast(false)} className="text-red-200 hover:text-white text-lg leading-none transition-colors shrink-0">×</button>
          </div>
        </div>
      )}

      {pushPermission !== 'granted' && !iosInstallNeeded && !pushPromptHidden && (
        <div className="fixed left-4 right-4 z-50 mx-auto max-w-md bottom-safe" style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 1rem)' }}>
          <div className="bg-[#111] border border-[#333] rounded-2xl p-4 shadow-2xl flex items-center gap-3">
            <span className="text-2xl shrink-0">🔔</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-white font-display">
                {pushPermission === 'denied' ? 'Notifications blocked' : 'Enable notifications'}
              </p>
              <p className="text-xs text-[#AAA] font-label mt-0.5">
                {pushPermission === 'denied'
                  ? 'Go to browser settings → Site settings → Notifications → Allow'
                  : 'Learn bit by bit everyday with 247chops notifications lessons. Enable notifications.'}
              </p>
            </div>
            {pushPermission === 'default' && (
              <button
                onClick={handleEnableNotifications}
                className="shrink-0 bg-white text-[#111] rounded-xl px-4 py-2 text-xs font-bold font-label hover:bg-[#F0F0F0] active:scale-95 transition-all"
              >
                Enable
              </button>
            )}
            {/* Previously there was no way to dismiss this at all: the only
                exits were granting permission or editing browser settings. */}
            <button
              onClick={() => { dismissPrompt('push_prompt'); setPushPromptHidden(true) }}
              aria-label="Dismiss notifications prompt"
              className="shrink-0 text-white/40 hover:text-white text-lg leading-none transition-colors"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {showAppeal && !appealResolved && (
        <AppealOverlay student={student} onAppealed={handleAppealed} />
      )}

      {showCardWarning && (
        <CardWarningPopup
          missedStreak={missedStreak}
          onDismiss={() => setShowCardWarning(false)}
        />
      )}

      {showPatchesModal && (
        <PatchesModal
          topicCount={failedTopics.length}
          lockedCount={lockedPatchCount}
          onConfirm={handleConfirmPatches}
          onCancel={() => setShowPatchesModal(false)}
        />
      )}

      {showPatchTopics && (
        <PatchTopicsModal
          topics={patchTopics}
          onCorrection={handleTopicCorrection}
          onRetake={handleTopicRetake}
          onSubscribe={() => { setShowPatchTopics(false); setView('subscribe') }}
          onClose={() => setShowPatchTopics(false)}
        />
      )}

      <div className="max-w-md mx-auto px-4 pb-10">
        <div className="pt-8 pb-5">
          <div className="flex justify-between items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold text-[#888] uppercase tracking-[0.2em] font-label mb-0.5">Welcome back</p>
              <h2 className={`text-lg sm:text-xl font-bold font-display leading-tight break-words ${P.textColor}`}>{student.name}</h2>
              <div className="flex items-center gap-1.5 mt-1.5 mb-3 flex-wrap">
                <span className="text-[10px] text-[#888] font-label">Consistency Rank</span>
                <span
                  title={rankData.nextRank ? `${rankData.toNext} session${rankData.toNext !== 1 ? 's' : ''} to ${rankData.nextRank}` : 'Max rank!'}
                  className={`inline-flex items-center gap-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full font-label tracking-widest border ${RANK_BADGES[rankData.color]}`}
                >
                  <HugeiconsIcon icon={FlashIcon} size={10} color="currentColor" />{rankData.rank}
                </span>
              </div>
              
            </div>
            <div className="flex flex-col items-end gap-2 shrink-0">
              <div className="flex items-center justify-end gap-1.5">
                <button onClick={toggleTheme}
                  className="flex items-center gap-1.5 text-xs text-[#888] hover:text-[#111] border border-[#E5E5E5] bg-white rounded-xl px-2.5 py-2 font-label transition-colors shrink-0"
                >
                  <HugeiconsIcon icon={isDark ? Sun01Icon : Moon01Icon} size={14} color="currentColor" />
                </button>
                <button onClick={onRequestSignOut}
                  className="text-xs text-[#888] hover:text-[#111] border border-[#E5E5E5] bg-white rounded-xl px-3 py-2 font-label transition-colors shrink-0">Log out</button>
              </div>
              <CoinPill coins={student.coins ?? null} onGetMore={() => setView('coins')} />
              {/* Cards UI suspended — logic kept in constants.js. */}
            </div>
          </div>

        </div>

        {/* Three buttons for the rest; progress stays on home. */}
        {dashboardSection !== 'home' && (
        <nav className="mb-4 rounded-2xl border border-[#EBEBEB] bg-white p-2 shadow-sm space-y-1.5" aria-label="Dashboard sections">
          <p className="px-2 pt-1 pb-1 text-[9px] font-semibold text-[#999] uppercase tracking-[0.18em] font-label">Explore</p>
          {[
            { id: 'patches', label: 'Patches', desc: 'Fix weak topics + corrections', icon: BandageIcon },
            { id: 'rewards', label: 'Rewards', desc: 'Daily quests, XP + friends', icon: Coins01Icon },
            { id: 'more', label: 'More', desc: 'Tools, plan, subjects + accountability', icon: GridIcon },
          ].map((s) => {
            const active = dashboardSection === s.id
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => { setDashboardSection(s.id); setKpDismissed(false) }}
                aria-current={active ? 'page' : undefined}
                className={`group w-full rounded-xl border p-3 text-left transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111] focus-visible:ring-offset-2 active:scale-[0.98] ${
                  active
                    ? 'bg-[#111] text-white border-[#111] shadow-md'
                    : 'bg-[#FAFAF9] text-[#333] border-[#EBEBEB] hover:bg-white hover:border-[#C9C9C9] hover:shadow-sm'
                }`}
              >
                <span className="flex items-center gap-3">
                  <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${active ? 'bg-white/15' : 'bg-[#F0F0F0] group-hover:bg-[#EBEBEB]'}`}>
                    <HugeiconsIcon icon={s.icon} size={19} color="currentColor" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13px] font-bold font-display">{s.label}</span>
                    <span className={`block text-[10px] mt-0.5 leading-snug font-label ${active ? 'text-neutral-300' : 'text-[#888]'}`}>{s.desc}</span>
                  </span>
                  <span className={`shrink-0 transition-transform ${active ? 'text-white' : 'text-[#999]'} group-hover:translate-x-0.5`}>
                    <HugeiconsIcon icon={ArrowRight01Icon} size={15} color="currentColor" />
                  </span>
                </span>
              </button>
            )
          })}
        </nav>
        )}

        {dashboardSection !== 'home' && (
          <button type="button" onClick={() => setDashboardSection('home')} className="group w-full mb-4 text-[11px] font-bold text-[#666] hover:text-[#111] font-label border border-[#EBEBEB] bg-white rounded-xl py-2.5 transition-colors inline-flex items-center justify-center gap-2 hover:border-[#CCC]">
            <HugeiconsIcon icon={ArrowLeft01Icon} size={14} color="currentColor" />
            Back to home
          </button>
        )}

        {dashboardSection === 'home' && (
          <>
            {/* Medals */}
            <MedalTrack weeklyMedals={weeklyMedals} currentWeekIdx={currentWeekIdx} startedAtIdx={firstScoreIdx} />

            {/* Topics to study */}
            <TopicsList topics={thisWeekTopics} currentWeek={currentWeek} theme={P} />

            {/* Study points */}
            {allKeyPoints.length > 0 && !kpDismissed && !patchesActive && !isRedCard && (
              <KeyPointsCard point={allKeyPoints[keyPointIdx]} current={keyPointIdx} total={allKeyPoints.length} theme={P} onDismiss={() => setKpDismissed(true)} />
            )}

            {/* Total score */}
            <ScoreHero total={totalScore?.total} totalOut={totalScore?.totalOut} theme={P} onViewResults={() => setView('results')} />

            {/* JAMB Goal */}
            <ExamGapCard student={student} scores={scores} setStudent={setStudent} />

            {/* Daily quiz */}
            <QuizCard
              currentWeek={currentWeek} theme={P}
              hasAttemptedAllSubjects={false} todaySubjectsAttempted={todayDailySubjectsAttempted}
              onStartQuiz={() => { if (isRedCard) { return }; const access = getAccessStatus(student); if (access.status === 'expired') setView('subscribe'); else setView('trivia') }}
            />

            {/* Weekly CBT */}
            <WeeklyTestCard
              currentWeek={currentWeek} quizTime={weeklyTestUnlocked} quizDates={quizDates} timeLeft={getTimeUntilWeeklyTest()} theme={P}
              done={todayWeeklySubjectsAttempted.length > 0}
              onStart={() => { if (isRedCard) { return }; const access = getAccessStatus(student); if (access.status === 'expired') setView('subscribe'); else setView('quiz') }}
            />

            {/* Explore */}
        <nav className="mb-4 rounded-2xl border border-[#EBEBEB] bg-white p-2 shadow-sm space-y-1.5" aria-label="Dashboard sections">
          <p className="px-2 pt-1 pb-1 text-[9px] font-semibold text-[#999] uppercase tracking-[0.18em] font-label">Explore</p>
          {[
            { id: 'patches', label: 'Patches', desc: 'Fix weak topics + corrections', icon: BandageIcon },
            { id: 'rewards', label: 'Rewards', desc: 'Daily quests, XP + friends', icon: Coins01Icon },
            { id: 'more', label: 'More', desc: 'Tools, plan, subjects + accountability', icon: GridIcon },
          ].map((s) => {
            const active = dashboardSection === s.id
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => { setDashboardSection(s.id); setKpDismissed(false) }}
                aria-current={active ? 'page' : undefined}
                className={`group w-full rounded-xl border p-3 text-left transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111] focus-visible:ring-offset-2 active:scale-[0.98] ${
                  active
                    ? 'bg-[#111] text-white border-[#111] shadow-md'
                    : 'bg-[#FAFAF9] text-[#333] border-[#EBEBEB] hover:bg-white hover:border-[#C9C9C9] hover:shadow-sm'
                }`}
              >
                <span className="flex items-center gap-3">
                  <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${active ? 'bg-white/15' : 'bg-[#F0F0F0] group-hover:bg-[#EBEBEB]'}`}>
                    <HugeiconsIcon icon={s.icon} size={19} color="currentColor" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13px] font-bold font-display">{s.label}</span>
                    <span className={`block text-[10px] mt-0.5 leading-snug font-label ${active ? 'text-neutral-300' : 'text-[#888]'}`}>{s.desc}</span>
                  </span>
                  <span className={`shrink-0 transition-transform ${active ? 'text-white' : 'text-[#999]'} group-hover:translate-x-0.5`}>
                    <HugeiconsIcon icon={ArrowRight01Icon} size={15} color="currentColor" />
                  </span>
                </span>
              </button>
            )
          })}
        </nav>

            {/* Live leaderboard */}
            <button onClick={() => setView('leaderboard')} className="w-full rounded-xl py-3 px-4 text-sm font-bold transition-all font-display flex items-center justify-between bg-white border border-[#EBEBEB] text-[#111] hover:border-[#111] active:scale-[0.99] mb-4">
              <span className="flex items-center gap-2"><HugeiconsIcon icon={CrownIcon} size={16} color="currentColor" /> Live leaderboard</span>
              <HugeiconsIcon icon={PlayIcon} size={14} color="currentColor" />
            </button>
          </>
        )}

        {dashboardSection === 'patches' && (
          <>
            {patchesActive && patchKeyPoints.length > 0 && !kpDismissed && (
              <KeyPointsCard point={patchKeyPoints[currentPatchIdx]} current={currentPatchIdx} total={patchKeyPoints.length} theme={P} onDismiss={() => setKpDismissed(true)} />
            )}
            {!patchesActive && allKeyPoints.length > 0 && !kpDismissed && !isRedCard && (
              <KeyPointsCard point={allKeyPoints[keyPointIdx]} current={keyPointIdx} total={allKeyPoints.length} theme={P} onDismiss={() => setKpDismissed(true)} />
            )}

            <div className="mb-4">
              {patchesActive ? (
                <button onClick={handleDeactivatePatches} className="w-full bg-red-700 text-white rounded-xl py-3.5 text-sm font-bold hover:bg-red-800 active:scale-[0.99] transition-all font-display inline-flex items-center justify-center gap-2">
                  <HugeiconsIcon icon={BandageIcon} size={16} color="currentColor" /> Deactivate Patches
                </button>
              ) : (
                <>
                  <div className={`${!patchesAvailable ? 'pointer-events-none' : ''}`}>
                    <button onClick={patchesAvailable ? handleOpenPatchesModal : undefined} disabled={!patchesAvailable}
                      className={`w-full rounded-xl py-3.5 text-sm font-bold transition-all font-display inline-flex items-center justify-center gap-1.5 ${patchesAvailable ? 'bg-[#111] text-white hover:bg-[#222] active:scale-[0.99]' : 'bg-[#F3F3F2] text-[#CCC] cursor-not-allowed opacity-50'}`}>
                      <HugeiconsIcon icon={BandageIcon} size={16} color="currentColor" /> ACTIVATE MY PATCHES
                    </button>
                  </div>
                  {!patchesAvailable && <p className="text-center text-[10px] text-[#CCC] font-label mt-1.5">{patchesBlockedReason}</p>}
                  {patchesAvailable && lockedPatchCount > 0 && (
                    <p className="text-[10px] text-[#999] font-label mt-1.5 flex items-center justify-center gap-1.5 flex-wrap">
                      <HugeiconsIcon icon={LockIcon} size={11} color="currentColor" />
                      {lockedPatchCount} catch-up topic{lockedPatchCount === 1 ? '' : 's'} from missed tests —{' '}
                      <button onClick={() => setView('subscribe')} className="font-bold text-red-600 hover:underline">pay to unlock</button>
                    </p>
                  )}
                </>
              )}
            </div>

            <div className="mb-4">
              <button
                onClick={patchesActive ? handleOpenPatchTopics : undefined}
                className={`w-full rounded-xl py-3 px-4 text-sm font-bold transition-all font-display flex items-center justify-between ${
                  patchesActive
                    ? 'bg-white border border-[#EBEBEB] text-[#111] hover:border-[#111] active:scale-[0.99]'
                    : 'bg-[#F3F3F2] text-[#AAA] cursor-default'
                }`}
              >
                <span className="flex items-center gap-2">
                  <HugeiconsIcon icon={Target01Icon} size={16} color={patchesActive ? 'currentColor' : '#AAA'} />
                  My Topics to Patch
                </span>
                <span className="flex items-center gap-1">
                  <span className="text-xs font-bold">{failedTopics.length}</span>
                  <HugeiconsIcon icon={PlayIcon} size={14} color="currentColor" />
                </span>
              </button>
            </div>
          </>
        )}

        {dashboardSection === 'rewards' && (
          <>
            <QuestsCard />
            <FriendStreakCard />
            <button onClick={() => setView('coins')} className="w-full bg-white border border-[#EBEBEB] rounded-xl py-3 text-sm font-bold text-[#111] hover:border-[#CCC] transition-colors font-display mb-4 inline-flex items-center justify-center gap-2">
              Coins, sharing + referral
              <HugeiconsIcon icon={ArrowRight01Icon} size={15} color="currentColor" />
            </button>
          </>
        )}

        {dashboardSection === 'more' && (
          <>
            <SubscriptionBanner student={student} onSubscribe={() => setView('subscribe')} />

            {/* Tools */}
            <div className="grid grid-cols-2 gap-2 mb-4">
              {[
                { href: '/trivia', label: 'Today’s test', icon: FlashIcon },
                { href: '/cbt', label: 'CBT mock', icon: ComputerIcon },
                { href: '/offline', label: 'Offline practice', icon: CloudDownloadIcon },
                { href: '/diagnostic', label: 'Readiness check', icon: Target01Icon },
                { href: '/features', label: 'All features', icon: SparklesIcon },
                { href: '/subjects', label: 'Edit subjects', icon: BookOpen01Icon },
              ].map((t) => (
                <a key={t.href + t.label} href={t.href} className="bg-white border border-[#EBEBEB] rounded-xl px-3 py-3 text-[11px] font-bold text-[#555] hover:border-[#CCC] hover:text-[#111] transition-colors font-label">
                  <span className="mr-1.5 inline-block align-[-3px]"><HugeiconsIcon icon={t.icon} size={15} color="currentColor" /></span>{t.label}
                </a>
              ))}
            </div>

            {/* GOATs assisting this week — professions only, names stay hidden until Ask-a-GOAT */}
            {weekGoats.length > 0 && (
              <div className="bg-[#111] text-white rounded-2xl p-4 mb-4">
                <p className="text-[11px] font-bold text-white/60 uppercase tracking-widest font-label mb-3">GOATs assisting this week</p>
                <div className="grid grid-cols-2 gap-2">
                  {weekGoats.map((g) => (
                    <div key={g.id} className="bg-white/10 border border-white/10 rounded-xl px-3 py-2.5 text-center">
                      <p className="text-xs font-bold font-display truncate">{g.profession || 'GOAT'}</p>
                      <p className="text-[9px] text-white/40 font-label mt-0.5">??? · tap Ask a GOAT in-test</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mb-4">
              <div className="flex justify-between items-center mb-2">
                <p className="text-sm font-bold text-[#111] font-display">My Subjects</p>
                <button onClick={() => setView('subjects')} className="text-[11px] font-semibold text-[#666] hover:text-[#111] border border-[#E5E5E5] bg-white rounded-lg px-2.5 py-1 font-label transition-colors">Edit</button>
              </div>
              <p className="text-[11px] text-[#AAA] font-label mb-2">Tap to see topic performance</p>
              <div className="grid grid-cols-2 gap-2">
                {(student?.subjects || []).map((sub) => {
                  const pct = getSubjectPct(sub)
                  return (
                    <SubjectCard key={sub} subject={sub} pct={pct} isWeak={pct === null || pct < 50} patchesActive={patchesActive}
                      onClick={() => { setSelectedSubjectDetail(sub); setView('subject-detail') }} />
                  )
                })}
              </div>
              <button onClick={() => setView('supporters')} className="mt-2 w-full bg-white border border-[#EBEBEB] rounded-xl py-2 text-xs font-semibold text-[#666] hover:text-[#111] hover:border-[#CCC] transition-colors font-label">Edit accountability partners (phone numbers)</button>
            </div>

            <div className="flex gap-2">
              <button onMouseEnter={() => prefetch('student-scores', () => getStudentScores(student.id))} onClick={() => setView('results')} className="flex-1 min-w-0 bg-white border border-[#EBEBEB] rounded-xl py-3 px-1 text-xs sm:text-sm text-[#888] hover:text-[#111] hover:border-[#CCC] transition-colors font-label whitespace-nowrap overflow-hidden text-ellipsis">My Results</button>
              <button onClick={() => setView('leaderboard')} className="flex-1 min-w-0 bg-white border border-[#EBEBEB] rounded-xl py-3 px-1 text-xs sm:text-sm text-[#888] hover:text-[#111] hover:border-[#CCC] transition-colors font-label whitespace-nowrap overflow-hidden text-ellipsis inline-flex items-center justify-center gap-1"><HugeiconsIcon icon={CrownIcon} size={14} color="currentColor" /> Leaderboard</button>
              <button onClick={() => setView('contact')} className="flex-1 min-w-0 bg-white border border-[#EBEBEB] rounded-xl py-3 px-1 text-xs sm:text-sm text-[#888] hover:text-[#111] hover:border-[#CCC] transition-colors font-label inline-flex items-center justify-center gap-1 whitespace-nowrap overflow-hidden"> <HugeiconsIcon icon={Mail01Icon} size={14} color="currentColor" /> Contact</button>
            </div>
          </>
        )}
          </div>
    </div>
    </>
  )
}
