import type { ReactNode } from 'react'

interface Props {
  active: boolean
  focused?: boolean
  busy?: boolean
  widgets: Record<'timer' | 'scramble' | 'preview' | 'history' | 'stats', ReactNode>
}

export function TimerWorkspace({ active, focused = false, busy = false, widgets }: Props) {
  return (
    <div className={`cube-desk ${active ? 'cube-desk-active' : ''}${focused ? ' cube-desk-focused' : ''}`}>
      <div className="cube-desk-stage">
        <div className="cube-desk-main">
          <section className="cube-desk-scramble" aria-label="Scramble" hidden={focused} inert={active || focused || busy}>{widgets.scramble}</section>
          <section className="cube-desk-clock" aria-label="Timer">{widgets.timer}</section>
        </div>
      </div>
      <div className="cube-desk-panels" inert={active || focused || busy}>
        <section className="cube-desk-solves" aria-label="Solve history">{widgets.history}</section>
        <section className="cube-desk-stats" aria-label="Session statistics">{widgets.stats}</section>
        <section className="cube-desk-preview" aria-label="Scramble preview">{widgets.preview}</section>
      </div>
    </div>
  )
}
