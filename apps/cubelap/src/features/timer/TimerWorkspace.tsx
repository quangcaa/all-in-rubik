import { useMemo, type ReactNode } from 'react'
import type { EventId } from '@rubik/shared/lib/events'
import type { Solve } from '@rubik/shared/lib/types'
import { TimerLayoutProvider, TimerModules, TimerSideZone } from './TimerModules'

interface Props {
  active: boolean
  focused?: boolean
  busy?: boolean
  solves?: Solve[]
  event?: EventId
  widgets: Record<'timer' | 'scramble' | 'preview' | 'history', ReactNode>
}

const NO_SOLVES: Solve[] = []

export function TimerWorkspace({ active, focused = false, busy = false, solves = NO_SOLVES, event = '333', widgets }: Props) {
  const { history, preview } = widgets
  // Object ổn định để TimerModules (memo) không render lại theo từng frame của đồng hồ
  const panelWidgets = useMemo(() => ({ history, preview }), [history, preview])
  const locked = active || focused || busy
  const zoneProps = { disabled: locked, widgets: panelWidgets, solves, event }
  return (
    <TimerLayoutProvider disabled={locked}>
      <div className={`cube-desk ${active ? 'cube-desk-active' : ''}${focused ? ' cube-desk-focused' : ''}`}>
        <div className="cube-desk-body">
          <TimerSideZone zone="left" hidden={focused} inert={locked} {...zoneProps} />
          <div className="cube-desk-stage">
            <div className="cube-desk-main">
              <section className="cube-desk-scramble" aria-label="Scramble" hidden={focused} inert={locked}>{widgets.scramble}</section>
              <section className="cube-desk-clock" aria-label="Timer">{widgets.timer}</section>
            </div>
          </div>
          <TimerSideZone zone="right" hidden={focused} inert={locked} {...zoneProps} />
        </div>
        <TimerModules inert={locked} {...zoneProps} />
      </div>
    </TimerLayoutProvider>
  )
}
