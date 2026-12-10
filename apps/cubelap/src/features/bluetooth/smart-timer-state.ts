import type { KPattern } from 'cubing/kpuzzle'
import { Alg } from 'cubing/alg'
import type { SmartMove } from './smartCube'

export type SmartPhase = 'scrambling' | 'ready' | 'running' | 'done'
export interface SmartResult { time: number; moves: string; moveTimes: number[] }

/** A move, not a render or reconnect, owns each transition and completion. */
export class SmartTimerState {
  phase: SmartPhase = 'scrambling'
  elapsed = 0
  moves: string[] = []
  times: number[] = []
  startedAt = 0
  progress = 0
  prefixes: KPattern[] = []
  partials: KPattern[][] = []
  partial = false
  deviations: string[] = []
  correction = ''

  reset(prefixes = this.prefixes, partials = this.partials) {
    this.phase = 'scrambling'
    this.elapsed = 0
    this.moves = []
    this.times = []
    this.startedAt = 0
    this.progress = 0
    this.prefixes = prefixes
    this.partials = partials
    this.partial = false
    this.deviations = []
    this.correction = ''
  }

  check(pattern: KPattern | null) {
    if (!pattern || this.phase !== 'scrambling' || !this.prefixes.length) return
    const matched = this.prefixes.findLastIndex((p) => pattern.isIdentical(p))
    this.partial = false
    if (matched >= 0) {
      this.progress = matched
      this.deviations = []
      this.correction = ''
    } else {
      this.partial = this.partials[this.progress]?.some((p) => pattern.isIdentical(p)) ?? false
      this.correction = this.partial ? '' : new Alg(this.deviations.join(' ')).invert().toString()
    }
    if (pattern.isIdentical(this.prefixes[this.prefixes.length - 1])) this.phase = 'ready'
  }

  arm() {
    if (this.phase === 'scrambling' && this.prefixes.length) this.phase = 'ready'
  }

  move(move: SmartMove, pattern: KPattern, solved: boolean): SmartResult | null {
    if (this.phase === 'scrambling') {
      this.deviations.push(move.move)
      this.check(pattern)
      return null
    }
    if (this.phase === 'done' || !Number.isFinite(move.timestamp)) return null
    if (this.phase === 'ready') {
      this.startedAt = move.timestamp
      this.phase = 'running'
    }
    const time = Math.max(this.elapsed, Math.round(move.timestamp - this.startedAt), 0)
    this.elapsed = time
    this.moves.push(move.move)
    this.times.push(time)
    if (!solved) return null
    this.phase = 'done'
    return { time, moves: this.moves.join(' '), moveTimes: [...this.times] }
  }
}
