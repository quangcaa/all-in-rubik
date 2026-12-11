import type { ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { SettingsIcon, TimerIcon } from '@rubik/shared/components/layout/icons'
import { openSettings } from '../../store/settingsDialog'

export function SiteHeader({ children, hidden, inert, invisible }: {
  children?: ReactNode
  hidden?: boolean
  inert?: boolean
  invisible?: boolean
}) {
  return (
    <header hidden={hidden} inert={inert} className={`timer-site-nav${children ? ' timer-site-nav--controls' : ''}${invisible ? ' invisible' : ''}`}>
      <div className="timer-site-brand">
        <img src="/brand/icon-192.png" alt="" width="192" height="192" />
        <span>CubeLap</span>
      </div>
      {children}
      {!children && <nav aria-label="Main navigation" className="timer-site-links" onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}>
        <NavLink to="/" end><TimerIcon /><span>Timer</span></NavLink>
        <button type="button" aria-label="Settings" onClick={openSettings}><SettingsIcon /><span>Settings</span></button>
      </nav>}
    </header>
  )
}

export function Layout({ children }: { children: ReactNode }) {
  const isTimer = useLocation().pathname === '/'

  return (
    <div className={isTimer ? 'timer-shell app-shell--timer' : 'timer-shell'}>
      {!isTimer && <SiteHeader />}
      <main className={`timer-shell-main${isTimer ? '' : ' timer-shell-main-page'}`}>{children}</main>
    </div>
  )
}
