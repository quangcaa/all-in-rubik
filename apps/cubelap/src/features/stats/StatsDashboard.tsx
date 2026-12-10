import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowDownRight, ChartNoAxesCombined, ChevronLeft, ChevronRight, Database, Trophy } from 'lucide-react'
import { db, solvesOfSession } from '../../db/db'
import { useSettings } from '../../store/settings'
import { eventInfo, type EventId } from '@rubik/shared/lib/events'
import { formatAverage, formatDate, formatTime } from '@rubik/shared/lib/format'
import type { Solve } from '@rubik/shared/lib/types'
import { AverageDetailModal } from '../timer/AverageDetailModal'
import { DataTools } from './StatsPage'
import { analyzeSolves, CHART_LIMIT, DAY_LIMIT, filterSolves, type StatsScope } from './analytics'
import './stats.css'

const EMPTY_SOLVES: Solve[] = []
const SCOPES: { value: StatsScope; label: string }[] = [{ value: 'all', label: 'All solves' }, { value: '100', label: 'Last 100' }, { value: '500', label: 'Last 500' }, { value: '7d', label: 'Last 7 days' }, { value: '30d', label: 'Last 30 days' }]
const SERIES = [{ key: 'single', label: 'Single', color: 'var(--app-muted)' }, { key: 'ao5', label: 'ao5', color: 'var(--app-accent)' }, { key: 'ao12', label: 'ao12', color: '#0d9488' }, { key: 'ao100', label: 'ao100', color: '#d18b26' }] as const
const tooltipStyle = { background: 'var(--app-surface-raised)', color: 'var(--app-ink)', border: '1px solid var(--app-border)', borderRadius: 12, fontSize: 12 }
const PAGE_SIZE = 15

export default function StatsDashboard() {
  const precision = useSettings((state) => state.precision)
  const [selectedId, setSelectedId] = useState(() => useSettings.getState().currentSessionId)
  const [scope, setScope] = useState<StatsScope>('all')
  const sessions = useLiveQuery(() => db.sessions.orderBy('order').toArray(), [])
  const [allEvent, setAllEvent] = useState<EventId | null>(null)
  const eventSessions = sessions?.filter((item) => item.event === allEvent) ?? []
  const multi = eventSessions.length > 0
  const session = multi ? undefined : sessions?.find((item) => item.id === selectedId) ?? sessions?.[0]
  const sessionIds = multi ? eventSessions.map((item) => item.id) : session ? [session.id] : []
  const queryKey = JSON.stringify(sessionIds)
  const queryResult = useLiveQuery(async () => {
    const solves = multi ? await db.solves.where('sessionId').anyOf(sessionIds).sortBy('createdAt')
      : sessionIds.length ? await solvesOfSession(sessionIds[0]) : EMPTY_SOLVES
    return { key: queryKey, solves, queriedAt: Date.now() }
  }, [queryKey, multi])
  const queriedSolves = queryResult?.key === queryKey ? queryResult.solves : undefined
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (scope !== '7d' && scope !== '30d') return
    const timer = window.setInterval(() => setNow(Date.now()), 60000)
    return () => window.clearInterval(timer)
  }, [scope])
  const filterNow = Math.max(now, queryResult?.queriedAt ?? now)
  const solves = useMemo(() => filterSolves(queriedSolves ?? EMPTY_SOLVES, scope, filterNow), [queriedSolves, scope, filterNow])
  const analytics = useMemo(() => analyzeSolves(solves), [solves])
  const [visible, setVisible] = useState<Record<string, boolean>>({ single: true, ao5: true, ao12: true, ao100: false })
  const [page, setPage] = useState(0)
  const [trendOpen, setTrendOpen] = useState(false)
  const [dailyOpen, setDailyOpen] = useState(false)
  const [detail, setDetail] = useState<{ n: number; index: number; value: number; solves: Solve[] } | null>(null)
  const loading = sessions === undefined || (sessionIds.length > 0 && queriedSolves === undefined)
  const events = [...new Set(sessions?.map((item) => item.event))]
  const sessionNames = new Map(sessions?.map((item) => [item.id, item.name]))
  const largestSessionCount = analytics.largestSessionCount
  const fmt = (value: number) => formatAverage(value, precision)
  const pct = (count: number) => analytics.attempts ? `${(count / analytics.attempts * 100).toFixed(1)}%` : '—'
  const pageCount = Math.max(1, Math.ceil(solves.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount - 1)
  const recent = solves.slice(Math.max(0, solves.length - (currentPage + 1) * PAGE_SIZE), solves.length - currentPage * PAGE_SIZE).reverse()
  const changeScope = (value: StatsScope) => { setScope(value); setNow(Date.now()); setPage(0); setDetail(null) }
  const rangeText = solves.length ? `${formatDate(solves[0].createdAt)} — ${formatDate(solves[solves.length - 1].createdAt)}` : 'No solves in this scope'
  const windowLabel = (index: number, n: number) => {
    const indices = analytics.windowIndices(index, n)
    if (!indices.length) return '—'
    const range = `#${indices[0] + 1}–${index + 1}`
    return multi ? `${sessionNames.get(solves[index].sessionId)} · ${range}` : range
  }
  const averageCell = (value: number, n: number, index: number) => Number.isFinite(value)
    ? <button className="stats-value-button" onClick={() => setDetail({ n, index, value, solves })} aria-label={`View ${n === 3 ? 'mo3' : `ao${n}`} ${windowLabel(index, n)}: ${fmt(value)}`}>{fmt(value)}</button>
    : <span className="stats-number">{fmt(value)}</span>

  return <main className="stats-page">
    <header className="stats-header">
      <div><span className="stats-eyebrow"><ChartNoAxesCombined size={15} aria-hidden="true" /> YOUR PRACTICE, IN PERSPECTIVE</span><h1>Statistics<span className="stats-title-dot">.</span></h1><p>A clearer view of your speed, consistency and progress.</p></div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="stats-session">Practice session<select aria-label="Statistics session" value={session?.id ?? ''} disabled={!sessions?.length || multi} onChange={(event) => { setSelectedId(event.target.value); setPage(0); setDetail(null) }}><option value="" disabled>Select a session</option>{sessions?.map((item) => <option key={item.id} value={item.id}>{item.name} · {eventInfo(item.event).name}</option>)}</select></label>
        <label className="stats-session">Combine sessions<select aria-label="Combine statistics by event" value={multi ? allEvent ?? '' : ''} disabled={!events.length} onChange={(event) => { setAllEvent(event.target.value as EventId || null); setPage(0); setDetail(null) }}><option value="">One session</option>{events.map((id) => <option key={id} value={id}>All {eventInfo(id).name} sessions</option>)}</select></label>
      </div>
    </header>

    <div className="stats-filterbar"><div className="stats-scope" role="group" aria-label="Statistics scope">{SCOPES.map((item) => <button key={item.value} aria-pressed={scope === item.value} onClick={() => changeScope(item.value)}>{item.label}</button>)}</div><span className="stats-filter-note">{multi ? 'Same event only' : 'One session'} · local dates · +2 included</span></div>
    <div className="stats-context"><span>{multi && allEvent ? `${eventSessions.length} sessions / ${eventInfo(allEvent).name}` : session ? `${session.name} / ${eventInfo(session.event).name}` : 'Your practice history'}</span><span>{rangeText}</span></div>
    {multi && <p className="stats-footnote">Attempts are combined by date for this event. The selected range applies to the combined history, but rolling windows never use solves from different sessions. Current averages end at the latest selected attempt; window labels show the session and the first and last solve numbers.</p>}

    <div className="stats-scroll page-scroll">
    {loading ? <div className="stats-empty" role="status">Loading your practice history…</div> : !sessions?.length ? <div className="stats-empty"><Database size={28} aria-hidden="true" /><h2>A fresh start</h2><p>Create a session and record your first solve on the Timer page.</p><a href="/">Go to Timer <ArrowDownRight size={16} aria-hidden="true" /></a></div> : <>
      {!solves.length && <div className="stats-empty" role="status"><h2>{queriedSolves?.length ? 'No solves in this scope' : 'Your story starts with a solve'}</h2><p>{queriedSolves?.length ? 'Choose a wider range to explore this session.' : 'Record a few attempts on the Timer page. Your progress will appear here.'}</p></div>}
      {!!solves.length && !analytics.validCount && <p className="stats-notice" role="status">All attempts in this scope are DNF. Attempts and activity are shown; successful-time metrics are unavailable.</p>}
      <section className="stats-kpis" aria-label="Overview for selected scope">
        <Kpi label="Successful / attempts" value={`${analytics.validCount} / ${analytics.attempts}`} note="Every attempt counts" />
        <Kpi label="Best single" value={formatTime(analytics.best, precision)} note={Number.isFinite(analytics.worst) ? `Slowest ${formatTime(analytics.worst, precision)}` : 'Waiting for a successful solve'} accent />
        <Kpi label="Mean" value={fmt(analytics.mean)} note="Successful solves only" />
        <Kpi label="Median" value={fmt(analytics.median)} note="The middle of your results" />
        <Kpi label="DNF" value={pct(analytics.dnf)} note={`${analytics.dnf} of ${analytics.attempts} attempts`} />
        <Kpi label="+2 penalty" value={pct(analytics.plus2)} note={`${analytics.plus2} of ${analytics.attempts} attempts`} />
      </section>

      <section className="stats-panel stats-trend"><div className="stats-section-head"><div><span className="stats-eyebrow">01 / PROGRESS</span><h2>Your pace over time</h2><p>Lower is faster. Gaps indicate DNF or an incomplete average window.</p></div><div className="stats-legend" role="group" aria-label="Visible progress series">{SERIES.map((series) => <button key={series.key} aria-pressed={visible[series.key]} onClick={() => setVisible((previous) => ({ ...previous, [series.key]: !previous[series.key] }))}><span style={{ background: series.color }} />{series.label}</button>)}</div></div>
        <p className="stats-chart-description" id="stats-trend-description">Effective times in seconds by solve number within the selected scope. All averages restart at the beginning of the filtered set.{solves.length > CHART_LIMIT ? ` Chart shows only the latest ${CHART_LIMIT} attempts; all metrics use the entire scope.` : ''}</p>
        {analytics.trend.length ? <div className="stats-chart stats-chart-large" role="img" aria-label="Single and rolling average progress chart" aria-describedby="stats-trend-description"><ResponsiveContainer width="100%" height="100%"><LineChart data={analytics.trend} margin={{ top: 12, right: 12, bottom: 8, left: 0 }} accessibilityLayer><CartesianGrid vertical={false} stroke="var(--app-border)" strokeDasharray="3 5" /><XAxis dataKey="index" minTickGap={40} tickLine={false} axisLine={false} /><YAxis width={62} tickLine={false} axisLine={false} domain={['auto', 'auto']} tickFormatter={(value: number) => formatTime(value * 1000, 2)} /><Tooltip contentStyle={tooltipStyle} formatter={(value, name) => [typeof value === 'number' ? name === 'Single' ? formatTime(value * 1000, precision) : fmt(value * 1000) : '—', String(name)]} labelFormatter={(label) => `Solve #${label}`} />{SERIES.filter((series) => visible[series.key]).map((series) => <Line key={series.key} dataKey={series.key} name={series.label} type="linear" stroke={series.color} strokeWidth={series.key === 'single' ? 1.2 : 2.3} dot={analytics.trend.length < 50 ? { r: 2 } : false} connectNulls={false} isAnimationActive={false} />)}</LineChart></ResponsiveContainer></div> : <ChartEmpty />}
        <details className="stats-data-disclosure" onToggle={(event) => setTrendOpen(event.currentTarget.open)}><summary>View plotted values ({analytics.trend.length})</summary><div className="stats-table-scroll stats-bounded"><table><caption>Progress chart values · seconds, DNF or incomplete shown as —</caption><thead><tr><th>Solve</th><th>Single</th><th>ao5</th><th>ao12</th><th>ao100</th></tr></thead><tbody>{trendOpen && analytics.trend.map((point) => <tr key={point.index}><th>#{point.index}</th>{[point.single, point.ao5, point.ao12, point.ao100].map((value, index) => <td key={index}>{value === null ? '—' : index === 0 ? formatTime(value * 1000, precision) : fmt(value * 1000)}</td>)}</tr>)}</tbody></table></div></details>
      </section>

      <section className="stats-panel"><div className="stats-section-head"><div><span className="stats-eyebrow">02 / BENCHMARKS</span><h2>Averages, without the guesswork</h2><p>Computed only within the filtered set. Click a valid result to inspect its window.</p></div></div><div className="stats-table-scroll"><table className="stats-averages"><caption className="stats-sr-only">Current, best and worst rolling averages in the selected scope</caption><thead><tr><th>Average</th><th>Current</th><th>Best</th><th>Best window</th><th>Worst</th><th>Worst window</th><th>Windows / readiness</th></tr></thead><tbody>{analytics.averages.map((average) => <tr key={average.n}><th>{average.n === 3 ? 'mo3' : `ao${average.n}`}<small>{average.trim ? `Trim ${average.trim} each end` : 'No trimming'}</small></th><td>{averageCell(average.current, average.n, solves.length - 1)}</td><td className="stats-accent">{averageCell(average.best, average.n, average.bestIndex)}</td><td>{windowLabel(average.bestIndex, average.n)}</td><td>{averageCell(average.worst, average.n, average.worstIndex)}</td><td>{windowLabel(average.worstIndex, average.n)}</td><td>{average.windows ? `${average.windows} windows` : <><span>{largestSessionCount}/{average.n} solves{multi ? ' in one session' : ''}</span><progress value={largestSessionCount} max={average.n} aria-label={`Readiness for ${average.n === 3 ? 'mo3' : `ao${average.n}`}`} /></>}</td></tr>)}</tbody></table></div><p className="stats-footnote">aoN excludes ceil(5% × N) at each end. DNF remains in a window unless trimmed; mo3 includes all three attempts.</p></section>

      <div className="stats-two-column"><section className="stats-panel"><div className="stats-section-head"><div><span className="stats-eyebrow">03 / CONSISTENCY</span><h2>Find your typical range</h2><p>{analytics.validCount} successful solves · DNF excluded</p></div></div>
        {analytics.histogram.length ? <div className="stats-chart" role="img" aria-label="Adaptive distribution of all successful effective times, including outliers"><ResponsiveContainer width="100%" height="100%"><BarChart data={analytics.histogram} accessibilityLayer><CartesianGrid vertical={false} stroke="var(--app-border)" /><XAxis dataKey="from" minTickGap={24} tickFormatter={(value: number) => `${(value / 1000).toFixed(1)}s`} tickLine={false} axisLine={false} /><YAxis allowDecimals={false} width={35} tickLine={false} axisLine={false} /><Tooltip contentStyle={tooltipStyle} labelFormatter={(_, payload) => payload[0]?.payload.label ?? ''} formatter={(value) => [value, 'Solves']} /><Bar dataKey="count" fill="var(--app-accent)" radius={[4, 4, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></div> : <ChartEmpty message="A successful solve will start your distribution." />}
        <dl className="stats-metric-grid">{[['25th percentile', fmt(analytics.p25)], ['75th percentile', fmt(analytics.p75)], ['90th percentile', fmt(analytics.p90)], ['Sample SD', fmt(analytics.sampleSD)], ['Consistency · CV', Number.isFinite(analytics.cv) ? `${analytics.cv.toFixed(1)}%` : '—']].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><p className="stats-footnote">SD needs at least two successes. CV = SD ÷ mean; lower means more consistent. Percentiles use linear interpolation. Adaptive bins cover the full range, including outliers.</p><details className="stats-data-disclosure"><summary>View distribution values</summary><div className="stats-table-scroll"><table><caption>Successful solve distribution</caption><thead><tr><th>Range (seconds)</th><th>Solves</th></tr></thead><tbody>{analytics.histogram.map((bin) => <tr key={bin.from}><th>{bin.label}</th><td>{bin.count}</td></tr>)}</tbody></table></div></details>
      </section>
      <section className="stats-panel"><div className="stats-section-head"><div><span className="stats-eyebrow">04 / RHYTHM</span><h2>Practice adds up</h2><p>Attempts per local day, including DNF and zero-solve days.</p></div></div>{analytics.activity.daily.length ? <div className="stats-chart" role="img" aria-label="Daily attempt count, zero days included"><ResponsiveContainer width="100%" height="100%"><BarChart data={analytics.activity.daily} accessibilityLayer><CartesianGrid vertical={false} stroke="var(--app-border)" /><XAxis dataKey="day" minTickGap={32} tickFormatter={(value: string) => value.slice(5)} tickLine={false} axisLine={false} /><YAxis allowDecimals={false} width={35} tickLine={false} axisLine={false} /><Tooltip contentStyle={tooltipStyle} formatter={(value) => [value, 'Attempts']} /><Bar dataKey="count" fill="var(--app-accent)" opacity={0.65} radius={[3, 3, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></div> : <ChartEmpty />}
        <dl className="stats-metric-grid"><div><dt>Active days</dt><dd>{analytics.activity.activeDays}</dd></div><div><dt>Best streak</dt><dd>{analytics.activity.bestStreak} <small>days</small></dd></div><div><dt>Attempts / active day</dt><dd>{analytics.activity.activeDays ? (solves.length / analytics.activity.activeDays).toFixed(1) : '—'}</dd></div></dl><p className="stats-footnote">{analytics.activity.capped ? `Chart capped at the latest ${DAY_LIMIT} calendar days ending with the last attempt. ` : 'Chart spans the first to last attempt. '}Activity totals and best streak use the entire filtered set.</p><details className="stats-data-disclosure" onToggle={(event) => setDailyOpen(event.currentTarget.open)}><summary>View daily values</summary><div className="stats-table-scroll stats-bounded"><table><caption>Local calendar days and attempts</caption><thead><tr><th>Day</th><th>Attempts</th></tr></thead><tbody>{dailyOpen && analytics.activity.daily.map((day) => <tr key={day.day}><th>{day.day}</th><td>{day.count}</td></tr>)}</tbody></table></div></details>
      </section></div>

      <section className="stats-panel"><div className="stats-section-head"><div><span className="stats-eyebrow"><Trophy size={14} aria-hidden="true" /> 05 / MILESTONES</span><h2>Personal bests in this scope</h2><p>Single and ao5 records, newest first. The first valid result establishes a baseline.</p></div><span className="stats-count">{analytics.records.length} records</span></div>{analytics.records.length ? <div className="stats-table-scroll stats-bounded"><table><caption className="stats-sr-only">All single and ao5 personal bests within the filter</caption><thead><tr><th>Record</th><th>Result</th><th>Window / solve</th><th>Local date</th></tr></thead><tbody>{analytics.records.map((record) => <tr key={`${record.type}-${record.index}`}><th>{record.type}</th><td className="stats-accent stats-number">{record.type === 'Single' ? formatTime(record.value, precision) : fmt(record.value)}</td><td>{record.type === 'Single' ? `#${record.index + 1}` : windowLabel(record.index, 5)}</td><td>{formatDate(solves[record.index].createdAt)}</td></tr>)}</tbody></table></div> : <p className="stats-inline-empty">No valid record yet. ao5 needs a complete five-attempt window.</p>}</section>

      <section className="stats-panel"><div className="stats-section-head"><div><span className="stats-eyebrow">06 / SOLVE EXPLORER</span><h2>The details behind the numbers</h2><p>Newest first · solve numbers refer to this filtered set · read-only</p></div><span className="stats-count">{solves.length} attempts</span></div>
        <div className="stats-solve-list">{recent.map((solve, index) => { const no = solves.length - currentPage * PAGE_SIZE - index; return <details key={solve.id} className="stats-solve"><summary><span className="stats-solve-no">#{no}</span><strong className="stats-number">{formatTime(analytics.times[no - 1], precision)}</strong><span className={`stats-penalty ${solve.penalty !== 'none' ? 'stats-penalty-marked' : ''}`}>{solve.penalty === 'none' ? 'No penalty' : solve.penalty}</span><time dateTime={new Date(solve.createdAt).toISOString()}>{formatDate(solve.createdAt)}</time><span className="stats-solve-preview">{solve.comment || 'View scramble & details'}</span></summary><dl className="stats-solve-detail">{multi && <div><dt>Session</dt><dd>{sessionNames.get(solve.sessionId)}</dd></div>}<div><dt>Raw time</dt><dd>{formatTime(solve.time, precision)}</dd></div><div><dt>Effective time</dt><dd>{formatTime(analytics.times[no - 1], precision)}{solve.penalty === '+2' ? ' (includes +2s)' : ''}</dd></div><div><dt>Comment</dt><dd>{solve.comment || 'No comment'}</dd></div><div><dt>Scramble</dt><dd className="stats-scramble">{solve.scramble || 'No scramble recorded'}</dd></div></dl></details> })}{!recent.length && <p className="stats-inline-empty">No attempts in this scope.</p>}</div>
        <nav className="stats-pagination" aria-label="Recent solves pagination"><span>{solves.length ? `${currentPage * PAGE_SIZE + 1}–${Math.min(solves.length, (currentPage + 1) * PAGE_SIZE)} of ${solves.length}` : '0 attempts'}</span><div><button className="icon-action" aria-label="Newer solves" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={18} /></button><span>{currentPage + 1} / {pageCount}</span><button className="icon-action" aria-label="Older solves" disabled={currentPage + 1 >= pageCount} onClick={() => setPage(currentPage + 1)}><ChevronRight size={18} /></button></div></nav>
      </section>
    </>}
    <details className="stats-panel stats-backup"><summary><Database size={17} aria-hidden="true" /><span>Keep your data yours<small>Back up, export or import your practice history</small></span></summary><p className="stats-footnote">Exports below are not filtered: session CSV / csTimer includes the entire selected session; JSON backs up CubeLap data.</p><DataTools sessionId={session?.id ?? null} sessionName={session?.name ?? 'session'} /></details>
    <footer className="stats-footer">No targets. No estimates. Just your recorded practice.<span>Stored locally on this device</span></footer>
    </div>
    {detail && detail.solves === solves && !loading && <AverageDetailModal key={`${session?.id}-${scope}-${detail.n}-${detail.index}`} title={`${detail.n === 3 ? 'mo3' : `ao${detail.n}`} · ${windowLabel(detail.index, detail.n)}`} solves={analytics.windowIndices(detail.index, detail.n).map((index) => solves[index])} value={detail.value} precision={precision} onClose={() => setDetail(null)} />}
  </main>
}

function Kpi({ label, value, note, accent = false }: { label: string; value: string; note: string; accent?: boolean }) {
  return <div className={`stats-kpi${accent ? ' stats-kpi-featured' : ''}`}><h2>{label}</h2><strong className="stats-number">{value}</strong><p>{note}</p></div>
}
function ChartEmpty({ message = 'Record a few attempts to reveal the pattern.' }: { message?: string }) {
  return <div className="stats-chart stats-chart-empty"><ChartNoAxesCombined size={24} aria-hidden="true" /><p>{message}</p></div>
}
