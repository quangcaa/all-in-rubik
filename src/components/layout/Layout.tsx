import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Modal } from '../Modal'
import { NavigationDrawerContext } from './navigationDrawer'
import { NavLink, useLocation } from 'react-router-dom'
import { useSettings } from '../../store/settings'
import { useFocusMode } from './focusMode'
import {
  BookIcon,
  ChartIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MenuIcon,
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

const RAIL_KEY = 'air-rail-collapsed'

function SidebarBody({ collapsed, onNavigate, showBrand = true }: { collapsed: boolean; onNavigate?: () => void; showBrand?: boolean }) {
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
      {showBrand && <div className={`flex h-14 items-center gap-2.5 px-3 ${collapsed ? 'justify-center' : ''}`}>
        <NavLink to="/" onClick={onNavigate} aria-label="AIR — All in Rubik" className="flex min-w-0 items-center">
          {collapsed ? (
            <img src="/brand/cube-responsive-3x3-color.svg" alt="" width="500" height="580" className="h-8 w-auto shrink-0" />
          ) : (
            <>
              <img src="/brand/air-horizontal-light.svg" alt="" width="613" height="304" className="h-9 w-auto max-w-full object-contain dark:hidden" />
              <img src="/brand/air-horizontal-dark.svg" alt="" width="613" height="304" className="hidden h-9 w-auto max-w-full object-contain dark:block" />
            </>
          )}
        </NavLink>
      </div>}

      <nav className="flex-1 space-y-5 overflow-y-auto px-2 py-2">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-0.5">
            {!collapsed && <div className="eyebrow px-2 pb-1">{group.title}</div>}
            {group.items.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `group relative flex h-9 items-center gap-2.5 rounded-lg text-sm font-medium transition-colors ${
                      collapsed ? 'justify-center px-0' : 'px-2.5'
                    } ${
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
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </>
                  )}
                </NavLink>
              )
            })}
          </div>
        ))}
      </nav>

      <div className="space-y-0.5 border-t border-slate-200 px-2 py-2 dark:border-slate-800">
        <NavLink
          to="/settings"
          onClick={onNavigate}
          title={collapsed ? 'Settings' : undefined}
          className={({ isActive }) =>
            `flex h-9 items-center gap-2.5 rounded-lg text-sm font-medium transition-colors ${
              collapsed ? 'justify-center px-0' : 'px-2.5'
            } ${
              isActive
                ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
            }`
          }
        >
          <SettingsIcon className="h-5 w-5 shrink-0" />
          {!collapsed && <span>Settings</span>}
        </NavLink>
        <button
          onClick={() => set('theme', dark ? 'light' : 'dark')}
          title={dark ? 'Switch to light theme' : 'Switch to dark theme'}
          className={`flex h-9 w-full items-center gap-2.5 rounded-lg text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100 ${
            collapsed ? 'justify-center px-0' : 'px-2.5'
          }`}
        >
          {dark ? <SunIcon className="h-5 w-5 shrink-0" /> : <MoonIcon className="h-5 w-5 shrink-0" />}
          {!collapsed && <span>{dark ? 'Light mode' : 'Dark mode'}</span>}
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
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(RAIL_KEY) === '1')
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    localStorage.setItem(RAIL_KEY, collapsed ? '1' : '0')
  }, [collapsed])

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (location.pathname !== '/') return
    return useFocusMode.subscribe((state) => {
      if (state.focus || state.manualFocus) setMobileOpen(false)
    })
  }, [location.pathname])

  useEffect(() => {
    if (location.pathname !== '/' || !mobileOpen) return
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      if (timerNavigation.current?.contains(document.activeElement)) {
        document.getElementById('timer-navigation-toggle')?.focus({ preventScroll: true })
      }
      setMobileOpen(false)
    }
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [location.pathname, mobileOpen])

  if (location.pathname === '/') return (
    <NavigationDrawerContext.Provider value={{ open: mobileOpen, openDrawer: () => setMobileOpen(true) }}>
      <div className="timer-shell" data-navigation-open={mobileOpen && !focus && !manualFocus}>
        <div hidden={focus || manualFocus} className="timer-shell-brand timer-brand-group" onKeyDown={(event) => { if (event.key !== 'Escape') event.stopPropagation() }} onKeyUp={(event) => event.stopPropagation()}>
          <button id="timer-navigation-toggle" type="button" className="timer-platform-brand" onClick={() => setMobileOpen((open) => !open)} aria-label={mobileOpen ? 'AIR — Close navigation' : 'AIR — Open navigation'} aria-expanded={mobileOpen} aria-controls="timer-navigation">
            <img src="/brand/icon-192.png" alt="" width="192" height="192" className="h-8 w-8" />
            <svg className="timer-platform-brand-chevron" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="m14 6-6 6 6 6" /></svg>
          </button>
          <span className="timer-product-brand text-sm font-semibold">{mobileOpen ? 'All In Rubik' : 'AIRTimer'}</span>
        </div>
        <aside ref={timerNavigation} id="timer-navigation" aria-label="AIR navigation" aria-hidden={!mobileOpen || focus || manualFocus} inert={!mobileOpen || focus || manualFocus} className="timer-navigation" onKeyDown={(event) => { if (event.key !== 'Escape') event.stopPropagation() }} onKeyUp={(event) => event.stopPropagation()}>
          <SidebarBody collapsed={false} showBrand={false} onNavigate={() => setMobileOpen(false)} />
        </aside>
        <main className="timer-shell-main">{children}</main>
      </div>
    </NavigationDrawerContext.Provider>
  )

  return (
    <div className="app-shell flex h-full overflow-hidden">
      {/* Sidebar desktop */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-slate-200 bg-white transition-[width] duration-200 lg:flex dark:border-slate-800 dark:bg-slate-900 ${
          focus ? 'w-0 overflow-hidden border-r-0' : collapsed ? 'w-16' : 'w-56'
        }`}
      >
        <div className="min-h-0 flex-1">
          <SidebarBody collapsed={collapsed} />
        </div>
        <button
          onClick={() => setCollapsed((v) => !v)}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="mx-2 mb-2 flex h-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          {collapsed ? <ChevronRightIcon className="h-4 w-4" /> : <ChevronLeftIcon className="h-4 w-4" />}
        </button>
      </aside>

      {/* Drawer mobile */}
      <Modal open={mobileOpen && !focus} onClose={() => setMobileOpen(false)} title="AIR navigation" variant="drawer">
        <SidebarBody collapsed={false} onNavigate={() => setMobileOpen(false)} />
      </Modal>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header mobile */}
        <header
          className={`flex h-14 shrink-0 items-center gap-2 border-b border-slate-200 bg-white/85 px-3 backdrop-blur lg:hidden dark:border-slate-800 dark:bg-slate-900/85 ${
            focus ? 'hidden' : ''
          }`}
        >
          <button className="btn-ghost px-2" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <MenuIcon className="h-5 w-5" />
          </button>
          <NavLink to="/" aria-label="AIR — All in Rubik" className="flex min-w-0 items-center">
            <img src="/brand/air-horizontal-light.svg" alt="" width="613" height="304" className="h-9 w-auto max-w-full object-contain dark:hidden" />
            <img src="/brand/air-horizontal-dark.svg" alt="" width="613" height="304" className="hidden h-9 w-auto max-w-full object-contain dark:block" />
          </NavLink>
          <NavLink to="/settings" className="btn-ghost ml-auto px-2" aria-label="Settings">
            <SettingsIcon className="h-5 w-5" />
          </NavLink>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  )
}
