import { lazy, Suspense, useEffect } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Layout } from './components/layout/Layout'
import { SettingsDialog } from './features/settings/SettingsDialog'
import { openSettings } from './store/settingsDialog'
import { Button } from '@rubik/shared/components/ui/button'
import { cubeLoreUrl } from './cubeLoreUrl'
import { useSettings } from './store/settings'

// Tách bundle theo trang: cubing.js (3D, scramble worker) chỉ tải khi cần
const TimerPage = lazy(() => import('./features/timer/TimerPage'))
const TrainerPage = lazy(() => import('./features/trainer/TrainerPage'))

function SettingsRedirect() {
  useEffect(() => { openSettings() }, [])
  return <Navigate to="/" replace />
}

function LearnRedirect() {
  const { pathname, search, hash } = useLocation()
  const href = cubeLoreUrl(pathname, search, hash)

  useEffect(() => {
    try {
      if (new URL(href).origin !== window.location.origin) window.location.replace(href)
    } catch {
      // The link remains available if automatic navigation is blocked.
    }
  }, [href])

  return (
    <section className="mx-auto flex min-h-80 max-w-lg flex-col items-center justify-center gap-4 text-center">
      <h1 className="text-2xl font-semibold">Learn has moved to CubeLore.</h1>
      <Button asChild><a href={href}>Continue to CubeLore</a></Button>
    </section>
  )
}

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
          <Route path="/learn/*" element={<LearnRedirect />} />
          <Route path="/trainer" element={<TrainerPage />} />
          <Route path="/settings" element={<SettingsRedirect />} />
          <Route path="*" element={
            <section className="mx-auto flex min-h-80 max-w-lg flex-col items-center justify-center gap-4 text-center">
              <p className="eyebrow">404</p>
              <h1 className="text-2xl font-semibold">Page not found.</h1>
              <p className="text-sm leading-relaxed text-muted-foreground">This page is unavailable. Return to the timer or browse the formulas.</p>
              <div className="flex gap-3">
                <Button asChild><Link to="/">Open timer</Link></Button>
                <Button asChild variant="outline"><a href={cubeLoreUrl()}>Formulas on CubeLore</a></Button>
              </div>
            </section>
          } />
        </Routes>
      </Suspense>
      <SettingsDialog />
    </Layout>
  )
}
