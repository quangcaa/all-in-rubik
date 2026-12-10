import { lazy, Suspense, useEffect, useRef, useState, type RefObject } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { Button } from '@rubik/shared/components/ui/button'
import { formulaRedirect, FORMULA_LANDING, CATALOG_LANDING } from './features/learn/learnNavigation'
import { ArrowDownRight, ArrowRight } from 'lucide-react'
import { lessonById } from './features/learn/curriculum'
import type { Theme } from './features/settings/SettingsPage'

const BeginnerPage = lazy(() => import('./features/learn/beginner/BeginnerPage'))
const AlgSetPage = lazy(() => import('./features/learn/cfop/AlgSetPage'))
const AlgCasePage = lazy(() => import('./features/learn/cfop/AlgCasePage'))
const CatalogPage = lazy(() => import('./features/learn/cfop/CatalogPage'))
const SearchPage = lazy(() => import('./features/learn/cfop/SearchPage'))
const RoadmapPage = lazy(() => import('./features/learn/AcademyRoadmapPage'))
const LessonPage = lazy(() => import('./features/learn/AcademyLessonPage'))
const MethodsPage = lazy(() => import('./features/learn/AcademyMethodsPage'))
const NotationPage = lazy(() => import('./features/learn/notation/NotationPage'))
const SettingsPage = lazy(() => import('./features/settings/SettingsPage'))
const DataPage = lazy(() => import('./features/settings/DataPage'))
const TrainerPage = lazy(() => import('./features/trainer/TrainerPage'))
const PllRecognitionPage = lazy(() => import('./features/trainer/PllRecognitionPage'))
const StatsPage = lazy(() => import('./features/trainer/StatsPage'))
const THEME_KEY = 'cubelore-theme'

function readTheme(): Theme {
  try {
    const theme = window.localStorage.getItem(THEME_KEY)
    if (theme === 'light' || theme === 'dark') return theme
  } catch {
    // Theme can still be changed for the current visit.
  }
  return 'system'
}

function LearnRedirect() {
  const { pathname, search, hash } = useLocation()
  return <Navigate to={formulaRedirect(pathname, search, hash)} replace />
}

function LearnLessonRoute() {
  const { lessonId = '' } = useParams()
  const { search } = useLocation()
  const legacyCross = lessonId.toLowerCase() === 'cfop-cross' && new URLSearchParams(search).has('method')
  return lessonById(lessonId) && !legacyCross ? <LessonPage /> : <LearnRedirect />
}

function StartPage() {
  return <div className="page-scroll lore-scroll">
    <div className="lore-sheet lore-start">
      <header className="lore-cover">
        <div>
          <p className="lore-kicker">Sổ tay Rubik 3×3</p>
          <h1 className="lore-title">Từ lần giải đầu<br className="lore-cover-break" /> đến CFOP.</h1>
          <p>Học từng bước nếu bạn mới bắt đầu. Nếu đã biết giải, vào thẳng bộ công thức bạn cần.</p>
        </div>
        <div className="lore-cover-mark" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <span key={i} />)}</div>
      </header>
      <div className="lore-entry-grid">
        <section className="lore-entry lore-entry-learn" aria-labelledby="start-learn">
          <ArrowDownRight className="lore-entry-icon" aria-hidden="true" />
          <h2 id="start-learn">Học giải</h2>
          <p>Giải khối đầu tiên theo Beginner, rồi học cách ghép cặp và xử lý tầng cuối với CFOP.</p>
          <Link className="lore-action lore-primary" to="/learn/roadmap">Xem lộ trình <ArrowRight aria-hidden="true" /></Link>
        </section>
        <section className="lore-entry" aria-labelledby="start-catalog">
          <h2 id="start-catalog">Tra công thức</h2>
          <p>Nhận diện ca, so sánh biến thể và xem lại từng nước xoay.</p>
          <Link className="lore-action" to={CATALOG_LANDING}>Mở danh mục <ArrowRight aria-hidden="true" /></Link>
          <nav className="lore-inline-nav" aria-label="Tra theo bộ">
            <Link to={CATALOG_LANDING}>F2L</Link><Link to="/a/3x3/oll">OLL</Link><Link to="/a/3x3/pll">PLL</Link>
          </nav>
        </section>
      </div>
    </div>
  </div>
}

function RouteAnnouncement({ main, previousPath }: { main: RefObject<HTMLElement | null>; previousPath: RefObject<string> }) {
  const { pathname, search, hash } = useLocation()

  useEffect(() => {
    const content = main.current
    if (!content) return

    const announce = () => {
      const heading = content.querySelector('h1')
      const label = heading?.innerText.trim()
      if (!heading || !label) return false
      document.title = `${label.replace(/\s+/g, ' ')} | CubeLore`
      const fragment = hash && document.getElementById(hash.slice(1))
      if (previousPath.current !== pathname && (!fragment || fragment.contains(heading))) {
        heading.tabIndex = -1
        heading.focus({ preventScroll: true })
      }
      previousPath.current = pathname
      return true
    }

    if (announce()) return
    // A catalog case may need to load before its heading exists.
    const observer = new MutationObserver(() => { if (announce()) observer.disconnect() })
    observer.observe(content, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [pathname, search, hash, main, previousPath])

  return null
}

export default function App() {
  const [theme, setTheme] = useState(readTheme)
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  const previousPath = useRef(pathname)
  const path = pathname.toLowerCase().replace(/\/+$/, '')
  const isCatalog = /^\/a\/3x3(?:\/|$)|^\/learn\/(?:f2l|oll|pll)(?:\/|$)/.test(path)
  const isLearning = !isCatalog && (path === '/learn' || path.startsWith('/learn/'))
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    const apply = () => document.documentElement.classList.toggle('dark', theme === 'dark' || theme === 'system' && !!media?.matches)
    apply()
    media?.addEventListener('change', apply)
    return () => media?.removeEventListener('change', apply)
  }, [theme])

  function changeTheme(next: Theme) {
    setTheme(next)
    try {
      window.localStorage.setItem(THEME_KEY, next)
    } catch {
      // The in-memory selection remains usable without storage.
    }
  }

  return (
    <div className="cubelore-app flex h-full min-h-0 flex-col">
      <header className="cubelore-header">
        <div className="cubelore-header-inner">
          <Link to="/" className="cubelore-brand" aria-current={!path ? 'page' : undefined}>
            <img src="/brand/icon-192.png" alt="" width="28" height="28" />
            CubeLore
          </Link>
          <nav aria-label="Điều hướng CubeLore">
            <Link to="/learn/roadmap" aria-current={isLearning ? 'page' : undefined}>Học giải</Link>
            <Link to={CATALOG_LANDING} aria-current={isCatalog ? 'page' : undefined}>Tra công thức</Link>
            <Link to="/search" aria-current={path === '/search' ? 'page' : undefined}>Tìm kiếm</Link>
            <Link to="/t" aria-current={path === '/t' ? 'page' : undefined}>Luyện tập</Link>
            <Link to="/stats" aria-current={path === '/stats' ? 'page' : undefined}>Thống kê</Link>
            <Link to="/data" aria-current={path === '/data' ? 'page' : undefined}>Dữ liệu</Link>
            <Link to="/settings" aria-current={path === '/settings' ? 'page' : undefined}>Cài đặt</Link>
          </nav>
        </div>
      </header>
      <main ref={main} className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <Suspense fallback={<div className="flex min-h-64 items-center justify-center" role="status">Đang tải…</div>}>
          <Routes>
            <Route path="/" element={<StartPage />} />
            <Route path="/a/3x3" element={<Navigate to={CATALOG_LANDING} replace />} />
            <Route path="/a/3x3/:set/:caseId?" element={<CatalogPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/learn" element={<LearnRedirect />} />
            <Route path="/learn/roadmap" element={<RoadmapPage />} />
            <Route path="/learn/methods" element={<div className="page-scroll flex-1"><MethodsPage /></div>} />
            <Route path="/learn/lesson/:lessonId" element={<div className="page-scroll flex-1" key={pathname}><LearnLessonRoute /></div>} />
            <Route path="/learn/lesson/*" element={<LearnRedirect />} />
            <Route path="/learn/notation" element={<div className="page-scroll flex-1"><NotationPage /></div>} />
            <Route path="/learn/beginner" element={<BeginnerPage />} />
            <Route path="/learn/:set" element={<AlgSetPage />} />
            <Route path="/learn/:set/:caseId" element={<AlgCasePage />} />
            <Route path="/learn/*" element={<LearnRedirect />} />
            <Route path="/t" element={<TrainerPage />} />
            <Route path="/t/pllrecog" element={<PllRecognitionPage />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/data" element={<DataPage />} />
            <Route path="/settings" element={<SettingsPage theme={theme} onThemeChange={changeTheme} />} />
            <Route path="*" element={
              <section className="mx-auto flex min-h-64 max-w-lg flex-col items-center justify-center gap-4 text-center">
                <p className="eyebrow">404</p>
                <h1 className="text-2xl font-semibold">Không tìm thấy trang.</h1>
                <Button asChild><Link to={FORMULA_LANDING}>Về bộ công thức</Link></Button>
              </section>
            } />
          </Routes>
          <RouteAnnouncement main={main} previousPath={previousPath} />
        </Suspense>
      </main>
    </div>
  )
}
