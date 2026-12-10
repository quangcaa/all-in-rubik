import { lazy, memo, Suspense, useId, useRef, useState, type ReactNode } from 'react'
import { InfoIcon, SlidersHorizontalIcon, Trash2Icon } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { confirmDialog } from '@rubik/shared/components/dialogs'
import { db } from '../../db/db'
import { ScramblePreview } from './ScramblePreview'
import { NavbarDropdown } from '@rubik/shared/components/NavbarDropdown'
import { useSettings } from '../../store/settings'
import { MODULE_OPTIONS, type TimerModule } from '../../store/timerModules'
import { formatSolve } from '@rubik/shared/lib/format'
import type { Penalty, Solve } from '@rubik/shared/lib/types'
import { eventInfo, type EventId } from '@rubik/shared/lib/events'
import { StatsPanel } from './StatsPanel'
import { SolveDetailModal } from './solve-detail-modal'
import { setPenalty } from './SolveList'
import { ModuleEmpty } from './ModuleEmpty'
import './timerModules.css'

// recharts nặng (~110 KB gzip): chỉ tải khi người dùng chọn module biểu đồ
const ChartModule = lazy(() => import('./ChartModule').then((m) => ({ default: m.ChartModule })))

const lastSolveDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })

export function LastSolveModule({ solves, precision, event }: { solves: Solve[]; precision: 2 | 3; event: EventId }) {
  const latest = solves.at(-1)
  if (!latest) return <ModuleEmpty>Complete a solve to see your latest result.</ModuleEmpty>
  return <LastSolveContent key={latest.id} latest={latest} count={solves.length} precision={precision} event={event} />
}

function LastSolveContent({ latest, count, precision, event }: { latest: Solve; count: number; precision: 2 | 3; event: EventId }) {
  const [detail, setDetail] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const date = new Date(latest.createdAt)
  const validDate = Number.isFinite(date.getTime())
  const perform = async (action: () => Promise<void>, message: string) => {
    if (pending.current) return
    pending.current = true
    setSaving(true)
    setError('')
    try { await action() } catch { setError(message) } finally { pending.current = false; setSaving(false) }
  }
  const changePenalty = (penalty: Penalty) => perform(async () => {
    const updated = await setPenalty(latest.id, latest.penalty === penalty ? 'none' : penalty)
    if (!updated) throw new Error('Solve no longer exists')
  }, 'Could not save penalty. Please try again.')
  const remove = () => perform(async () => {
    if (useSettings.getState().confirmBeforeDelete && !await confirmDialog('Delete this solve? This cannot be undone.')) return
    await db.solves.delete(latest.id)
  }, 'Could not delete this solve. Please try again.')
  return <div className="module-last-solve" onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()}>
    <div className="module-last-meta"><span>Solve #{count} · {eventInfo(event).name}</span><time dateTime={validDate ? date.toISOString() : undefined}>{validDate ? lastSolveDate.format(date) : 'Date unavailable'}</time></div>
    <div className="module-last-result">
      <div className="module-last-time">{formatSolve(latest, precision)}</div>
      {latest.scramble && <div className="module-last-preview" role="img" aria-label={`${eventInfo(event).name} scramble preview`}><ScramblePreview event={event} scramble={latest.scramble} mode="2D" /></div>}
    </div>
    {latest.comment && <p className="module-last-note">{latest.comment}</p>}
    {error && <p className="module-error" role="alert">{error}</p>}
    <div className="module-last-actions" aria-busy={saving}>
      <button type="button" className="module-last-info icon-action" disabled={saving} onClick={() => setDetail(true)} aria-label="View last solve details" title="View last solve details"><InfoIcon size={18} aria-hidden="true" /></button>
      <div className="module-penalties" role="group" aria-label="Last solve penalty">{(['+2', 'DNF'] as const).map((penalty) => <button type="button" key={penalty} data-penalty={penalty} disabled={saving} aria-pressed={latest.penalty === penalty} onClick={() => { void changePenalty(penalty) }}>{penalty}</button>)}</div>
      <button type="button" className="module-last-delete icon-action icon-action-danger" disabled={saving} onClick={() => { void remove() }} aria-label="Delete last solve" title="Delete last solve"><Trash2Icon size={16} aria-hidden="true" /></button>
    </div>
    {detail && <SolveDetailModal solve={latest} index={count - 1} event={event} precision={precision} onClose={() => setDetail(false)} />}
  </div>
}

const CHART_TYPES: readonly TimerModule[] = ['consistency', 'time-graph', 'time-distribution']

interface ModulesProps {
  disabled: boolean
  widgets: Record<'history' | 'preview', ReactNode>
  solves?: Solve[]
  times?: number[]
  event?: EventId
}

const NO_SOLVES: Solve[] = []
const NO_TIMES: number[] = []

export const TimerModules = memo(function TimerModules({ disabled, widgets, solves = NO_SOLVES, times = NO_TIMES, event = '333' }: ModulesProps) {
  const settings = useSettings(useShallow((s) => ({ timerModules: s.timerModules, averages: s.averages, precision: s.precision, set: s.set })))
  const [customizeSlot, setCustomizeSlot] = useState<number | null>(null)
  const [selectedSlot, setSelectedSlot] = useState(0)
  const id = useId()
  return <>
    <div className="timer-module-switcher" role="group" aria-label="Visible module" onKeyDown={(e) => {
      e.stopPropagation()
      if (disabled) return
      const direction = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      if (!direction && e.key !== 'Home' && e.key !== 'End') return
      e.preventDefault()
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? 2 : (selectedSlot + direction + 3) % 3
      setSelectedSlot(next)
      document.getElementById(`${id}-switch-${next}`)?.focus({ preventScroll: true })
    }} onKeyUp={(e) => e.stopPropagation()}>
      {settings.timerModules.map((type, slot) => <button key={slot} id={`${id}-switch-${slot}`} type="button" disabled={disabled} aria-pressed={selectedSlot === slot} aria-controls={`${id}-panel-${slot}`} onClick={() => setSelectedSlot(slot)}>
        <span>{slot + 1}. {MODULE_OPTIONS.find((option) => option.value === type)?.label}</span>
      </button>)}
    </div>
    {settings.timerModules.map((type, slot) => <section key={slot} id={`${id}-panel-${slot}`} data-mobile-selected={selectedSlot === slot} className={`timer-module-slot cube-desk-${slot === 0 ? 'solves' : slot === 1 ? 'stats' : 'preview'}`} aria-label={`Module ${slot + 1}: ${MODULE_OPTIONS.find((option) => option.value === type)?.label}`}>
    <div id={`${id}-tools-${slot}`} className="timer-module-toolbar" onKeyDown={(e) => { if (e.key === 'Escape') e.preventDefault(); e.stopPropagation() }} onKeyUp={(e) => e.stopPropagation()}>
      {type === 'stats' && <button type="button" className="icon-action" disabled={disabled} aria-label="Customize Stats" title="Customize Stats" onClick={() => setCustomizeSlot(slot)}><SlidersHorizontalIcon size={16} aria-hidden="true" /></button>}
      <NavbarDropdown label={`Module ${slot + 1}`} value={type} options={[...MODULE_OPTIONS]} disabled={disabled} onChange={(value) => settings.set('timerModules', settings.timerModules.map((current, i) => i === slot ? value as TimerModule : current))} />
    </div>
    <div className={`timer-module-body module-type-${type}${type === 'solves' ? ' cube-desk-solves' : ''}`} onKeyDown={(e) => { if (e.key === 'Escape') e.preventDefault(); e.stopPropagation() }} onKeyUp={(e) => e.stopPropagation()}>
      {type === 'solves' && widgets.history}
      {type === 'scramble' && <div className="module-scramble-preview">{widgets.preview}</div>}
      {type === 'stats' && <StatsPanel solves={solves} times={times} averages={settings.averages} precision={settings.precision} event={event} customize={customizeSlot === slot && !disabled} onCustomizeClose={() => setCustomizeSlot(null)} />}
      {type === 'last-solve' && <LastSolveModule solves={solves} precision={settings.precision} event={event} />}
      {CHART_TYPES.includes(type) && (solves.length
        ? <Suspense fallback={<div className="module-chart module-chart-modern" aria-busy="true" />}><ChartModule type={type} solves={solves} precision={settings.precision} /></Suspense>
        : <ModuleEmpty>{type === 'consistency' ? 'Your last 14 days of practice.' : 'Complete a solve to start exploring your times.'}</ModuleEmpty>)}
    </div>
  </section>)}</>
})
