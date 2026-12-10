import type { ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useFocusMode } from './focusMode'
import { ChartIcon, SettingsIcon, TimerIcon } from '@rubik/shared/components/layout/icons'

export function Layout({ children }: { children: ReactNode }) {
  const focus = useFocusMode((s) => s.focus)
  const manualFocus = useFocusMode((s) => s.manualFocus)
  const isTimer = useLocation().pathname === '/'

  return (
    <div className={isTimer ? 'timer-shell app-shell--timer' : 'timer-shell'}>
      <header hidden={isTimer && (focus || manualFocus)} className="timer-site-nav">
        <div className="timer-site-brand">
          <img src="/brand/icon-192.png" alt="" width="192" height="192" className="h-8 w-8" />
          <span>CubeLap</span>
        </div>
        <nav aria-label="Main navigation" className="timer-site-links" onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}>
          {!isTimer && <NavLink to="/" end><TimerIcon /><span>Timer</span></NavLink>}
          <NavLink to="/stats"><ChartIcon /><span>Statistics</span></NavLink>
          <NavLink to="/settings"><SettingsIcon /><span>Settings</span></NavLink>
        </nav>
      </header>
      <main className={`timer-shell-main${isTimer ? '' : ' timer-shell-main-page'}`}>{children}</main>
    </div>
  )
}
