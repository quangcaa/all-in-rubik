import { useEffect, useRef, useState, type ReactNode } from 'react'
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
      { to: '/', label: 'Timer', icon: TimerIcon, end: true },
      { to: '/stats', label: 'Statistics', icon: ChartIcon },
    ],
  },
  {
    title: 'Academy',
    items: [
      { to: '/learn', label: 'Learn', icon: BookIcon },
      { to: '/trainer', label: 'Trainer', icon: TargetIcon },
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
      <nav className="flex-1 space-y-5 overflow-y-auto px-2 py-2">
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
                  className={({ isActive }) =>
                    `group relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span className="absolute top-1/2 left-0 h-5 w-0.5 -translate-y-1/2 rounded-r bg-indigo-500" />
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
          className={({ isActive }) =>
            `order-2 flex h-11 w-11 items-center justify-center rounded-lg transition-colors ${
              isActive
                ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
            }`
          }
        >
          <SettingsIcon className="h-5 w-5 shrink-0" />
        </NavLink>
        <button
          onClick={() => set('theme', dark ? 'light' : 'dark')}
          title={dark ? 'Switch to light theme' : 'Switch to dark theme'}
          aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="order-1 flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100"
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
  const location = useLocation()
  const [navigationOpen, setNavigationOpen] = useState(false)
  const isTimer = location.pathname === '/'
  const navigationHidden = isTimer && (focus || manualFocus)

  if (navigationHidden && navigationOpen) setNavigationOpen(false)

  useEffect(() => {
    if (!navigationOpen) return
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      if (timerNavigation.current?.contains(document.activeElement)) {
        document.getElementById('timer-navigation-toggle')?.focus({ preventScroll: true })
      }
      setNavigationOpen(false)
    }
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [navigationOpen])

  return (
    <NavigationDrawerContext.Provider value={{ open: navigationOpen && !navigationHidden, openDrawer: () => setNavigationOpen(true) }}>
      <div className="timer-shell" data-navigation-open={navigationOpen && !navigationHidden}>
        <div hidden={navigationHidden} className="timer-shell-brand timer-brand-group" onKeyDown={(event) => { if (event.key !== 'Escape') event.stopPropagation() }} onKeyUp={(event) => event.stopPropagation()}>
          <button id="timer-navigation-toggle" type="button" className="timer-platform-brand" onClick={() => setNavigationOpen((open) => !open)} aria-label={navigationOpen ? 'AIR — Close navigation' : 'AIR — Open navigation'} aria-expanded={navigationOpen && !navigationHidden} aria-controls="timer-navigation">
            <img src="/brand/icon-192.png" alt="" width="192" height="192" className="h-8 w-8" />
            <svg className="timer-platform-brand-chevron" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="m14 6-6 6 6 6" /></svg>
          </button>
          <span className="timer-product-brand text-sm font-semibold">{navigationOpen || !isTimer ? 'All In Rubik' : 'AIRTimer'}</span>
        </div>
        <aside ref={timerNavigation} id="timer-navigation" aria-label="AIR navigation" aria-hidden={!navigationOpen || navigationHidden} inert={!navigationOpen || navigationHidden} className="timer-navigation" onKeyDown={(event) => { if (event.key !== 'Escape') event.stopPropagation() }} onKeyUp={(event) => event.stopPropagation()}>
          <SidebarBody onNavigate={() => { if (window.matchMedia?.('(max-width: 767px)').matches) setNavigationOpen(false) }} />
        </aside>
        <main className={`timer-shell-main${isTimer ? '' : ' timer-shell-main-page'}`}>{children}</main>
      </div>
    </NavigationDrawerContext.Provider>
  )
}
