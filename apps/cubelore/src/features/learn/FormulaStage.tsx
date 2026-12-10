import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react'
import { FormulaDiagram, type FormulaColorMap } from '@rubik/shared/formula/FormulaDiagram'
import { FormulaPreview } from '@rubik/shared/formula/FormulaPreview'
import { formulaMoves, type FormulaState } from '@rubik/shared/formula/formulaPattern'

/** `run` is the move sequence the player executes; it defaults to the case formula `alg`. */
type StageProps = FormulaState & { label: string; lastLayer?: boolean; run?: string; colorMap?: FormulaColorMap }

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/** Pause after a turn during autoplay: long enough for the 3D animation (tempo 1.6) to finish. */
export function autoplayDelay(move: string) {
  if (reducedMotion()) return 600
  return /2'?$/.test(move) ? 1000 : 700
}

export function FormulaStage({ label, lastLayer, run, colorMap, ...state }: StageProps) {
  const sequence = run ?? state.alg
  const { steps, invalid } = useMemo(() => {
    if (!sequence) return { steps: [], invalid: false }
    try {
      return { steps: formulaMoves(sequence), invalid: false }
    } catch {
      return { steps: [], invalid: true }
    }
  }, [sequence])
  const formulaKey = `${state.setup ?? ''}|${state.alg ?? ''}|${sequence ?? ''}|${state.stickering ?? ''}`
  const [current, setCurrent] = useState({ key: formulaKey, step: 0, running: false, failed: false })
  // Reset in render, not an effect, so a new formula never paints with the previous progress.
  if (current.key !== formulaKey) setCurrent({ key: formulaKey, step: 0, running: false, failed: false })
  const { step, running, failed } = current.key === formulaKey ? current : { step: 0, running: false, failed: false }
  const total = steps.length
  const firstTick = useRef(false)

  useEffect(() => {
    if (!running) return
    if (step >= total) {
      setCurrent((value) => ({ ...value, running: false }))
      return
    }
    const delay = firstTick.current ? 0 : autoplayDelay(steps[step - 1])
    firstTick.current = false
    const timer = window.setTimeout(() => setCurrent((value) => ({ ...value, step: Math.min(total, value.step + 1) })), delay)
    return () => window.clearTimeout(timer)
  }, [running, step, total, steps])

  const goTo = (next: number) => setCurrent((value) => ({ ...value, step: Math.max(0, Math.min(total, next)), running: false, failed: false }))
  const toggleRun = () => setCurrent((value) => {
    if (value.running) return { ...value, running: false }
    firstTick.current = true
    return { ...value, step: value.step >= total ? 0 : value.step, running: true, failed: false }
  })
  const fail = () => setCurrent((value) => (value.key === formulaKey ? { ...value, running: false, failed: true } : value))

  const played = steps.slice(0, step).join(' ')
  const view = { ...state, played }
  const status = invalid
    ? 'Không đọc được công thức này'
    : failed
      ? `Bước ${step} lỗi, đã dừng. Lùi lại hoặc về đầu để thử lại`
      : step === 0
        ? `Trạng thái đầu · ${total} nước`
        : step === total
          ? `Hoàn tất ${total}/${total}`
          : `Bước ${step}/${total} · ${steps[step - 1]}`

  return (
    <div className="formula-stage" data-running={running || undefined}>
      <div className="formula-views">
        <FormulaPreview {...view} label={`${label}, khối 3D. Phím mũi tên để xoay, Home để về góc ban đầu`} />
        <FormulaDiagram {...view} lastLayer={lastLayer} colorMap={colorMap} label={`${label}, hình 2D`} onError={fail} />
      </div>
      {(total > 0 || invalid) && (
        <div className="formula-player" role="group" aria-label={`Chạy ${label}`}>
          <ol className="formula-track" aria-label="Các nước">
            {steps.map((notation, index) => (
              <li
                key={index}
                data-state={index < step - 1 ? 'done' : index === step - 1 ? (failed ? 'failed' : 'current') : 'next'}
                aria-current={index === step - 1 ? 'step' : undefined}
              >
                {notation}
              </li>
            ))}
          </ol>
          <div className="formula-player-bar">
            <div className="formula-player-buttons">
              <button type="button" onClick={() => goTo(0)} disabled={invalid || (step === 0 && !running)} aria-label="Về đầu">
                <RotateCcw aria-hidden />
              </button>
              <button type="button" onClick={() => goTo(step - 1)} disabled={invalid || step === 0} aria-label="Bước trước">
                <ChevronLeft aria-hidden />
              </button>
              <button type="button" onClick={() => goTo(step + 1)} disabled={invalid || step >= total} aria-label="Bước sau">
                <ChevronRight aria-hidden />
              </button>
              <button type="button" className="formula-player-run" onClick={toggleRun} disabled={invalid} aria-pressed={running}>
                {running ? <Pause aria-hidden /> : <Play aria-hidden />}
                {running ? 'Dừng' : step > 0 && step < total ? 'Chạy tiếp' : 'Chạy hết'}
              </button>
            </div>
            <progress max={total || 1} value={step} aria-label="Tiến trình" />
            <p className="formula-player-status" data-error={invalid || failed || undefined} aria-live="polite">
              {running ? `Đang chạy ${step}/${total}` : status}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
