import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes } from 'react-router-dom'
import { Layout } from './components/layout/Layout'
import { useSettings } from './store/settings'

// Tách bundle theo trang: cubing.js (3D, scramble worker) chỉ tải khi cần
const TimerPage = lazy(() => import('./features/timer/TimerPage'))
const StatsPage = lazy(() => import('./features/stats/StatsPage'))
const LearnHome = lazy(() => import('./features/learn/LearnHome'))
const NotationPage = lazy(() => import('./features/learn/notation/NotationPage'))
const BeginnerPage = lazy(() => import('./features/learn/beginner/BeginnerPage'))
const AlgSetPage = lazy(() => import('./features/learn/cfop/AlgSetPage'))
const AlgCasePage = lazy(() => import('./features/learn/cfop/AlgCasePage'))
const TrainerPage = lazy(() => import('./features/trainer/TrainerPage'))
const SettingsPage = lazy(() => import('./features/settings/SettingsPage'))

export default function App() {
  const theme = useSettings((s) => s.theme)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  return (
    <Layout>
      <Suspense fallback={<div className="p-8 text-center text-slate-500">Loading…</div>}>
        <Routes>
          <Route path="/" element={<TimerPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/learn" element={<LearnHome />} />
          <Route path="/learn/notation" element={<NotationPage />} />
          <Route path="/learn/beginner" element={<BeginnerPage />} />
          <Route path="/learn/:set" element={<AlgSetPage />} />
          <Route path="/learn/:set/:caseId" element={<AlgCasePage />} />
          <Route path="/trainer" element={<TrainerPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<div className="p-8 text-center">Page not found.</div>} />
        </Routes>
      </Suspense>
    </Layout>
  )
}
