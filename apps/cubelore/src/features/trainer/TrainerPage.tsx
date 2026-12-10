import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ALG_SETS, PUZZLES, casesOfSet, getCase, getPuzzle, groupsOfSet, setsOfPuzzle, type AlgSetId } from '@rubik/shared/data/algs'
import { FormulaDiagram } from '@rubik/shared/formula/FormulaDiagram'
import { AlgText } from '@rubik/shared/formula/AlgText'
import { db, uid } from '../../db/db'
import { catalogHref, isLegacySet } from '../learn/learnNavigation'
import { formatPracticeTime, practiceRule, summarizeAttempts, trainerHref, type PracticeAttempt } from './practice'
import { aufMoves, loadPracticeCases, practiceRound, type PracticeCase } from './setups'
import { usePracticeAttempts } from './usePracticeAttempts'
import './practice.css'

// z2 maps the diagram's native white-up, green-front grip to yellow-up, green-front.
const colorMap = { white: 'yellow', yellow: 'white', red: 'orange', orange: 'red' }
const roundIndex = () => Math.floor(Math.random() * aufMoves.length)

export default function TrainerPage() {
  const { search, key } = useLocation()
  const query = new URLSearchParams(search)
  const requested = query.get('set')?.toLowerCase()
  const requestedPuzzle = query.get('puzzle')?.toLowerCase()
  const explicitPuzzle = requestedPuzzle === undefined ? undefined : getPuzzle(requestedPuzzle)
  const caseId = query.get('case')?.toLowerCase()
  const entry = caseId === undefined ? undefined : getCase(caseId)
  const set = requested === undefined
    ? entry ? ALG_SETS.find(({ id }) => id === entry.set) : setsOfPuzzle(explicitPuzzle?.id ?? '3x3')[0]
    : ALG_SETS.find(({ id }) => id === requested)
  const puzzleMismatch = explicitPuzzle && set && explicitPuzzle.id !== set.puzzle
  const linkError = requestedPuzzle !== undefined && !explicitPuzzle ? 'Loại khối trong liên kết không được hỗ trợ.'
    : !set ? 'Bộ công thức trong liên kết không được hỗ trợ.'
      : puzzleMismatch ? `Bộ ${set.shortName} không thuộc khối ${explicitPuzzle.label}.`
        : caseId !== undefined && !entry ? 'Không tìm thấy ca trong liên kết.'
          : entry && entry.set !== set.id ? `Ca trong liên kết không thuộc bộ ${set.shortName}.`
            : undefined
  const resetHref = set && requested && !puzzleMismatch ? trainerHref(set.id)
    : explicitPuzzle ? `/t?puzzle=${explicitPuzzle.id}` : '/t'

  return <div className="page-scroll lore-scroll"><div className="lore-sheet practice-sheet">
    <nav className="sc-breadcrumb" aria-label="Vị trí">
      <Link to="/">Trang chủ</Link><span aria-hidden>/</span><span aria-current="page">Luyện tập</span>
    </nav>
    <header className="practice-head">
      <h1 className="lore-title">Luyện công thức</h1>
      <nav className="lore-inline-nav" aria-label="Chế độ luyện và thống kê">
        <Link to="/stats">Thống kê luyện tập →</Link>
      </nav>
    </header>
    {linkError ? <section className="practice-panel">
      <h2>Không thể mở ca luyện từ liên kết</h2>
      <p role="alert">{linkError} Hãy đặt lại liên kết để chọn ca luyện.</p>
      <Link className="lore-action" to={resetHref}>Đặt lại và chọn ca luyện →</Link>
    </section> : set && <TrainerWorkspace key={key} initialSet={set.id} initialCase={entry?.id} />}
  </div></div>
}

function TrainerWorkspace({ initialSet, initialCase }: { initialSet: AlgSetId; initialCase?: string }) {
  const [set, setSet] = useState(initialSet)
  const [loads, setLoads] = useState<ReadonlyMap<AlgSetId, PracticeCase[] | 'error'>>(() => new Map())
  const [picked, setPicked] = useState<Partial<Record<AlgSetId, Set<string>>>>(() => initialCase ? { [initialSet]: new Set([initialCase]) } : {})
  const [round, setRound] = useState({ caseId: initialCase, auf: 0, serial: 0 })
  const [locked, setLocked] = useState(false)
  const { attempts, error } = usePracticeAttempts()
  const summaries = useMemo(() => summarizeAttempts(attempts ?? []), [attempts])
  const { puzzle, shortName } = ALG_SETS.find(({ id }) => id === set)!
  const loaded = loads.get(set)
  const all = Array.isArray(loaded) ? loaded : []
  const selection = picked[set]
  const queue = selection ? all.filter(({ entry }) => selection.has(entry.id)) : all
  const current = queue.find(({ entry }) => entry.id === round.caseId) ?? queue[0]
  const unavailable = loaded && loaded !== 'error' ? casesOfSet(set).length - all.length : 0
  const unsupportedCase = initialCase && set === initialSet && selection?.size === 1 && selection.has(initialCase) && !current

  useEffect(() => {
    if (loaded) return
    let active = true
    const store = (result: PracticeCase[] | 'error') => {
      if (active) setLoads((previous) => new Map(previous).set(set, result))
    }
    void loadPracticeCases(set).then(store, () => store('error'))
    return () => { active = false }
  }, [set, loaded])

  function changeSet(id: AlgSetId) {
    if (id === set) return
    setSet(id)
    setRound(({ serial }) => ({ caseId: undefined, auf: 0, serial: serial + 1 }))
  }

  function next() {
    const i = current ? queue.indexOf(current) : -1
    setRound(({ auf, serial }) => ({ caseId: queue[(i + 1) % queue.length]?.entry.id, auf: (auf + 1 + Math.floor(Math.random() * (aufMoves.length - 1))) % aufMoves.length, serial: serial + 1 }))
  }

  function toggle(id: string) {
    const updated = new Set(selection ?? all.map(({ entry }) => entry.id))
    if (!updated.delete(id)) updated.add(id)
    setPicked({ ...picked, [set]: updated })
    if (current && !updated.has(current.entry.id)) setRound(({ serial }) => ({ caseId: undefined, auf: roundIndex(), serial: serial + 1 }))
  }

  return <>
    {puzzle === '3x3' && <nav className="lore-inline-nav" aria-label="Chế độ riêng cho 3×3">
      <Link to="/t/pllrecog">Nhận diện PLL hai mặt →</Link>
    </nav>}
    <div className="practice-layout">
      <div className="practice-main" aria-label="Phiên luyện tập">
        {loaded === 'error' ? <p role="alert">Không thể tải dữ liệu dựng khối. Hãy tải lại trang để thử lại.</p>
          : !loaded ? <p role="status">Đang chuẩn bị các ca…</p>
            : current ? <PracticeTimer key={`${current.entry.id}-${round.serial}`} item={current} auf={round.auf} next={next}
              summary={summaries.get(current.entry.id)} setLocked={setLocked} />
              : unsupportedCase || !all.length ? <section className="practice-panel">
                <h2>Chưa hỗ trợ luyện {unsupportedCase ? getCase(initialCase)?.name : shortName}</h2>
                <p role="status">{unsupportedCase ? 'Ca từ liên kết chưa có thiết lập luyện hợp lệ.' : 'Bộ này chưa có ca với thiết lập luyện hợp lệ.'}</p>
                {unsupportedCase && <Link className="lore-action" to={catalogHref(puzzle, set, initialCase)}>Xem ca trong danh mục →</Link>}
              </section> : <section className="practice-panel"><h2>Chưa có ca được chọn</h2><p>Chọn ít nhất một ca để tạo scramble và bắt đầu luyện.</p></section>}
        {error && <p role="alert">Không đọc được thống kê đã lưu trên thiết bị này.</p>}
      </div>
      <aside className="practice-panel practice-picker" aria-labelledby="practice-pick-title">
        <h2 id="practice-pick-title">Chọn ca luyện</h2>
        <fieldset disabled={locked}>
          <legend className="sr-only">Bộ lọc ca luyện</legend>
          <label htmlFor="practice-puzzle">Loại khối</label>
          <select id="practice-puzzle" value={puzzle} onChange={(event) => {
            const nextPuzzle = getPuzzle(event.target.value)
            const first = nextPuzzle && setsOfPuzzle(nextPuzzle.id)[0]
            if (first) changeSet(first.id)
          }}>
            {PUZZLES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
          <div className="practice-sets" role="group" aria-label="Bộ công thức">{setsOfPuzzle(puzzle).map(({ id, shortName }) => <button key={id} type="button" aria-pressed={set === id}
            onClick={() => changeSet(id)}>{shortName}</button>)}</div>
        </fieldset>
        <fieldset disabled={locked || !all.length}>
          <legend className="sr-only">Các ca {shortName}</legend>
          <div className="practice-pick-actions"><span>{queue.length}/{all.length} ca</span>
            <button type="button" className="lore-action" disabled={queue.length === all.length} onClick={() => setPicked({ ...picked, [set]: new Set(all.map(({ entry }) => entry.id)) })}>Chọn tất cả</button>
            <button type="button" className="lore-action" disabled={!queue.length} onClick={() => setPicked({ ...picked, [set]: new Set() })}>Bỏ chọn</button>
          </div>
          <div className="practice-case-list">
            {groupsOfSet(set).map((group) => {
              const items = all.filter(({ entry }) => entry.group === group.id)
              return items.length > 0 && <fieldset key={group.id} className="practice-group">
                <legend lang="en">{group.name}</legend>
                <div>{items.map(({ entry }) => <label key={entry.id} data-current={entry.id === current?.entry.id}>
                  <input type="checkbox" checked={!selection || selection.has(entry.id)} onChange={() => toggle(entry.id)} />{entry.name}
                </label>)}</div>
              </fieldset>
            })}
          </div>
        </fieldset>
        {unavailable > 0 && <p>{unavailable} ca không có thiết lập hợp lệ trong dữ liệu đi kèm.</p>}
        <Link className="lore-action" to={catalogHref(puzzle, set)}>Tra bộ {shortName} →</Link>
      </aside>
    </div>
    <p className="practice-rule">{practiceRule}</p>
  </>
}

type TimerState = { phase: 'ready' } | { phase: 'running'; start: number } | { phase: 'finished'; ms: number; eligible: boolean } | { phase: 'saved'; ms: number }

function PracticeTimer({ item, auf, next, summary, setLocked }: { item: PracticeCase; auf: number; next: () => void;
  summary?: { best: number; average: number; count: number }; setLocked: (locked: boolean) => void }) {
  const [timer, setTimer] = useState<TimerState>({ phase: 'ready' })
  const state = useRef(timer)
  const [elapsed, setElapsed] = useState(0)
  const [hint, setHint] = useState(false)
  const hintUsed = useRef(false)
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const [error, setError] = useState(false)
  const [diagramUnavailable, setDiagramUnavailable] = useState(false)
  const timerButton = useRef<HTMLButtonElement>(null)
  const resultButton = useRef<HTMLButtonElement>(null)
  const nextButton = useRef<HTMLButtonElement>(null)
  const pending = useRef<PracticeAttempt>(undefined)
  const { entry } = item
  const legacy = isLegacySet(entry.puzzle, entry.set)
  const { setup, solution } = useMemo(() => practiceRound(item, auf), [item, auf])
  const running = timer.phase === 'running'
  const canTime = timer.phase === 'ready' || running
  const canSave = timer.phase === 'finished' && timer.eligible
  const locked = running || saving

  function setPhase(value: TimerState) {
    state.current = value
    setTimer(value)
  }

  function toggleTimer() {
    const current = state.current
    if (current.phase === 'ready') {
      setLocked(true)
      setPhase({ phase: 'running', start: performance.now() })
    } else if (current.phase === 'running') {
      const ms = Math.round(performance.now() - current.start)
      setLocked(false)
      setPhase({ phase: 'finished', ms, eligible: !hintUsed.current && ms > 0 })
    }
  }

  useEffect(() => {
    const activationKey = (event: KeyboardEvent) => event.code === 'Space' || event.key === ' ' ? 'Space'
      : event.key === 'Enter' || event.code === 'Enter' || event.code === 'NumpadEnter' ? event.code || 'Enter'
        : undefined
    let stopKey: string | undefined
    const handle = (event: KeyboardEvent) => {
      const key = activationKey(event)
      if (!key) return
      const target = event.target instanceof HTMLElement ? event.target : null
      if (event.repeat && (key === stopKey || (target && (target === resultButton.current || target === nextButton.current)))) {
        event.preventDefault()
        return
      }
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      const onTimer = target && target === timerButton.current
      if (key !== 'Space' && !onTimer) return
      if (!onTimer && target?.closest('button, a, input, select, textarea, summary, [contenteditable], [role="button"]')) return
      const phase = state.current.phase
      if (phase !== 'ready' && phase !== 'running') return
      event.preventDefault()
      if (event.repeat) return
      // Focus moves to a different button on stop; consume the rest of that keystroke.
      if (phase === 'running') stopKey = key
      toggleTimer()
    }
    const release = (event: KeyboardEvent) => {
      if (stopKey && activationKey(event) === stopKey) {
        stopKey = undefined
        event.preventDefault()
      }
    }
    const clear = () => { stopKey = undefined }
    window.addEventListener('keydown', handle)
    window.addEventListener('keyup', release)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', handle)
      window.removeEventListener('keyup', release)
      window.removeEventListener('blur', clear)
    }
  }, [setLocked])

  useEffect(() => {
    if (timer.phase !== 'running') return
    let frame: number
    const tick = () => {
      setElapsed(performance.now() - timer.start)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [timer])

  useEffect(() => {
    if (timer.phase === 'finished') (timer.eligible ? resultButton : nextButton).current?.focus()
    if (timer.phase === 'saved') nextButton.current?.focus()
  }, [timer])

  async function save() {
    const current = state.current
    if (current.phase !== 'finished' || !current.eligible || savingRef.current) return
    savingRef.current = true
    setSaving(true)
    setLocked(true)
    setError(false)
    try {
      pending.current ??= { id: uid(), caseId: entry.id, set: entry.set, durationMs: current.ms, createdAt: Date.now() }
      await db.practiceAttempts.put(pending.current)
      setPhase({ phase: 'saved', ms: current.ms })
    } catch {
      setError(true)
    } finally {
      savingRef.current = false
      setSaving(false)
      setLocked(false)
    }
  }

  return <section className="practice-panel practice-round" aria-labelledby="practice-round-title">
    <div className="practice-round-head"><h2 id="practice-round-title">{entry.name}</h2>
      <Link className="lore-action" to={catalogHref(entry.puzzle, entry.set, entry.id)}>Xem ca trong danh mục →</Link>
    </div>
    <div className="practice-scramble">
      <div><h3>Scramble</h3><p>{legacy
        ? `Dựng từ khối đã giải: vàng trên, lục trước. ${entry.set === 'f2l' ? 'Luyện khe trước phải (FR).' : 'Mặt trước ở dưới hình.'}`
        : `Dựng từ ${getPuzzle(entry.puzzle)?.label} đã giải theo ký hiệu bên dưới.`}</p>
        <AlgText alg={setup} className="practice-moves" /></div>
      {diagramUnavailable ? <p role="status">Không có hình minh họa cho trạng thái này. Dùng scramble để dựng trên khối thật.</p>
        : <FormulaDiagram puzzle={entry.puzzle} setup={setup} colorMap={legacy ? colorMap : undefined}
          lastLayer={legacy && entry.set !== 'f2l'} label={`Trạng thái khối sau scramble ${entry.name}`}
          onError={() => setDiagramUnavailable(true)} />}
    </div>
    <div className="practice-timing">
      <p className="practice-time" aria-hidden="true">{formatPracticeTime(timer.phase === 'ready' ? 0 : running ? elapsed : timer.ms)}</p>
      {canTime && <button className="lore-action lore-primary" type="button" ref={timerButton} aria-describedby="practice-keys" onClick={toggleTimer}>{running ? 'Dừng' : 'Bắt đầu'}</button>}
      {canTime && <p id="practice-keys">Nhấn <kbd>Space</kbd> hoặc bấm nút để {running ? 'dừng' : 'bắt đầu'}.</p>}
      <p role="status">{running ? 'Đang bấm giờ.' : timer.phase === 'saved' ? `Đã lưu ${formatPracticeTime(timer.ms)}.`
        : timer.phase === 'finished' ? `${formatPracticeTime(timer.ms)} · ${timer.eligible ? 'Bạn đã giải đúng ca này?' : hintUsed.current ? 'Đã mở gợi ý, lượt này không được lưu.' : 'Thời gian phải lớn hơn 0 để lưu.'}` : ''}</p>
      {canSave && <button className="lore-action lore-primary" type="button" ref={resultButton} disabled={saving} onClick={() => void save()}>{saving ? 'Đang lưu…' : 'Xác nhận đúng và lưu'}</button>}
      {error && <p role="alert">Chưa lưu được lượt này. Hãy thử lại.</p>}
    </div>
    <div className="practice-round-actions">
      <button type="button" className="lore-action" aria-expanded={hint} aria-controls="practice-hint" disabled={locked || canSave} onClick={() => { hintUsed.current = true; setHint(!hint) }}>{hint ? 'Ẩn gợi ý' : 'Hiện gợi ý'}</button>
      <button type="button" className="lore-action" ref={nextButton} disabled={locked} onClick={next}>{canSave ? 'Bỏ lượt và sang ca tiếp' : 'Ca tiếp →'}</button>
    </div>
    <div id="practice-hint" className="practice-hint" hidden={!hint}><h3>Công thức gợi ý</h3><AlgText alg={solution} className="practice-moves" /></div>
    <dl className="practice-metrics">
      <div><dt>Best</dt><dd>{formatPracticeTime(summary?.best)}</dd></div>
      <div><dt>Avg</dt><dd>{formatPracticeTime(summary?.average)}</dd></div>
      <div><dt>Lượt đã lưu</dt><dd>{summary?.count ?? 0}</dd></div>
    </dl>
  </section>
}
