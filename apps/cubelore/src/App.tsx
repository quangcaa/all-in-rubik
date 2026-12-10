import { lazy, Suspense, useEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Button } from '@rubik/shared/components/ui/button'
import { PUZZLES, casesOfSet, getPuzzle, setsOfPuzzle, type PuzzleId } from '@rubik/shared/data/algs'
import { formulaRedirect, catalogHref, puzzleHref } from './features/learn/learnNavigation'
import { BookOpen, Box, Eye, Menu, Moon, Search, Sun, Timer, X } from 'lucide-react'
import { CatalogThumbnail } from './features/learn/cfop/CatalogThumbnail'
import { lessonById } from './features/learn/curriculum'
import { searchCases } from './features/learn/cfop/searchIndex'
import { useAlgProgressMap } from './features/learn/shared'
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

function PuzzleChooser() {
  return <ul className="sc-tiles" aria-label="Chọn loại puzzle">
    {PUZZLES.map(({ id, label }) => <li key={id}>
      <Link className="sc-tile" to={puzzleHref(id)}>
        <span className="sc-tile-image"><Box aria-hidden="true" /></span>
        <strong>{label}</strong>
        <span className="sc-count">{setsOfPuzzle(id).length} bộ</span>
      </Link>
    </li>)}
  </ul>
}

function SetTiles({ puzzle }: { puzzle: PuzzleId }) {
  const progress = useAlgProgressMap()
  return <ul className="sc-set-tiles" aria-label="Bộ công thức">
    {setsOfPuzzle(puzzle).map((set) => {
      const cases = casesOfSet(set.id)
      const learned = cases.filter((entry) => progress.get(entry.id)?.status === 'learned').length
      return <li key={set.id}>
        <Link to={catalogHref(puzzle, set.id)}>
          <strong>{set.shortName}</strong>
          <span className="sc-count" aria-label={`Đã thuộc ${learned} trên ${cases.length}`}>{learned}/{cases.length}</span>
        </Link>
      </li>
    })}
  </ul>
}

const tools = [
  { to: '/t', icon: Timer, title: 'Luyện tập', note: 'Bấm giờ theo ca và bộ' },
  { to: '/t/pllrecog', icon: Eye, title: 'Nhận diện PLL', note: 'Đoán ca từ hai mặt' },
  { to: '/learn/roadmap', icon: BookOpen, title: 'Học giải', note: 'Từ Beginner đến CFOP' },
] as const

const HOME_RESULT_LIMIT = 24

/** SpeedCubeDB-style start page: one search bar, category icons, and live results that replace them. */
function StartPage() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const q = query.trim()
  const results = q ? searchCases(q) : []
  function submit(event: FormEvent) {
    event.preventDefault()
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search')
  }
  return <div className="page-scroll lore-scroll">
    <h1 className="sr-only">CubeLore</h1>
    <form className="sc-home-search" role="search" onSubmit={submit}>
      <div>
        <input type="search" aria-label="Tìm công thức" placeholder="Tìm trên CubeLore…" autoComplete="off" maxLength={200} value={query} onChange={(event) => setQuery(event.target.value)} autoFocus />
        <button type="submit" aria-label="Tìm"><Search aria-hidden="true" /></button>
      </div>
    </form>
    <div className="lore-sheet sc-home">
      {!q ? <>
        <PuzzleChooser />
        <ul className="sc-tiles" aria-label="Công cụ">
          {tools.map(({ to, icon: Icon, title }) => <li key={to}>
            <Link className="sc-tile" to={to}><span className="sc-tile-image"><Icon aria-hidden="true" /></span><strong>{title}</strong></Link>
          </li>)}
        </ul>
      </> : <section aria-label="Kết quả tìm kiếm">
        <p className="sc-home-count" role="status">{results.length ? `${results.length} kết quả` : 'Không tìm thấy ca phù hợp.'}</p>
        <ul className="sc-home-results">
          {results.slice(0, HOME_RESULT_LIMIT).map(({ entry, group, variant, set }) => <li key={entry.id}>
            <Link to={catalogHref(entry.puzzle, entry.set, entry.id)}>
              <span className="sc-home-thumb"><CatalogThumbnail entry={entry} label={`Minh họa ${entry.name}`} /></span>
              <span className="sc-home-meta">
                <small>{getPuzzle(entry.puzzle)?.label} / {set.shortName} / <span lang="en">{group}</span></small>
                <strong>{entry.name}</strong>
                {entry.algs[variant] ? <code>{entry.algs[variant]}</code> : <span>Chưa có công thức</span>}
              </span>
            </Link>
          </li>)}
        </ul>
        {results.length > HOME_RESULT_LIMIT && <Link className="lore-text-link" to={`/search?q=${encodeURIComponent(q)}`}>Xem tất cả {results.length} kết quả →</Link>}
      </section>}
    </div>
  </div>
}

function PuzzlePage() {
  const { puzzle: id } = useParams()
  const puzzle = getPuzzle(id?.toLowerCase() ?? '')
  if (!puzzle) return <Navigate to="/" replace />
  return <div className="page-scroll lore-scroll">
    <div className="lore-sheet">
      <nav className="sc-breadcrumb" aria-label="Vị trí"><Link to="/">Trang chủ</Link><span aria-hidden="true">/</span><span aria-current="page">{puzzle.label}</span></nav>
      <h1 className="lore-title">{puzzle.label}</h1>
      <p><Link className="lore-text-link" to={`/search?puzzle=${puzzle.id}`}>Tìm công thức {puzzle.label} →</Link></p>
      <SetTiles puzzle={puzzle.id} />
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
      const page = label.replace(/\s+/g, ' ')
      document.title = page === 'CubeLore' ? page : `${page} | CubeLore`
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

function prefersDark() {
  return !!window.matchMedia?.('(prefers-color-scheme: dark)').matches
}

export default function App() {
  const [theme, setTheme] = useState(readTheme)
  const [menu, setMenu] = useState<string | null>(null)
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  const previousPath = useRef(pathname)
  const path = pathname.toLowerCase().replace(/\/+$/, '')
  const activePuzzle = path.startsWith('/a/') ? getPuzzle(path.split('/')[2]) : undefined
  const isCatalog = !!activePuzzle || /^\/learn\/(?:f2l|oll|pll)(?:\/|$)/.test(path)
  const isLearning = !isCatalog && (path === '/learn' || path.startsWith('/learn/'))
  const menuOpen = menu === pathname
  const dark = theme === 'dark' || theme === 'system' && prefersDark()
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
      <header className="cubelore-header" data-open={menuOpen}>
        <div className="cubelore-header-inner">
          <Link to="/" className="cubelore-brand" aria-current={!path ? 'page' : undefined}>
            <img src="/brand/icon-192.png" alt="" width="28" height="28" />
            CubeLore
          </Link>
          <button type="button" className="cubelore-header-icon cubelore-theme-toggle" aria-label={dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'} onClick={() => changeTheme(dark ? 'light' : 'dark')}>
            {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
          </button>
          <button type="button" className="cubelore-header-icon cubelore-menu-toggle" aria-expanded={menuOpen} aria-controls="cubelore-nav" aria-label={menuOpen ? 'Đóng menu' : 'Mở menu'} onClick={() => setMenu(menuOpen ? null : pathname)}>
            {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
          <nav id="cubelore-nav" aria-label="Điều hướng CubeLore">
            <Link to="/learn/roadmap" aria-current={isLearning ? 'page' : undefined}>Học giải</Link>
            <Link to={activePuzzle ? puzzleHref(activePuzzle.id) : '/'} aria-current={isCatalog ? 'page' : undefined}>Tra công thức</Link>
            <Link to="/search" aria-current={path === '/search' ? 'page' : undefined}>Tìm kiếm</Link>
            <Link to="/t" aria-current={path === '/t' || path === '/t/pllrecog' ? 'page' : undefined}>Luyện tập</Link>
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
            <Route path="/a" element={<Navigate to="/" replace />} />
            <Route path="/a/:puzzle" element={<PuzzlePage />} />
            <Route path="/a/:puzzle/:set/:caseId?" element={<CatalogPage />} />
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
                <Button asChild><Link to="/">Về trang chủ</Link></Button>
              </section>
            } />
          </Routes>
          <RouteAnnouncement main={main} previousPath={previousPath} />
        </Suspense>
      </main>
    </div>
  )
}
