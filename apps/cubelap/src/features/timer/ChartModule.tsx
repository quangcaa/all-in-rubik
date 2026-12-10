import { useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatTime } from '@rubik/shared/lib/format'
import type { Solve } from '@rubik/shared/lib/types'
import { MODULE_OPTIONS, type TimerModule } from '../../store/timerModules'
import { ModuleEmpty } from './ModuleEmpty'
import { consistencyData, distributionData, distributionRangeLabel, graphData } from './moduleStats'

export function ChartModule({ type, solves, precision }: { type: TimerModule; solves: Solve[]; precision: 2 | 3 }) {
  const graph = useMemo(() => graphData(solves), [solves])
  const distribution = useMemo(() => distributionData(solves), [solves])
  const consistency = useMemo(() => consistencyData(solves), [solves])
  const distributionBars = useMemo(() => distribution.map((bin) => ({ day: distributionRangeLabel(bin.from, bin.to), count: bin.count })), [distribution])
  if (!solves.length || (type !== 'consistency' && !distribution.length)) return <ModuleEmpty title={solves.length ? 'No completed times to chart (all DNF)' : 'No solves yet'}>{type === 'consistency' ? 'Your last 14 days of practice.' : 'Complete a solve to start exploring your times.'}</ModuleEmpty>
  const ticks = (value: number) => formatTime(value * 1000, precision)
  return <figure className="module-chart module-chart-modern" aria-label={MODULE_OPTIONS.find((option) => option.value === type)?.label}>
    <div className="module-chart-canvas"><ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
      {type === 'time-graph' ? <LineChart data={graph} margin={{ left: 0, right: 16, top: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--timer-border)" strokeDasharray="3 5" />
        <XAxis dataKey="solve" minTickGap={32} tickLine={false} axisLine={false} tickMargin={10} />
        <YAxis width={82} tickFormatter={ticks} domain={['auto', 'auto']} tickLine={false} axisLine={false} tickMargin={8} tickCount={4} />
        <Tooltip labelFormatter={(label) => `Solve #${label}`} formatter={(value) => typeof value === 'number' ? ticks(value) : '—'} cursor={{ stroke: 'var(--timer-muted)', strokeDasharray: '3 5' }} />
        <Legend iconType="plainline" iconSize={18} wrapperStyle={{ paddingTop: 12, fontSize: 14 }} />
        <Line type="linear" name="Time" dataKey="time" stroke="var(--timer-accent, var(--app-accent))" strokeWidth={2} dot={graph.length < 40 ? { r: 2, strokeWidth: 0 } : false} activeDot={{ r: 5 }} isAnimationActive={false} connectNulls={false} />
        <Line name="ao5" dataKey="ao5" stroke="#2563eb" strokeWidth={2} strokeDasharray="6 3" dot={false} isAnimationActive={false} connectNulls={false} /><Line name="ao12" dataKey="ao12" stroke="#d97706" strokeWidth={2} strokeDasharray="2 3" dot={false} isAnimationActive={false} connectNulls={false} />
      </LineChart> : <BarChart barCategoryGap={type === 'time-distribution' ? '8%' : undefined} data={type === 'consistency' ? consistency : distributionBars} margin={{ left: 0, right: 0, top: 2, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--timer-border)" strokeDasharray="3 5" />
        <XAxis dataKey="day" minTickGap={8} tickLine={false} axisLine={false} tickMargin={6} interval={type === 'time-distribution' ? 0 : undefined} height={24} tick={type === 'time-distribution' ? ({ x, y, payload }) => (
          <text x={x} y={y} dy="0.71em" textAnchor="middle" fill="var(--timer-muted)" style={{ fontSize: 11 }}>{payload.value}</text>
        ) : undefined} />
        <YAxis allowDecimals={false} width="auto" tickMargin={4} tickLine={false} axisLine={false} />
        <Tooltip isAnimationActive={false} cursor={{ fill: 'var(--timer-border)', opacity: 0.3 }} labelFormatter={type === 'time-distribution' ? (label) => `Time range: ${label}` : undefined} formatter={(value) => [value, 'Solves']} />
        <Bar name="Solves" dataKey="count" fill="var(--timer-accent, var(--app-accent))" radius={[3, 3, 0, 0]} maxBarSize={type === 'consistency' ? 28 : undefined} isAnimationActive={false} />
      </BarChart>}
    </ResponsiveContainer></div>
  </figure>
}
