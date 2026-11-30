import { lazy, Suspense, useEffect } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { Layout } from './components/layout/Layout'
import { Button } from './components/ui/button'
import { useSettings } from './store/settings'

// Tách bundle theo trang: cubing.js (3D, scramble worker) chỉ tải khi cần
const TimerPage = lazy(() => import('./features/timer/TimerPage'))
const StatsPage = lazy(() => import('./features/stats/StatsPage'))
const LearnHome = lazy(() => import('./features/learn/LearnHome'))
const AcademyLessonPage = lazy(() => import('./features/learn/AcademyLessonPage'))
const AcademyRoadmapPage = lazy(() => import('./features/learn/AcademyRoadmapPage'))
const AcademyMethodsPage = lazy(() => import('./features/learn/AcademyMethodsPage'))
const NotationPage = lazy(() => import('./features/learn/notation/NotationPage'))
const BeginnerPage = lazy(() => import('./features/learn/beginner/BeginnerPage'))
const AlgSetPage = lazy(() => import('./features/learn/cfop/AlgSetPage'))
const AlgCasePage = lazy(() => import('./features/learn/cfop/AlgCasePage'))
const TrainerPage = lazy(() => import('./features/trainer/TrainerPage'))
const SettingsPage = lazy(() => import('./features/settings/SettingsPage'))

export default function App() {
  const theme = useSettings((s) => s.theme)
  const accent = useSettings((s) => s.accentColor)
  const background = useSettings((s) => s.backgroundColor)
  const font = useSettings((s) => s.timerFont)

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    const apply = () => document.documentElement.classList.toggle('dark', theme === 'dark' || theme === 'system' && !!media?.matches)
    apply()
    media?.addEventListener('change', apply)
    return () => media?.removeEventListener('change', apply)
  }, [theme])
  useEffect(() => {
    const root = document.documentElement
    if (accent) root.style.setProperty('--color-brand', accent)
    else root.style.removeProperty('--color-brand')
    if (background) root.style.setProperty('--app-bg', background)
    else root.style.removeProperty('--app-bg')
    root.style.setProperty('--preferred-timer-font', font === 'mono' ? 'var(--font-mono)' : font === 'sans' ? 'var(--font-sans)' : 'var(--font-timer)')
  }, [accent, background, font])

  return (
    <Layout>
      <Suspense
        fallback={
          <div className="flex h-full min-h-64 flex-col items-center justify-center gap-4" role="status" aria-label="Loading">
            <span className="size-6 animate-spin rounded-full border-2 border-primary/20 border-t-primary motion-reduce:animate-none" aria-hidden="true" />
            <span className="text-sm text-muted-foreground">Loading…</span>
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<TimerPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/learn" element={<LearnHome />} />
          <Route path="/learn/roadmap" element={<AcademyRoadmapPage />} />
          <Route path="/learn/methods" element={<AcademyMethodsPage />} />
          <Route path="/learn/lesson/:lessonId" element={<AcademyLessonPage />} />
          <Route path="/learn/notation" element={<NotationPage />} />
          <Route path="/learn/beginner" element={<BeginnerPage />} />
          <Route path="/learn/:set" element={<AlgSetPage />} />
          <Route path="/learn/:set/:caseId" element={<AlgCasePage />} />
          <Route path="/trainer" element={<TrainerPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={
            <section className="mx-auto flex min-h-80 max-w-lg flex-col items-center justify-center gap-4 text-center">
              <p className="eyebrow">404</p>
              <h1 className="text-2xl font-semibold">Page not found.</h1>
              <p className="text-sm leading-relaxed text-muted-foreground">This page is unavailable. Return to the timer or explore the Academy.</p>
              <div className="flex gap-3">
                <Button asChild><Link to="/">Open timer</Link></Button>
                <Button asChild variant="outline"><Link to="/learn">Academy</Link></Button>
              </div>
            </section>
          } />
        </Routes>
      </Suspense>
    </Layout>
  )
}
