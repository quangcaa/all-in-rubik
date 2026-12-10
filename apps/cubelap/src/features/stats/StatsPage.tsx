import { useRef, useState } from 'react'
import { downloadJson, exportAll, exportSessionCsTimer, importFile, solvesToCsv } from '../../db/importExport'
import { confirmDialog } from '@rubik/shared/components/dialogs'
import StatsDashboard from './StatsDashboard'

export default function StatsPage() {
  return <StatsDashboard />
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
      if (mode === 'replace' && !await confirmDialog('Replace the CubeLap data covered by this file? All in Rubik v1–3 backups leave the Trainer catalog untouched; csTimer replaces only sessions and solves. Academy progress is not changed.', 'Replace imported data')) return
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
          onClick={() => run(async () => downloadJson(await exportAll(), `cubelap-backup-${stamp()}.json`))}
        >
          Back up CubeLap (JSON)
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
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--app-border)] pt-3">
        <span className="text-sm">Import file (CubeLap, legacy All in Rubik, or csTimer):</span>
        <select className="input" value={mode} onChange={(e) => setMode(e.target.value as 'merge' | 'replace')} aria-label="Import mode">
          <option value="merge">Merge with existing data</option>
          <option value="replace">Replace imported data</option>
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
      <p className="mt-2 text-xs modal-muted">CubeLap backups include Trainer custom cases, favorites and layout. Merge combines cases and favorites (the file wins for matching case IDs) and keeps this device’s layout. Replace restores the file’s catalog when present.</p>
      {msg && <p className={`mt-2 text-sm ${msg.ok ? 'text-[var(--app-success)]' : 'text-[var(--app-danger)]'}`}>{msg.text}</p>}
    </section>
  )
}
