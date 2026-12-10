import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadRecognitionCases, nextRecognitionRound, type RecognitionCase, type TwoSideView } from './pllRecognition'
import './practice.css'

const stickerFill = { lục: '#15964a', đỏ: '#c92d3f', lam: '#2868d3', cam: '#ff9533' }

function TwoSideDiagram({ view }: { view: TwoSideView }) {
  return <svg className="pll-recognition-diagram" viewBox="0 0 268 96" role="img"
    aria-label={`Hai hàng kề nhau, đọc từ trái sang phải. Hàng trái: ${view[0].join(', ')}. Hàng phải: ${view[1].join(', ')}.`}>
    {view.map((row, side) => <g key={side} stroke="#19211f" strokeWidth="3" strokeLinejoin="round">
      {row.map((color, column) => {
        const x = 8 + (side * 3 + column) * 42
        const y = side === 0 ? 10 + column * 10 : 40 - column * 10
        const slope = side === 0 ? 10 : -10
        return <polygon key={column} fill={stickerFill[color]}
          points={`${x},${y} ${x + 42},${y + slope} ${x + 42},${y + slope + 44} ${x},${y + 44}`} />
      })}
    </g>)}
  </svg>
}

export default function PllRecognitionPage() {
  const [cases, setCases] = useState<RecognitionCase[]>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    void loadRecognitionCases().then((items) => { if (active) setCases(items) }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [])

  return <div className="page-scroll lore-scroll"><div className="lore-sheet practice-sheet">
    <nav className="sc-breadcrumb" aria-label="Vị trí">
      <Link to="/">Trang chủ</Link><span aria-hidden>/</span><Link to="/t">Luyện tập</Link><span aria-hidden>/</span><span aria-current="page">Nhận diện PLL</span>
    </nav>
    <header className="practice-head">
      <h1 className="lore-title">Nhận diện PLL hai mặt</h1>
      <nav className="lore-inline-nav" aria-label="Luyện tập và tra cứu">
        <Link to="/t">Luyện công thức</Link><Link to="/a/3x3/pll">Danh mục PLL</Link>
      </nav>
    </header>
    <p className="practice-rule">Nhìn sáu ô ở hai mặt kề nhau và chọn ca PLL. Kết quả chỉ giữ trong phiên này, không tính vào thống kê luyện công thức.</p>
    {failed ? <p role="alert">Không thể dựng các ca PLL. Hãy tải lại trang để thử lại.</p>
      : cases ? <RecognitionWorkspace cases={cases} /> : <p role="status">Đang chuẩn bị các ca…</p>}
  </div></div>
}

type Result = 'correct' | 'incorrect' | 'revealed'

const opposite: Record<string, string> = { lục: 'lam', lam: 'lục', đỏ: 'cam', cam: 'đỏ' }

function sideHint([left, middle, right]: TwoSideView[number]) {
  if (left === middle && middle === right) return 'khối 3 ô'
  if (left === right) return 'đèn pha'
  if (left === middle || middle === right) return 'khối 2 ô'
  if (opposite[left] === right) return 'hai góc màu đối'
  return 'không có khối'
}

function Elapsed({ since, until }: { since: number; until?: number }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (until) return
    const timer = window.setInterval(() => setNow(Date.now()), 100)
    return () => window.clearInterval(timer)
  }, [until])
  return <p className="pll-recognition-timer" aria-live="off">{(((until ?? now) - since) / 1000).toFixed(2)} s</p>
}

function RecognitionWorkspace({ cases }: { cases: RecognitionCase[] }) {
  const [picked, setPicked] = useState(() => new Set(cases.map(({ id }) => id)))
  const [round, setRound] = useState(() => nextRecognitionRound(cases))
  const [{ result, counts }, setFeedback] = useState({
    result: undefined as Result | undefined, counts: { correct: 0, incorrect: 0, revealed: 0 },
  })
  const [showHints, setShowHints] = useState(false)
  const [showTimer, setShowTimer] = useState(false)
  const [timing, setTiming] = useState<{ since: number; until?: number; times: number[] }>(() => ({ since: Date.now(), times: [] }))
  const question = useRef<HTMLHeadingElement>(null)
  const nextButton = useRef<HTMLButtonElement>(null)
  const pool = cases.filter(({ id }) => picked.has(id))

  function updateSelection(selection: Set<string>) {
    setPicked(selection)
    if (round && selection.has(round.item.id)) return
    setRound(nextRecognitionRound(cases.filter(({ id }) => selection.has(id))))
    setFeedback((current) => ({ ...current, result: undefined }))
    setTiming((current) => ({ times: current.times, since: Date.now() }))
  }

  function finish(answer?: string) {
    if (!round || result) return
    const outcome = !answer ? 'revealed' : answer === round.item.id ? 'correct' : 'incorrect'
    const until = Date.now()
    setTiming((current) => current.until ? current
      : { ...current, until, times: outcome === 'correct' ? [...current.times, until - current.since] : current.times })
    setFeedback((current) => current.result ? current : ({
      result: outcome, counts: { ...current.counts, [outcome]: current.counts[outcome] + 1 },
    }))
  }

  useEffect(() => { if (result) nextButton.current?.focus() }, [result])

  return <div className="practice-layout">
    <section className="practice-panel practice-round" aria-labelledby="pll-question">
      <h2 id="pll-question" ref={question} tabIndex={-1}>{round ? 'Đây là ca PLL nào?' : 'Chưa có ca được chọn'}</h2>
      {round ? <>
        {showTimer && <Elapsed since={timing.since} until={result ? timing.until : undefined} />}
        <TwoSideDiagram view={round.view} />
        {showHints && <p className="pll-recognition-hint">Gợi ý: mặt trái {sideHint(round.view[0])}, mặt phải {sideHint(round.view[1])}.</p>}
        <fieldset className="pll-recognition-answers practice-sets" disabled={!!result}>
          <legend className="sr-only">Chọn đáp án</legend>
          {pool.map(({ id, name }) => <button key={id} type="button" onClick={() => finish(id)}>{name}</button>)}
        </fieldset>
        <p role="status">{result && <>{result === 'correct' ? 'Đúng!' : result === 'incorrect' ? 'Chưa đúng.' : 'Đã mở đáp án.'} Đáp án: <strong>{round.item.name}</strong>.</>}</p>
        <div className="practice-round-actions">
          <button type="button" className="lore-action" disabled={!!result} onClick={() => finish()}>Mở đáp án</button>
          <button type="button" className="lore-action" disabled={!result} ref={nextButton} onClick={() => {
            setRound(nextRecognitionRound(pool, round))
            setFeedback((current) => ({ ...current, result: undefined }))
            setTiming((current) => ({ times: current.times, since: Date.now() }))
            question.current?.focus()
          }}>Ca tiếp theo →</button>
        </div>
      </> : <p>Chọn ít nhất một ca để bắt đầu nhận diện.</p>}
      <dl className="practice-metrics" aria-label="Kết quả phiên">
        <div><dt>Đúng</dt><dd>{counts.correct}</dd></div>
        <div><dt>Sai</dt><dd>{counts.incorrect}</dd></div>
        <div><dt>Đã mở đáp án</dt><dd>{counts.revealed}</dd></div>
      </dl>
      {showTimer && timing.times.length > 0 && <p className="pll-recognition-average">
        Trung bình khi đúng: {(timing.times.reduce((sum, time) => sum + time, 0) / timing.times.length / 1000).toFixed(2)} s
      </p>}
    </section>
    <aside className="practice-panel practice-picker" aria-labelledby="pll-pick-title">
      <h2 id="pll-pick-title">Chọn ca luyện</h2>
      <div className="practice-pick-actions">
        <span>{pool.length}/{cases.length} ca</span>
        <button type="button" className="lore-action" disabled={pool.length === cases.length} onClick={() => updateSelection(new Set(cases.map(({ id }) => id)))}>Chọn tất cả</button>
        <button type="button" className="lore-action" disabled={!pool.length} onClick={() => updateSelection(new Set())}>Bỏ chọn tất cả</button>
      </div>
      <fieldset className="practice-group">
        <legend className="sr-only">Các ca PLL</legend>
        <div>{cases.map(({ id, name }) => <label key={id}>
          <input type="checkbox" checked={picked.has(id)} onChange={() => {
            const selection = new Set(picked)
            if (!selection.delete(id)) selection.add(id)
            updateSelection(selection)
          }} />{name}
        </label>)}</div>
      </fieldset>
      <fieldset className="pll-recognition-toggles">
        <legend>Tùy chọn</legend>
        <label><input type="checkbox" role="switch" checked={showHints} onChange={(event) => setShowHints(event.target.checked)} />Hiện gợi ý</label>
        <label><input type="checkbox" role="switch" checked={showTimer} onChange={(event) => setShowTimer(event.target.checked)} />Hiện thời gian</label>
      </fieldset>
    </aside>
  </div>
}
