import { useMemo, type ReactNode } from 'react'
import type { EventId } from '@rubik/shared/lib/events'
import type { Solve } from '@rubik/shared/lib/types'
import { TimerModules } from './TimerModules'

interface Props {
  active: boolean
  focused?: boolean
  busy?: boolean
  solves?: Solve[]
  times?: number[]
  event?: EventId
  widgets: Record<'timer' | 'scramble' | 'preview' | 'history', ReactNode>
}

const NO_SOLVES: Solve[] = []
const NO_TIMES: number[] = []

export function TimerWorkspace({ active, focused = false, busy = false, solves = NO_SOLVES, times = NO_TIMES, event = '333', widgets }: Props) {
  const { history, preview } = widgets
  // Object ổn định để TimerModules (memo) không render lại theo từng frame của đồng hồ
  const panelWidgets = useMemo(() => ({ history, preview }), [history, preview])
  return (
    <div className={`cube-desk ${active ? 'cube-desk-active' : ''}${focused ? ' cube-desk-focused' : ''}`}>
      <div className="cube-desk-stage">
        <div className="cube-desk-main">
          <section className="cube-desk-scramble" aria-label="Scramble" hidden={focused} inert={active || focused || busy}>{widgets.scramble}</section>
          <section className="cube-desk-clock" aria-label="Timer">{widgets.timer}</section>
        </div>
      </div>
      <div className="cube-desk-panels" inert={active || focused || busy}>
        <TimerModules disabled={active || focused || busy} widgets={panelWidgets} solves={solves} times={times} event={event} />
      </div>
    </div>
  )
}
