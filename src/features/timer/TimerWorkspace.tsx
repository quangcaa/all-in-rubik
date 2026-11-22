import type { ReactNode } from 'react'

interface Props {
  active: boolean
  busy?: boolean
  widgets: Record<'timer' | 'scramble' | 'preview' | 'history' | 'stats', ReactNode>
}

export function TimerWorkspace({ active, busy = false, widgets }: Props) {
  return (
    <div className={`cube-desk ${active ? 'cube-desk-active' : ''}`}>
      <div className="cube-desk-stage">
        <section className="cube-desk-scramble" aria-label="Scramble" inert={active || busy}>{widgets.scramble}</section>
        <section className="cube-desk-clock" aria-label="Timer">{widgets.timer}</section>
      </div>
      <div className="cube-desk-panels" inert={active || busy}>
        <section className="cube-desk-solves" aria-label="Solve history">{widgets.history}</section>
        <section className="cube-desk-stats" aria-label="Session statistics">{widgets.stats}</section>
        <section className="cube-desk-preview" aria-label="Scramble preview">{widgets.preview}</section>
      </div>
    </div>
  )
}
