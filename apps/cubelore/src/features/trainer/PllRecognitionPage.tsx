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
    <header className="practice-head">
      <div><p className="lore-kicker">CFOP · 3×3</p><h1 className="lore-title">Nhận diện PLL hai mặt</h1></div>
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

function RecognitionWorkspace({ cases }: { cases: RecognitionCase[] }) {
  const [picked, setPicked] = useState(() => new Set(cases.map(({ id }) => id)))
  const [round, setRound] = useState(() => nextRecognitionRound(cases))
  const [{ result, counts }, setFeedback] = useState({
    result: undefined as Result | undefined, counts: { correct: 0, incorrect: 0, revealed: 0 },
  })
  const question = useRef<HTMLHeadingElement>(null)
  const nextButton = useRef<HTMLButtonElement>(null)
  const pool = cases.filter(({ id }) => picked.has(id))

  function updateSelection(selection: Set<string>) {
    setPicked(selection)
    if (round && selection.has(round.item.id)) return
    setRound(nextRecognitionRound(cases.filter(({ id }) => selection.has(id))))
    setFeedback((current) => ({ ...current, result: undefined }))
  }

  function finish(answer?: string) {
    if (!round) return
    const outcome = !answer ? 'revealed' : answer === round.item.id ? 'correct' : 'incorrect'
    setFeedback((current) => current.result ? current : ({
      result: outcome, counts: { ...current.counts, [outcome]: current.counts[outcome] + 1 },
    }))
  }

  useEffect(() => { if (result) nextButton.current?.focus() }, [result])

  return <div className="practice-layout">
    <section className="practice-panel practice-round" aria-labelledby="pll-question">
      <h2 id="pll-question" ref={question} tabIndex={-1}>{round ? 'Đây là ca PLL nào?' : 'Chưa có ca được chọn'}</h2>
      {round ? <>
        <TwoSideDiagram view={round.view} />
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
            question.current?.focus()
          }}>Ca tiếp theo →</button>
        </div>
      </> : <p>Chọn ít nhất một ca để bắt đầu nhận diện.</p>}
      <dl className="practice-metrics" aria-label="Kết quả phiên">
        <div><dt>Đúng</dt><dd>{counts.correct}</dd></div>
        <div><dt>Sai</dt><dd>{counts.incorrect}</dd></div>
        <div><dt>Đã mở đáp án</dt><dd>{counts.revealed}</dd></div>
      </dl>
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
    </aside>
  </div>
}
