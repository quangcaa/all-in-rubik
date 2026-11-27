import { useId, useMemo, useState, type ReactNode } from 'react'
import { SlidersHorizontalIcon } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { NavbarDropdown } from '../../components/NavbarDropdown'
import { useSettings } from '../../store/settings'
import { MODULE_OPTIONS, type TimerModule } from '../../store/timerModules'
import { formatSolve, formatTime } from '../../lib/format'
import type { Penalty, Solve } from '../../lib/types'
import type { EventId } from '../../lib/events'
import { useCurrentSession } from './useCurrentSession'
import { StatsPanel } from './StatsPanel'
import { SolveDetailModal } from './solve-detail-modal'
import { setPenalty } from './SolveList'
import { consistencyData, distributionData, graphData } from './moduleStats'
import './timerModules.css'

function ModuleEmpty({ title = 'No solves yet', children }: { title?: string; children: ReactNode }) {
  return <div className="module-empty"><strong>{title}</strong><p>{children}</p></div>
}

export function LastSolveModule({ solves, precision, event }: { solves: Solve[]; precision: 2 | 3; event: EventId }) {
  const [detail, setDetail] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const latest = solves.at(-1)
  if (!latest) return <ModuleEmpty>Your latest time, scramble and penalties will appear here.</ModuleEmpty>
  const changePenalty = async (penalty: Penalty) => {
    setSaving(true)
    setError('')
    try { await setPenalty(latest.id, penalty) } catch { setError('Could not save penalty. Please try again.') } finally { setSaving(false) }
  }
  return <div className="module-last-solve">
    <div className="module-last-meta"><span>Solve #{solves.length}</span><time dateTime={new Date(latest.createdAt).toISOString()}>{new Date(latest.createdAt).toLocaleString()}</time></div>
    <button type="button" className="module-last-time" onClick={() => setDetail(true)} aria-label="Open last solve">{formatSolve(latest, precision)}<span>View details</span></button>
    <div className="module-penalties" role="group" aria-label="Last solve penalty" aria-busy={saving}>{(['none', '+2', 'DNF'] as const).map((penalty) => <button type="button" key={penalty} disabled={saving} aria-pressed={latest.penalty === penalty} onClick={() => { void changePenalty(penalty) }}>{penalty === 'none' ? 'OK' : penalty}</button>)}</div>
    {error && <p className="module-error" role="alert">{error}</p>}
    <div className="module-last-scramble"><span>Scramble</span><p>{latest.scramble || 'No scramble recorded'}</p></div>
    {detail && <SolveDetailModal key={latest.id} solve={latest} index={solves.length - 1} event={event} precision={precision} onClose={() => setDetail(false)} />}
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
  return <figure className="module-chart" aria-label={MODULE_OPTIONS.find((option) => option.value === type)?.label}>
    <div className="module-chart-axis">{type === 'time-graph' ? 'Time / solve number' : type === 'consistency' ? 'Solves / day' : 'Solves / time range'}</div>
    <div className="module-chart-canvas"><ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
      {type === 'time-graph' ? <LineChart data={graph} margin={{ left: 0, right: 16, top: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--timer-border)" /><XAxis dataKey="solve" minTickGap={20} tickLine={false} axisLine={false} /><YAxis width={62} tickFormatter={ticks} domain={['auto', 'auto']} tickLine={false} axisLine={false} /><Tooltip formatter={(value) => typeof value === 'number' ? ticks(value) : '—'} /><Legend iconType="plainline" iconSize={16} />
        <Line type="linear" name="Time" dataKey="time" stroke="var(--app-accent)" strokeWidth={2} dot={graph.length < 40} isAnimationActive={false} connectNulls={false} />
        <Line name="ao5" dataKey="ao5" stroke="#2563eb" dot={false} isAnimationActive={false} connectNulls={false} /><Line name="ao12" dataKey="ao12" stroke="#d97706" dot={false} isAnimationActive={false} connectNulls={false} />
      </LineChart> : <BarChart data={type === 'consistency' ? consistency : distribution.map((bin) => ({ day: bin.from === bin.to ? formatTime(bin.from, precision) : `${formatTime(bin.from, precision)}–${formatTime(bin.to, precision)}`, count: bin.count }))} margin={{ left: 0, right: 16, top: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--timer-border)" /><XAxis dataKey="day" minTickGap={32} tickLine={false} axisLine={false} /><YAxis allowDecimals={false} width={32} tickLine={false} axisLine={false} /><Tooltip /><Bar name="Solves" dataKey="count" fill="var(--app-accent)" maxBarSize={28} isAnimationActive={false} />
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
