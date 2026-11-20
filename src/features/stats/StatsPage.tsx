import { useMemo, useRef, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useCurrentSession } from '../timer/useCurrentSession'
import { useSettings } from '../../store/settings'
import { formatDate, formatSolve, formatTime, formatAverage } from '../../lib/format'
import { averageStat, pbHistory, rollingAverages, sessionSummary } from './averages'
import { downloadJson, exportAll, exportSessionCsTimer, importFile, solvesToCsv } from '../../db/importExport'
import { eventInfo } from '../../lib/events'
import { confirmDialog } from '../../components/dialogs'

const AVG_SIZES = [5, 12, 50, 100, 1000]
const toNum = (v: number) => (Number.isFinite(v) ? v / 1000 : null)

export default function StatsPage() {
  const { sessions, session, solves, times, setCurrent } = useCurrentSession()
  const precision = useSettings((s) => s.precision)
  const [range, setRange] = useState<'all' | 100 | 500>('all')
  const [bucketSize, setBucketSize] = useState(1)

  const summary = useMemo(() => sessionSummary(times), [times])
  const avgStats = useMemo(() => AVG_SIZES.filter((n) => n <= Math.max(times.length, 5)).map((n) => averageStat(times, n)), [times])

  const chartData = useMemo(() => {
    const ao5 = rollingAverages(times, 5)
    const ao12 = rollingAverages(times, 12)
    const ao100 = rollingAverages(times, 100)
    const all = times.map((t, i) => ({
      i: i + 1,
      time: toNum(t),
      ao5: toNum(ao5[i]),
      ao12: toNum(ao12[i]),
      ao100: toNum(ao100[i]),
    }))
    return range === 'all' ? all : all.slice(-range)
  }, [times, range])

  const histogram = useMemo(() => {
    const ok = times.filter(Number.isFinite).map((t) => t / 1000)
    if (!ok.length) return []
    const size = bucketSize
    const min = Math.floor(Math.min(...ok) / size) * size
    const max = Math.floor(Math.max(...ok) / size) * size
    const count = Math.min(200, Math.round((max - min) / size) + 1)
    const buckets = Array.from({ length: count }, (_, k) => ({ label: `${(min + k * size).toFixed(size < 1 ? 1 : 0)}`, count: 0 }))
    for (const v of ok) {
      const k = Math.min(count - 1, Math.floor((v - min) / size))
      buckets[k].count++
    }
    return buckets
  }, [times, bucketSize])

  const pbs = useMemo(() => {
    const idx = pbHistory(times)
    return idx.map((i, k) => ({
      no: i + 1,
      solve: solves[i],
      improvement: k > 0 ? times[idx[k - 1]] - times[i] : NaN,
    }))
  }, [times, solves])

  const pbAo5 = useMemo(() => pbHistory(rollingAverages(times, 5).map((v) => (Number.isNaN(v) ? Infinity : v))), [times])
  const ao5Roll = useMemo(() => rollingAverages(times, 5), [times])

  const daily = useMemo(() => {
    const map = new Map<string, { day: string; count: number; sum: number; ok: number }>()
    solves.forEach((s, i) => {
      const day = new Date(s.createdAt).toLocaleDateString('en-US')
      const d = map.get(day) ?? { day, count: 0, sum: 0, ok: 0 }
      d.count++
      if (Number.isFinite(times[i])) {
        d.sum += times[i]
        d.ok++
      }
      map.set(day, d)
    })
    return [...map.values()].map((d) => ({ day: d.day, count: d.count, mean: d.ok ? d.sum / d.ok / 1000 : null }))
  }, [solves, times])

  const fmtAxis = (v: number) => formatTime(v * 1000, 2)

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold">Statistics</h1>
        <select className="input" value={session?.id ?? ''} onChange={(e) => setCurrent(e.target.value)} aria-label="Session">
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({eventInfo(s.event).name})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Solves" value={`${summary.solved}/${summary.count}`} />
        <StatCard label="Best" value={formatTime(summary.best, precision)} highlight />
        <StatCard label="Worst" value={formatTime(summary.worst, precision)} />
        <StatCard label="Mean" value={formatAverage(summary.mean, precision)} />
        <StatCard label="Std dev" value={formatTime(summary.stdDev, precision)} />
        <StatCard
          label="DNF rate"
          value={summary.count ? `${(((summary.count - summary.solved) / summary.count) * 100).toFixed(1)}%` : '-'}
        />
      </div>

      <section className="card overflow-x-auto">
        <h2 className="mb-2 font-semibold">Averages</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-slate-500">
            <tr>
              <th className="py-1">Type</th>
              <th>Current</th>
              <th>Best</th>
              <th>At solve</th>
            </tr>
          </thead>
          <tbody className="font-mono">
            {avgStats.map((a) => (
              <tr key={a.n} className="border-t border-slate-100 dark:border-slate-800">
                <td className="py-1 font-sans">ao{a.n}</td>
                <td>{formatAverage(a.current, precision)}</td>
                <td className="text-emerald-500">{formatAverage(a.best, precision)}</td>
                <td>{a.bestIndex >= 0 ? `#${a.bestIndex - a.n + 2}–#${a.bestIndex + 1}` : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto font-semibold">Time trend</h2>
          {(['all', 500, 100] as const).map((r) => (
            <button key={r} className={`chip ${range === r ? 'bg-indigo-500 text-white' : ''}`} onClick={() => setRange(r)}>
              {r === 'all' ? 'All' : `Last ${r}`}
            </button>
          ))}
        </div>
        {chartData.length === 0 ? (
          <Empty />
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#64748b33" />
                <XAxis dataKey="i" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={fmtAxis} domain={['auto', 'auto']} width={56} />
                <Tooltip
                  formatter={(v, name) => [typeof v === 'number' ? fmtAxis(v) : 'DNF', String(name)]}
                  labelFormatter={(l) => `Solve #${l}`}
                  contentStyle={{ background: '#0f172a', border: 'none', borderRadius: 8, color: '#e2e8f0' }}
                />
                <Line type="monotone" dataKey="time" name="Single" stroke="#94a3b8" dot={false} strokeWidth={1} connectNulls />
                <Line type="monotone" dataKey="ao5" name="ao5" stroke="#6366f1" dot={false} strokeWidth={2} connectNulls />
                <Line type="monotone" dataKey="ao12" name="ao12" stroke="#10b981" dot={false} strokeWidth={2} connectNulls />
                <Line type="monotone" dataKey="ao100" name="ao100" stroke="#f59e0b" dot={false} strokeWidth={2} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <div className="mb-2 flex items-center gap-2">
            <h2 className="mr-auto font-semibold">Time distribution</h2>
            <select className="input" value={bucketSize} onChange={(e) => setBucketSize(Number(e.target.value))} aria-label="Bucket width">
              {[0.5, 1, 2, 5, 10].map((b) => (
                <option key={b} value={b}>
                  {b}s / bar
                </option>
              ))}
            </select>
          </div>
          {histogram.length === 0 ? (
            <Empty />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={histogram}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#64748b33" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={32} />
                  <Tooltip
                    formatter={(v) => [v, 'Count']}
                    labelFormatter={(l) => `${l}s – ${(Number(l) + bucketSize).toFixed(bucketSize < 1 ? 1 : 0)}s`}
                    contentStyle={{ background: '#0f172a', border: 'none', borderRadius: 8, color: '#e2e8f0' }}
                  />
                  <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="card">
          <h2 className="mb-2 font-semibold">By day</h2>
          {daily.length === 0 ? (
            <Empty />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={daily}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#64748b33" />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={32} />
                  <Tooltip
                    formatter={(v, name) => (name === 'mean' ? [typeof v === 'number' ? fmtAxis(v) : '-', 'Mean'] : [v, 'Count'])}
                    contentStyle={{ background: '#0f172a', border: 'none', borderRadius: 8, color: '#e2e8f0' }}
                  />
                  <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-2 font-semibold">PB single history</h2>
          {pbs.length === 0 ? (
            <Empty />
          ) : (
            <div className="max-h-72 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-white text-left text-slate-500 dark:bg-slate-900">
                  <tr>
                    <th className="py-1">#</th>
                    <th>Time</th>
                    <th>Improvement</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {[...pbs].reverse().map((p) => (
                    <tr key={p.no} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="py-1">{p.no}</td>
                      <td className="font-mono text-emerald-500">{formatSolve(p.solve, precision)}</td>
                      <td className="font-mono">{Number.isNaN(p.improvement) ? '-' : `-${formatTime(p.improvement, precision)}`}</td>
                      <td className="text-xs text-slate-500">{formatDate(p.solve.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card">
          <h2 className="mb-2 font-semibold">PB ao5 history</h2>
          {pbAo5.length === 0 || !Number.isFinite(ao5Roll[pbAo5[0]]) ? (
            <Empty />
          ) : (
            <div className="max-h-72 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-white text-left text-slate-500 dark:bg-slate-900">
                  <tr>
                    <th className="py-1">Solve</th>
                    <th>ao5</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {[...pbAo5]
                    .filter((i) => Number.isFinite(ao5Roll[i]))
                    .reverse()
                    .map((i) => (
                      <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                        <td className="py-1">
                          #{i - 3}–#{i + 1}
                        </td>
                        <td className="font-mono text-emerald-500">{formatAverage(ao5Roll[i], precision)}</td>
                        <td className="text-xs text-slate-500">{formatDate(solves[i].createdAt)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <DataTools sessionId={session?.id ?? null} sessionName={session?.name ?? 'session'} />
    </div>
  )
}

function StatCard({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="card py-3">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`font-mono text-xl font-semibold ${highlight ? 'text-emerald-500' : ''}`}>{value}</div>
    </div>
  )
}

function Empty() {
  return <p className="py-8 text-center text-sm text-slate-500">No data yet. Solve a few times on the Timer page.</p>
}

function download(text: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

const stamp = () => new Date().toISOString().slice(0, 10)
const safeName = (s: string) => s.replace(/[^\p{L}\p{N}_-]+/gu, '_')

/** Xuất / nhập dữ liệu. Dùng chung với trang Cài đặt. */
export function DataTools({ sessionId, sessionName }: { sessionId: string | null; sessionName: string }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setMsg(null)
    try {
      await fn()
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  const onFile = (file: File) =>
    run(async () => {
      if (mode === 'replace' && !await confirmDialog('Replace mode will delete all existing data. Continue?', 'Replace all data')) return
      const r = await importFile(await file.text(), mode)
      setMsg({ ok: true, text: `Imported ${r.sessions} sessions, ${r.solves} solves.` })
    })

  return (
    <section className="card">
      <h2 className="mb-3 font-semibold">Export / import data</h2>
      <div className="flex flex-wrap gap-2">
        <button
          className="btn"
          disabled={busy}
          onClick={() => run(async () => downloadJson(await exportAll(), `all-in-rubik-${stamp()}.json`))}
        >
          Back up everything (JSON)
        </button>
        <button
          className="btn"
          disabled={busy || !sessionId}
          onClick={() =>
            run(async () => downloadJson(await exportSessionCsTimer(sessionId!), `cstimer-${safeName(sessionName)}-${stamp()}.txt`))
          }
        >
          Export session to csTimer
        </button>
        <button
          className="btn"
          disabled={busy || !sessionId}
          onClick={() =>
            run(async () => {
              const { db } = await import('../../db/db')
              const solves = await db.solves.where('sessionId').equals(sessionId!).sortBy('createdAt')
              download(solvesToCsv(solves), `${safeName(sessionName)}-${stamp()}.csv`, 'text/csv;charset=utf-8')
            })
          }
        >
          Export session (CSV)
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        <span className="text-sm">Import file (All in Rubik or csTimer):</span>
        <select className="input" value={mode} onChange={(e) => setMode(e.target.value as 'merge' | 'replace')} aria-label="Import mode">
          <option value="merge">Merge with existing data</option>
          <option value="replace">Replace everything</option>
        </select>
        <button className="btn-primary" disabled={busy} onClick={() => fileRef.current?.click()}>
          Choose file…
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,.txt,application/json,text/plain"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) onFile(f)
            e.target.value = ''
          }}
        />
      </div>
      {msg && <p className={`mt-2 text-sm ${msg.ok ? 'text-emerald-500' : 'text-rose-500'}`}>{msg.text}</p>}
    </section>
  )
}
