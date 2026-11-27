import { useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { InfoIcon, SlidersHorizontalIcon, Trash2Icon } from 'lucide-react'
import { confirmDialog } from '../../components/dialogs'
import { db } from '../../db/db'
import { ScramblePreview } from './ScramblePreview'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { NavbarDropdown } from '../../components/NavbarDropdown'
import { useSettings } from '../../store/settings'
import { MODULE_OPTIONS, type TimerModule } from '../../store/timerModules'
import { formatSolve, formatTime } from '../../lib/format'
import type { Penalty, Solve } from '../../lib/types'
import { eventInfo, type EventId } from '../../lib/events'
import { useCurrentSession } from './useCurrentSession'
import { StatsPanel } from './StatsPanel'
import { SolveDetailModal } from './solve-detail-modal'
import { setPenalty } from './SolveList'
import { consistencyData, distributionData, graphData } from './moduleStats'
import './timerModules.css'

function ModuleEmpty({ title = 'No solves yet', children }: { title?: string; children: ReactNode }) {
  return <div className="module-empty"><strong>{title}</strong><p>{children}</p></div>
}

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
    if (!await confirmDialog('Delete this solve? This cannot be undone.')) return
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
      <button type="button" className="module-last-info" disabled={saving} onClick={() => setDetail(true)} aria-label="View last solve details" title="View last solve details"><InfoIcon size={18} aria-hidden="true" /></button>
      <div className="module-penalties" role="group" aria-label="Last solve penalty">{(['+2', 'DNF'] as const).map((penalty) => <button type="button" key={penalty} data-penalty={penalty} disabled={saving} aria-pressed={latest.penalty === penalty} onClick={() => { void changePenalty(penalty) }}>{penalty}</button>)}</div>
      <button type="button" className="module-last-delete" disabled={saving} onClick={() => { void remove() }} aria-label="Delete last solve" title="Delete last solve"><Trash2Icon size={16} aria-hidden="true" /></button>
    </div>
    {detail && <SolveDetailModal solve={latest} index={count - 1} event={event} precision={precision} onClose={() => setDetail(false)} />}
  </div>
}
export function ChartModule({ type, solves, precision }: { type: TimerModule; solves: Solve[]; precision: 2 | 3 }) {
  const graph = useMemo(() => graphData(solves), [solves])
  const distribution = useMemo(() => distributionData(solves), [solves])
  const consistency = consistencyData(solves)
  const dnf = solves.filter((solve) => solve.penalty === 'DNF').length
  if (!solves.length || (type !== 'consistency' && !distribution.length)) return <ModuleEmpty title={solves.length ? 'No completed times to chart (all DNF)' : 'No solves yet'}>{type === 'consistency' ? 'Build a daily practice rhythm. Your last 14 days will appear here.' : 'Complete a solve to start exploring your times.'}</ModuleEmpty>
  const ticks = (value: number) => formatTime(value * 1000, precision)
  const caption = type === 'consistency' ? 'Session solves per day · last 14 local calendar days · includes DNF' : `${solves.length - dnf} completed · ${dnf} DNF excluded from ${type === 'time-graph' ? 'time points (gaps retained)' : 'distribution'}`
  return <figure className={`module-chart${type === 'consistency' || type === 'time-graph' ? ' module-chart-modern' : ''}`} aria-label={MODULE_OPTIONS.find((option) => option.value === type)?.label}>
    {type === 'consistency' && <div className="module-chart-summary"><strong>Daily practice</strong><span>{consistency.filter((day) => day.count > 0).length} / 14 active days</span></div>}
    <div className="module-chart-axis">{type === 'time-graph' ? 'Time / solve number' : type === 'consistency' ? 'Solves / day' : 'Solves / time range'}</div>
    <div className="module-chart-canvas"><ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
      {type === 'time-graph' ? <LineChart data={graph} margin={{ left: 0, right: 16, top: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--timer-border)" strokeDasharray="3 5" />
        <XAxis dataKey="solve" minTickGap={32} tickLine={false} axisLine={false} tickMargin={10} />
        <YAxis width={82} tickFormatter={ticks} domain={['auto', 'auto']} tickLine={false} axisLine={false} tickMargin={8} tickCount={4} />
        <Tooltip labelFormatter={(label) => `Solve #${label}`} formatter={(value) => typeof value === 'number' ? ticks(value) : '—'} cursor={{ stroke: 'var(--timer-muted)', strokeDasharray: '3 5' }} />
        <Legend iconType="plainline" iconSize={18} wrapperStyle={{ paddingTop: 12, fontSize: 14 }} />
        <Line type="linear" name="Time" dataKey="time" stroke="var(--timer-accent, var(--app-accent))" strokeWidth={2} dot={graph.length < 40 ? { r: 2, strokeWidth: 0 } : false} activeDot={{ r: 5 }} isAnimationActive={false} connectNulls={false} />
        <Line name="ao5" dataKey="ao5" stroke="#2563eb" strokeWidth={2} strokeDasharray="6 3" dot={false} isAnimationActive={false} connectNulls={false} /><Line name="ao12" dataKey="ao12" stroke="#d97706" strokeWidth={2} strokeDasharray="2 3" dot={false} isAnimationActive={false} connectNulls={false} />
      </LineChart> : <BarChart data={type === 'consistency' ? consistency : distribution.map((bin) => ({ day: bin.from === bin.to ? formatTime(bin.from, precision) : `${formatTime(bin.from, precision)}–${formatTime(bin.to, precision)}`, count: bin.count }))} margin={{ left: 0, right: 16, top: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--timer-border)" strokeDasharray={type === 'consistency' ? '3 5' : undefined} /><XAxis dataKey="day" minTickGap={32} tickLine={false} axisLine={false} tickMargin={type === 'consistency' ? 10 : undefined} /><YAxis allowDecimals={false} width={32} tickLine={false} axisLine={false} /><Tooltip cursor={type === 'consistency' ? { fill: 'var(--timer-border)', opacity: 0.3 } : undefined} formatter={type === 'consistency' ? (value) => [value, 'Solves'] : undefined} /><Bar name="Solves" dataKey="count" fill={type === 'consistency' ? 'var(--timer-accent, var(--app-accent))' : 'var(--app-accent)'} radius={type === 'consistency' ? [3, 3, 0, 0] : undefined} maxBarSize={28} isAnimationActive={false} />
      </BarChart>}
    </ResponsiveContainer></div>
    <figcaption className="module-chart-caption">{caption}</figcaption>
  </figure>
}
export function TimerModules({ disabled, widgets }: { disabled: boolean; widgets: Record<'history' | 'stats' | 'preview', ReactNode> }) {
  const settings = useSettings()
  const { solves, times, session } = useCurrentSession()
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
      {type === 'stats' && <button type="button" disabled={disabled} aria-label="Customize Stats" title="Customize Stats" onClick={() => setCustomizeSlot(slot)}><SlidersHorizontalIcon size={16} aria-hidden="true" /></button>}
      <NavbarDropdown label={`Module ${slot + 1}`} value={type} options={[...MODULE_OPTIONS]} disabled={disabled} onChange={(value) => settings.set('timerModules', settings.timerModules.map((current, i) => i === slot ? value as TimerModule : current))} />
    </div>
    <div className={`timer-module-body module-type-${type}${type === 'solves' ? ' cube-desk-solves' : ''}`} onKeyDown={(e) => { if (e.key === 'Escape') e.preventDefault(); e.stopPropagation() }} onKeyUp={(e) => e.stopPropagation()}>
      {type === 'solves' && widgets.history}
      {type === 'scramble' && <div className="module-scramble-preview">{widgets.preview}</div>}
      {type === 'stats' && <StatsPanel solves={solves} times={times} averages={settings.averages} precision={settings.precision} event={session?.event} customize={customizeSlot === slot && !disabled} onCustomizeClose={() => setCustomizeSlot(null)} />}
      {type === 'last-solve' && <LastSolveModule solves={solves} precision={settings.precision} event={session?.event ?? '333'} />}
      {['consistency', 'time-graph', 'time-distribution'].includes(type) && <ChartModule type={type} solves={solves} precision={settings.precision} />}
    </div>
  </section>)}</>
}
