import { motion } from 'framer-motion'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowLeft01Icon, ArrowRight01Icon,
  BookOpen01Icon, Calendar01Icon, ChartLineData01Icon,
  CheckListIcon, CloudServerIcon, FireIcon, FlashIcon,
  HeartAddIcon, RankingIcon, StarIcon,
  Timer01Icon, UserGroupIcon,
} from '@hugeicons/core-free-icons'
import SEO from '../components/seo/SEO'

// Dedicated features page. The homepage only links here (and to the public
// tools) so it stays short and doesn't confuse first-time visitors.
const GROUPS = [
  {
    label: 'Practice',
    title: 'Test under real exam conditions',
    items: [
      {
        icon: BookOpen01Icon,
        title: 'Scheduled mock tests',
        desc: 'Any time, once per day. Weekday tests are ten minutes; Saturday/Sunday are one-hour tests. Real JAMB-style questions with grading and feedback.',
        join: true,
        cta: 'Start free',
        color: 'bg-amber-500/10 text-amber-400',
      },
      {
        icon: FlashIcon,
        title: 'Shortened weekday test',
        desc: 'Weekday test in ten minutes: twelve questions, three from each of your four subjects. Any time, once per day.',
        href: '/trivia',
        cta: 'Take today’s test',
        color: 'bg-rose-500/10 text-rose-400',
      },
      {
        icon: Timer01Icon,
        title: 'CBT mock simulation',
        desc: 'A timed, 4-subject mock on a screen that looks and behaves like the JAMB CBT centre.',
        href: '/cbt',
        cta: 'Open CBT mock',
        color: 'bg-purple-500/10 text-purple-400',
      },
      {
        icon: CloudServerIcon,
        title: 'Offline practice',
        desc: 'Download this week’s questions and read or practise them when there’s no data.',
        href: '/offline',
        cta: 'Open offline practice',
        color: 'bg-emerald-500/10 text-emerald-400',
      },
      {
        icon: StarIcon,
        title: 'Patches',
        desc: 'Revisit weak topics and retake questions from tests you took — free. Catch-up topics from tests you missed unlock with any paid plan.',
        join: true,
        cta: 'Start free',
        color: 'bg-orange-500/10 text-orange-400',
      },
    ],
  },
  {
    label: 'Know your score',
    title: 'Measure readiness, not guesswork',
    items: [
      {
        icon: ChartLineData01Icon,
        title: 'JAMB readiness check',
        desc: '10 real questions, no sign-up, and an honest projected score in 2 minutes.',
        href: '/diagnostic',
        cta: 'Check my level',
        color: 'bg-amber-500/10 text-amber-400',
      },
      {
        icon: CheckListIcon,
        title: 'Weak-spot analysis',
        desc: 'See which subjects and topics are holding your score back, week over week.',
        join: true,
        cta: 'Start free',
        color: 'bg-blue-500/10 text-blue-400',
      },
      {
        icon: Calendar01Icon,
        title: 'Countdown + target gap',
        desc: 'Days left to JAMB, your projected score, and the exact gap to your target.',
        join: true,
        cta: 'Start free',
        color: 'bg-rose-500/10 text-rose-400',
      },
      {
        icon: BookOpen01Icon,
        title: 'Results & explanations',
        desc: 'Every attempt is graded instantly, with explanations for the questions you missed.',
        join: true,
        cta: 'Start free',
        color: 'bg-violet-500/10 text-violet-400',
      },
    ],
  },
  {
    label: 'Build the habit',
    title: 'Small daily wins that add up',
    items: [
      {
        icon: FireIcon,
        title: 'Daily streak',
        desc: 'Build a study streak from the days you score. Miss one? Protect it with coins.',
        join: true,
        cta: 'Start free',
        color: 'bg-orange-500/10 text-orange-400',
      },
      {
        icon: CheckListIcon,
        title: 'Daily quests',
        desc: 'Simple goals each day that earn coins you can spend on streak protection.',
        join: true,
        cta: 'Start free',
        color: 'bg-emerald-500/10 text-emerald-400',
      },
      {
        icon: RankingIcon,
        title: 'Weekly XP league',
        desc: 'Climb from Cadet upward each week and see how consistent you were.',
        join: true,
        cta: 'Start free',
        color: 'bg-purple-500/10 text-purple-400',
      },
      {
        icon: StarIcon,
        title: 'Live leaderboard',
        desc: 'Compare your score and consistency with other students preparing for JAMB.',
        join: true,
        cta: 'Start free',
        color: 'bg-amber-500/10 text-amber-400',
      },
    ],
  },
  {
    label: 'Friends & accountability',
    title: 'Don’t prepare alone',
    items: [
      {
        icon: UserGroupIcon,
        title: 'Friend streaks',
        desc: 'Pair with a friend and keep a shared streak going on days you both practise.',
        join: true,
        cta: 'Start free',
        color: 'bg-blue-500/10 text-blue-400',
      },
      {
        icon: HeartAddIcon,
        title: 'Parent & teacher reports',
        desc: 'Add a parent or teacher so they get weekly SMS updates on your progress.',
        join: true,
        cta: 'Start free',
        color: 'bg-rose-500/10 text-rose-400',
      },
      {
        icon: HeartAddIcon,
        title: 'Parent sponsor link',
        desc: 'Share a link so a parent or guardian can pay for your plan from their own phone.',
        join: true,
        cta: 'Start free',
        color: 'bg-emerald-500/10 text-emerald-400',
      },
      {
        icon: BookOpen01Icon,
        title: 'Teacher dashboard',
        desc: 'Teachers can follow their students’ weekly scores and keep them accountable.',
        teacher: true,
        cta: 'For teachers',
        color: 'bg-amber-500/10 text-amber-400',
      },
    ],
  },
]

export default function Features({ setView, setHomeMode, setHomeTab }) {
  const join = () => {
    setHomeMode?.('register')
    setView?.('home')
  }
  const teacher = () => {
    setHomeTab?.('teacher')
    setHomeMode?.('register')
    setView?.('home')
  }

  return (
    <>
      <SEO
        title="Features — 274Lab"
        description="Every 274Lab feature in one place: daily JAMB mocks, CBT practice, offline revision, weak-spot analysis, streaks, quests, and parent reports."
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: '274Lab Features',
          description: 'JAMB practice, CBT mock, offline revision, and progress tracking.',
        }}
      />

      <div className="min-h-screen bg-neutral-950 text-white font-body overflow-x-hidden selection:bg-amber-500/30">
        <div className="fixed inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[600px] bg-amber-500/5 rounded-full blur-[120px]" />
          <div className="absolute top-[900px] right-0 w-[400px] h-[400px] bg-violet-500/4 rounded-full blur-[100px]" />
        </div>

        <nav className="fixed top-4 left-0 right-0 mx-auto z-50 w-[calc(100%-2rem)] max-w-[720px] bg-black/60 backdrop-blur-2xl border border-white/10 shadow-lg shadow-black/30 rounded-[2rem] px-5 h-14 flex items-center justify-between">
          <a href="/" className="flex items-center gap-2">
            <div className="w-7 h-7 bg-white rounded-lg flex items-center justify-center flex-shrink-0">
              <span className="text-[10px] font-bold text-neutral-950 font-display leading-none">274</span>
            </div>
            <span className="text-sm font-bold text-white font-display">274Lab</span>
          </a>
          <a
            href="/"
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-neutral-400 hover:text-white font-label transition-colors"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={13} color="currentColor" />
            Back home
          </a>
        </nav>

        <main className="relative pt-28 sm:pt-36 pb-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <motion.div
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.6 }}
              className="text-center max-w-2xl mx-auto mb-16"
            >
              <span className="inline-block text-[10px] font-semibold text-neutral-500 uppercase tracking-[0.25em] font-label mb-3">
                Features
              </span>
              <h1 className="text-3xl sm:text-4xl font-bold text-white font-display tracking-tight">
                Everything you need to score higher
              </h1>
              <p className="mt-4 text-sm text-neutral-400 font-body leading-relaxed">
                One app for practice, measurement, habit, and accountability. Start free — no card needed.
              </p>
              <div className="mt-7 flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  onClick={join}
                  className="bg-white text-neutral-950 text-sm font-bold font-display px-7 py-3 rounded-xl hover:bg-neutral-200 transition-all"
                >
                  Start free
                </button>
                <a
                  href="/diagnostic"
                  className="bg-neutral-900 border border-neutral-800 text-neutral-300 text-sm font-bold font-label px-7 py-3 rounded-xl hover:border-neutral-600 hover:text-white transition-all"
                >
                  Try the readiness check
                </a>
              </div>
            </motion.div>

            <div className="space-y-16">
              {GROUPS.map((group) => (
                <section key={group.label}>
                  <div className="mb-6">
                    <span className="block text-[10px] font-semibold text-neutral-500 uppercase tracking-[0.25em] font-label mb-2">
                      {group.label}
                    </span>
                    <h2 className="text-xl sm:text-2xl font-bold text-white font-display tracking-tight">
                      {group.title}
                    </h2>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    {group.items.map((item) => (
                      <div
                        key={item.title}
                        className="bg-neutral-900/50 border border-neutral-800 rounded-2xl p-5 flex flex-col"
                      >
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.color} mb-4`}>
                          <HugeiconsIcon icon={item.icon} size={20} color="currentColor" />
                        </div>
                        <h3 className="text-sm font-bold text-white font-display">{item.title}</h3>
                        <p className="text-xs text-neutral-400 font-body leading-relaxed mt-1.5 flex-1">
                          {item.desc}
                        </p>

                        {item.href ? (
                          <a
                            href={item.href}
                            className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-bold text-white font-label hover:text-amber-400 transition-colors"
                          >
                            {item.cta}
                            <HugeiconsIcon icon={ArrowRight01Icon} size={13} color="currentColor" />
                          </a>
                        ) : (
                          <button
                            onClick={item.teacher ? teacher : join}
                            className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-bold text-white font-label hover:text-amber-400 transition-colors"
                          >
                            {item.cta}
                            <HugeiconsIcon icon={ArrowRight01Icon} size={13} color="currentColor" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>

            <motion.div
              initial={{ y: 24, opacity: 0 }}
              whileInView={{ y: 0, opacity: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="mt-16 bg-neutral-900/50 border border-neutral-800 rounded-2xl p-6 sm:p-8"
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-8">
                <div className="flex-1">
                  <h2 className="text-lg font-bold text-white font-display">Simple pricing</h2>
                  <p className="text-xs text-neutral-400 font-body mt-1.5 leading-relaxed">
                    Patches are free for tests you took. Consistency is ₦800/month, or Accelerate is ₦3,000 once for February – April.
                  </p>
                </div>
                <div className="flex gap-3">
                  <a
                    href="/#pricing"
                    className="text-[11px] font-bold font-label px-4 py-2.5 rounded-xl border border-neutral-700 text-neutral-300 hover:text-white hover:border-neutral-500 transition-colors"
                  >
                    See pricing
                  </a>
                  <button
                    onClick={join}
                    className="text-[11px] font-bold font-label px-4 py-2.5 rounded-xl bg-white text-neutral-950 hover:bg-neutral-200 transition-colors"
                  >
                    Start free
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </main>

        <footer className="border-t border-neutral-800 py-8">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3">
            <a href="/" className="flex items-center gap-2">
              <div className="w-6 h-6 bg-white rounded-md flex items-center justify-center">
                <span className="text-[7px] font-bold text-neutral-950 font-display leading-none">274</span>
              </div>
              <span className="text-xs font-semibold text-white font-label">274Lab</span>
            </a>
            <p className="text-[9px] text-neutral-600 font-label">
              &copy; {new Date().getFullYear()} 274Lab. All rights reserved.
            </p>
          </div>
        </footer>
      </div>
    </>
  )
}
