import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { NavigationDrawerContext } from './navigationDrawer'
import { NavLink, useLocation } from 'react-router-dom'
import { useSettings } from '../../store/settings'
import { useFocusMode } from './focusMode'
import {
  BookIcon,
  ChartIcon,
  MoonIcon,
  SettingsIcon,
  SunIcon,
  TargetIcon,
  TimerIcon,
} from './icons'

interface NavItem {
  to: string
  label: string
  icon: (props: { className?: string }) => ReactNode
  end?: boolean
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Practice',
    items: [
      { to: '/', label: 'AIRTimer', icon: TimerIcon, end: true },
      { to: '/trainer', label: 'AIRTrainer', icon: TargetIcon },
      { to: '/stats', label: 'Statistics', icon: ChartIcon },
    ],
  },
  {
    title: 'Academy',
    items: [
      { to: '/learn', label: 'Learn', icon: BookIcon },
    ],
  },
]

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
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-0.5">
            <div className="eyebrow px-2 pb-1">{group.title}</div>
            {group.items.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  className="app-nav-item relative flex min-h-11 items-center gap-3 rounded-[var(--app-panel-radius)] px-3 text-sm font-medium transition-colors"
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span className="absolute top-1/2 left-0 h-5 w-0.5 -translate-y-1/2 rounded-r bg-[var(--app-accent)]" />
                      )}
                      <Icon className="h-5 w-5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </>
                  )}
                </NavLink>
              )
            })}
          </div>
        ))}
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
  const isLearn = /^\/learn(?:\/|$)/i.test(location.pathname)
  const product = navigationOpen ? 'All In Rubik' : isTimer ? 'AIRTimer' : isTrainer ? 'AIRTrainer' : isLearn ? 'Learn' : 'All In Rubik'
  const navigationHidden = isTimer && (focus || manualFocus)

  if (navigationHidden && navigationOpen) setNavigationOpen(false)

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
    <NavigationDrawerContext.Provider value={{ open: navigationOpen && !navigationHidden, openDrawer: () => setNavigationOpen(true) }}>
      <div className="timer-shell" data-navigation-open={navigationOpen && !navigationHidden}>
        <div hidden={navigationHidden} className="timer-shell-brand timer-brand-group" onKeyDown={onNavigationKeyDown} onKeyUp={(event) => event.stopPropagation()}>
          <button ref={navigationToggle} id="timer-navigation-toggle" type="button" className="timer-platform-brand" onClick={() => setNavigationOpen((open) => !open)} aria-label={navigationOpen ? 'AIR — Close navigation' : 'AIR — Open navigation'} aria-expanded={navigationOpen && !navigationHidden} aria-controls="timer-navigation">
            <img src="/brand/icon-192.png" alt="" width="192" height="192" className="h-8 w-8" />
            <svg className="timer-platform-brand-chevron" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="m14 6-6 6 6 6" /></svg>
          </button>
          <span className="timer-product-brand text-sm font-semibold">{product}</span>
        </div>
        <aside ref={timerNavigation} id="timer-navigation" aria-label="AIR navigation" aria-hidden={!navigationOpen || navigationHidden} inert={!navigationOpen || navigationHidden} className="timer-navigation" onKeyDown={onNavigationKeyDown} onKeyUp={(event) => event.stopPropagation()}>
          <SidebarBody onNavigate={() => { if (window.matchMedia?.('(max-width: 767px)').matches) closeNavigation() }} />
        </aside>
        <main className={`timer-shell-main${isTimer ? '' : ' timer-shell-main-page'}`}>{children}</main>
      </div>
    </NavigationDrawerContext.Provider>
  )
}
