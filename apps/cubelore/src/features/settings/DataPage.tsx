import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { liveQuery } from 'dexie'
import { Link } from 'react-router-dom'
import { db } from '../../db/db'
import { exportProgress, importProgress } from '../../db/importExport'

function readCounts() {
  return db.transaction('r', [db.algProgress, db.academyProgress, db.practiceAttempts], async () => {
    const [formulas, passedLessons, attempts] = await Promise.all([
      db.algProgress.count(),
      db.academyProgress.where('status').equals('passed').count(),
      db.practiceAttempts.count(),
    ])
    return { formulas, passedLessons, attempts }
  })
}

export default function DataPage() {
  const [counts, setCounts] = useState<Awaited<ReturnType<typeof readCounts>>>()
  const [readError, setReadError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const subscription = liveQuery(readCounts).subscribe({ next: setCounts, error: () => setReadError(true) })
    return () => subscription.unsubscribe()
  }, [])

  async function run(action: () => Promise<string>, fallback: string) {
    setBusy(true)
    setNotice('')
    setError('')
    try {
      setNotice(await action())
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : fallback)
    } finally {
      setBusy(false)
    }
  }

  function download() {
    void run(async () => {
      const backup = await exportProgress()
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }))
      try {
        const link = document.createElement('a')
        link.href = url
        link.download = `cubelore-${new Date(backup.exportedAt).toISOString().slice(0, 10)}.json`
        link.click()
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), 0)
      }
      return 'Đã chuẩn bị tệp sao lưu.'
    }, 'Không thể xuất tiến độ.')
  }

  function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    void run(async () => {
      const { formulas, lessons, assessments, attempts } = await importProgress(await file.text())
      return `Đã nhập ${formulas} bản ghi tiến độ công thức, ${lessons} bản ghi tiến độ bài học, ${assessments} lượt đánh giá và ${attempts} lượt luyện tập.`
    }, 'Không thể nhập tiến độ.')
  }

  return <div className="page-scroll lore-scroll"><div className="lore-sheet lore-data">
    <nav className="sc-breadcrumb" aria-label="Vị trí">
      <Link to="/">Trang chủ</Link><span aria-hidden>/</span><span aria-current="page">Dữ liệu</span>
    </nav>
    <header className="lore-data-head">
      <h1 className="lore-title">Dữ liệu</h1>
    </header>
    <section className="lore-data-panel" aria-labelledby="local-heading">
      <h2 id="local-heading">Lưu trên trình duyệt này</h2>
      <p>Tiến độ học và luyện tập nằm trong IndexedDB của trình duyệt, không tự đồng bộ sang thiết bị khác. Danh mục công thức do máy chủ cung cấp từ SQLite là dữ liệu riêng và không nằm trong bản sao lưu.</p>
      {readError ? <p className="lore-data-error" role="alert">Không đọc được dữ liệu đã lưu trên trình duyệt này.</p> : !counts ? <p role="status">Đang đọc dữ liệu đã lưu…</p> :
        <dl className="lore-data-metrics">
          <div><dt>Ca công thức có bản ghi tiến độ</dt><dd>{counts.formulas}</dd></div>
          <div><dt>Bài học có trạng thái Đã đạt</dt><dd>{counts.passedLessons}</dd></div>
          <div><dt>Lượt luyện công thức đã lưu</dt><dd>{counts.attempts}</dd></div>
        </dl>}
    </section>
    <section className="lore-data-panel" aria-labelledby="backup-heading">
      <h2 id="backup-heading">Sao lưu tiến độ</h2>
      <p>Xuất tệp JSON chứa tiến độ công thức, tiến độ bài học, lượt đánh giá và lượt luyện đã lưu. Giữ tệp này để khôi phục hoặc chuyển tiến độ sang trình duyệt khác.</p>
      <p id="backup-description">Có thể nhập bản sao lưu CubeLore hoặc All in Rubik v4. Tệp được kiểm tra trước khi nhập. Bản ghi trong tệp sẽ thay thế bản ghi cục bộ cùng khóa; các bản ghi khác vẫn được giữ lại.</p>
      <div className="lore-data-actions">
        <button className="lore-action lore-primary" type="button" disabled={busy} onClick={download}>Xuất tiến độ</button>
        <button className="lore-action lore-data-import" type="button" disabled={busy} onClick={() => fileInput.current?.click()} aria-describedby="backup-description">Nhập tiến độ</button>
        <input ref={fileInput} id="progress-file" type="file" accept=".json,application/json" hidden disabled={busy} onChange={upload} />
      </div>
      <p role="status">{notice}</p>
      <p className="lore-data-error" role="alert">{error}</p>
    </section>
  </div></div>
}
