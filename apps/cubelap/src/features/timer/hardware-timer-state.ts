import type { Penalty } from '@rubik/shared/lib/types'
import type { TimerPhase } from './useTimer'

export type HardwareTimerEvent =
  | { type: 'reset'; inspect: boolean }
  | { type: 'hands-on' | 'hands-off' | 'ready' | 'disconnect' | 'signal-lost' | 'cancel' }
  | { type: 'running'; time?: number }
  | { type: 'stopped'; time: number }

export interface HardwareTimerState {
  phase: TimerPhase
  armed: boolean
  elapsed: number
  startedAt: number | null
  inspectionAt: number | null
  penalty: Penalty
}

export function initialHardwareState(): HardwareTimerState {
  return { phase: 'idle', armed: false, elapsed: 0, startedAt: null, inspectionAt: null, penalty: 'none' }
}

export function transitionHardware(
  state: HardwareTimerState, event: HardwareTimerEvent, now: number,
  enabled: boolean, inspection: boolean, inspectionDuration = 15,
): { state: HardwareTimerState; result?: { time: number; penalty: Penalty } } {
  if (!enabled || ['cancel', 'disconnect', 'signal-lost'].includes(event.type)) {
    return { state: initialHardwareState() }
  }
  if (event.type === 'reset') {
    if (!event.inspect && state.armed && state.phase !== 'running') return { state }
    return { state: {
      ...initialHardwareState(), armed: true,
      phase: inspection && event.inspect ? 'inspecting' : 'idle',
      inspectionAt: inspection && event.inspect ? now : null,
    } }
  }
  if (!state.armed) return { state }
  switch (event.type) {
    case 'hands-on':
      if (state.phase !== 'running') return { state: { ...state, phase: 'holding' } }
      break
    case 'ready':
      if (state.phase !== 'running') return { state: { ...state, phase: 'ready' } }
      break
    case 'hands-off':
      if (state.phase !== 'running') return { state: { ...state, phase: state.inspectionAt == null ? 'idle' : 'inspecting' } }
      break
    case 'running': {
      if (event.time != null && (!Number.isFinite(event.time) || event.time < 0)) break
      if (state.phase === 'running') return { state }
      const inspected = state.inspectionAt == null ? 0 : now - (event.time ?? 0) - state.inspectionAt
      return { state: {
        ...state, phase: 'running', elapsed: event.time ?? 0,
        startedAt: now - (event.time ?? 0), inspectionAt: null,
        penalty: inspected > inspectionDuration * 1000 + 2000 ? 'DNF' : inspected > inspectionDuration * 1000 ? '+2' : 'none',
      } }
    }
    case 'stopped':
      if (state.phase === 'running' && Number.isFinite(event.time) && event.time > 0) {
        return {
          state: { ...state, phase: 'stopped', armed: false, elapsed: event.time, startedAt: null },
          result: { time: Math.round(event.time), penalty: state.penalty },
        }
      }
      break
  }
  return { state }
}
