import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { NavigationDrawerContext } from './navigationDrawer'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useSettings } from '../../store/settings'
import { useFocusMode } from './focusMode'
import { cubeLoreUrl } from '../../cubeLoreUrl'
import {
  BookIcon,
  ChartIcon,
  MoonIcon,
  SettingsIcon,
  SunIcon,
  TargetIcon,
  TimerIcon,
} from '@rubik/shared/components/layout/icons'

interface NavItem {
  to: string
  label: string
  icon: (props: { className?: string }) => ReactNode
  end?: boolean
}

const PRACTICE_LINKS: NavItem[] = [
  { to: '/', label: 'Timer', icon: TimerIcon, end: true },
  { to: '/trainer', label: 'Trainer', icon: TargetIcon },
  { to: '/stats', label: 'Statistics', icon: ChartIcon },
]
const NAV_ITEM_CLASS = 'app-nav-item relative flex min-h-11 items-center gap-3 rounded-[var(--app-panel-radius)] px-3 text-sm font-medium transition-colors'

function SidebarBody({ onNavigate }: { onNavigate: () => void }) {
  const theme = useSettings((s) => s.theme)
  const set = useSettings((s) => s.set)
  const [systemDark, setSystemDark] = useState(() => !!window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!media) return
    const update = () => setSystemDark(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  const dark = theme === 'dark' || theme === 'system' && systemDark

  return (
    <div className="flex h-full flex-col">
      <nav aria-label="Main navigation" className="min-h-0 flex-1 space-y-4 overflow-y-auto px-[var(--app-panel-gap)] py-2">
        <div className="space-y-0.5">
          <div className="eyebrow px-2 pb-1">Practice</div>
          {PRACTICE_LINKS.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} onClick={onNavigate} className={NAV_ITEM_CLASS}>
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute top-1/2 left-0 h-5 w-0.5 -translate-y-1/2 rounded-r bg-[var(--app-accent)]" />
                  )}
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="truncate">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
        <div className="space-y-0.5">
          <div className="eyebrow px-2 pb-1">Academy</div>
          <a href={cubeLoreUrl()} onClick={onNavigate} className={NAV_ITEM_CLASS}>
            <BookIcon className="h-5 w-5 shrink-0" />
            <span className="truncate">Learn on CubeLore</span>
          </a>
        </div>
      </nav>

      <div className="flex items-center justify-between px-2 py-2">
        <NavLink
          to="/settings"
          onClick={onNavigate}
          aria-label="Settings"
          title="Settings"
          className="icon-action order-2 flex h-11 w-11 items-center justify-center rounded-lg"
        >
          <SettingsIcon className="h-5 w-5 shrink-0" />
        </NavLink>
        <button
          onClick={() => set('theme', dark ? 'light' : 'dark')}
          title={dark ? 'Switch to light theme' : 'Switch to dark theme'}
          aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="icon-action order-1 flex h-11 w-11 items-center justify-center rounded-lg"
        >
          {dark ? <SunIcon className="h-5 w-5 shrink-0" /> : <MoonIcon className="h-5 w-5 shrink-0" />}
        </button>
      </div>
    </div>
  )
}

export function Layout({ children }: { children: ReactNode }) {
  const focus = useFocusMode((s) => s.focus)
  const manualFocus = useFocusMode((s) => s.manualFocus)
  const timerNavigation = useRef<HTMLElement>(null)
  const navigationToggle = useRef<HTMLButtonElement>(null)
  const location = useLocation()
  const [navigationOpen, setNavigationOpen] = useState(false)
  const isTimer = location.pathname === '/'
  const isTrainer = /^\/trainer\/?$/i.test(location.pathname)
  const product = !navigationOpen && isTrainer ? 'Trainer' : 'CubeLap'

  if (isTimer && navigationOpen) setNavigationOpen(false)

  const closeNavigation = useCallback(() => {
    if (timerNavigation.current?.contains(document.activeElement)) {
      navigationToggle.current?.focus({ preventScroll: true })
    }
    setNavigationOpen(false)
  }, [])

  function onNavigationKeyDown(event: KeyboardEvent) {
    event.stopPropagation()
    if (navigationOpen && event.key === 'Escape' && !event.defaultPrevented) {
      event.preventDefault()
      closeNavigation()
    }
  }

  useEffect(() => {
    if (!navigationOpen) return
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      closeNavigation()
    }
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [navigationOpen, closeNavigation])

  return (
    <NavigationDrawerContext.Provider value={{ open: navigationOpen, openDrawer: () => { if (!isTimer) setNavigationOpen(true) } }}>
      <div className={isTimer ? 'timer-shell app-shell--timer' : 'timer-shell'} data-navigation-open={navigationOpen}>
        {isTimer ? (
          <header hidden={focus || manualFocus} className="timer-site-nav">
            <div className="timer-site-brand">
              <img src="/brand/icon-192.png" alt="" width="192" height="192" className="h-8 w-8" />
              <span>CubeLap</span>
            </div>
            <nav aria-label="Main navigation" className="timer-site-links" onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}>
              <Link to="/stats"><ChartIcon /><span>Statistics</span></Link>
              <Link to="/settings"><SettingsIcon /><span>Settings</span></Link>
            </nav>
          </header>
        ) : (
          <>
            <div className="timer-shell-brand timer-brand-group" onKeyDown={onNavigationKeyDown} onKeyUp={(event) => event.stopPropagation()}>
              <button ref={navigationToggle} id="timer-navigation-toggle" type="button" className="timer-platform-brand" onClick={() => setNavigationOpen((open) => !open)} aria-label={navigationOpen ? 'CubeLap — Close navigation' : 'CubeLap — Open navigation'} aria-expanded={navigationOpen} aria-controls="timer-navigation">
                <img src="/brand/icon-192.png" alt="" width="192" height="192" className="h-8 w-8" />
                <svg className="timer-platform-brand-chevron" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="m14 6-6 6 6 6" /></svg>
              </button>
              <span className="timer-product-brand text-sm font-semibold">{product}</span>
            </div>
            <aside ref={timerNavigation} id="timer-navigation" aria-label="CubeLap navigation" aria-hidden={!navigationOpen} inert={!navigationOpen} className="timer-navigation" onKeyDown={onNavigationKeyDown} onKeyUp={(event) => event.stopPropagation()}>
              <SidebarBody onNavigate={() => { if (window.matchMedia?.('(max-width: 767px)').matches) closeNavigation() }} />
            </aside>
          </>
        )}
        <main className={`timer-shell-main${isTimer ? '' : ' timer-shell-main-page'}`}>{children}</main>
      </div>
    </NavigationDrawerContext.Provider>
  )
}
