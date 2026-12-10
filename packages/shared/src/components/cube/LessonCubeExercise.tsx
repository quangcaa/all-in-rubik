import { useEffect, useRef, useState } from 'react'
import { RotateCcw, Undo2 } from 'lucide-react'
import { Button } from '../ui/button'
import { TwistyCube, type TwistyCubeHandle } from './TwistyCube'
import {
  applyLessonMove,
  createLessonCube,
  LESSON_CUBE_SETUP,
  resetLessonCube,
  undoLessonMove,
  type LessonCubeState,
} from './lesson-cube-engine'

export interface LessonCubeExerciseProps {
  onSolved?: () => void
}

export function LessonCubeExercise({ onSolved }: LessonCubeExerciseProps) {
  const [state, setState] = useState<LessonCubeState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const stateRef = useRef<LessonCubeState | null>(null)
  const notified = useRef(false)
  const cubeRef = useRef<TwistyCubeHandle>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const { cube3x3x3 } = await import('cubing/puzzles')
        const next = createLessonCube(await cube3x3x3.kpuzzle())
        if (cancelled) return
        stateRef.current = next
        setState(next)
        setError(null)
      } catch {
        if (!cancelled) setError('Không thể tải bài tập Rubik. Vui lòng thử lại.')
      }
    }
    void load()
    return () => { cancelled = true }
  }, [attempt])

  useEffect(() => {
    cubeRef.current?.jumpToEnd()
  }, [state])

  useEffect(() => {
    if (state?.solved && !error && !notified.current) {
      notified.current = true
      onSolved?.()
    }
  }, [state, error, onSolved])

  function update(action: (current: LessonCubeState) => LessonCubeState) {
    const current = stateRef.current
    if (!current) return
    try {
      const next = action(current)
      stateRef.current = next
      setState(next)
      setError(null)
    } catch {
      setError('Nước xoay không hợp lệ. Trạng thái Rubik được giữ nguyên; chưa xác nhận hoàn thành.')
    }
  }

  function reset() {
    notified.current = false
    update(resetLessonCube)
  }

  return (
    <section aria-label="Thực hành Rubik ảo" className="space-y-4 rounded-xl border border-border bg-card p-4 text-card-foreground sm:p-6">
      <div className="space-y-2">
        <h3 className="text-lg font-semibold">Thực hành: đưa Rubik về trạng thái đã giải</h3>
        <p className="text-sm text-muted-foreground">
          Khối 3×3 đã được xáo bằng <code className="font-mono">{LESSON_CUBE_SETUP}</code>. Chọn các nước xoay để giải lại khối.
          Mọi cách giải hợp lệ đều được chấp nhận.
        </p>
        <p className="text-sm text-muted-foreground">Dấu ' là xoay ngược, số 2 là xoay nửa vòng, nhìn trực diện vào mặt cần xoay.</p>
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {!state && !error && <p role="status" className="text-sm text-muted-foreground">Đang tải khối Rubik…</p>}
      {!state && error && (
        <Button type="button" variant="outline" className="min-h-11 min-w-11 motion-reduce:transition-none" onClick={() => { setError(null); setAttempt((value) => value + 1) }}>Thử tải lại</Button>
      )}

      {state && <>
        <div className="h-64 w-full overflow-hidden rounded-lg bg-muted/30 sm:h-80" aria-label="Hình khối Rubik hiện tại">
          <TwistyCube ref={cubeRef} setupAlg={LESSON_CUBE_SETUP} setupAnchor="start" alg={state.moves.join(' ')} visualization="2D" controlPanel="none" />
        </div>
        <div role="group" aria-label="Các nước xoay mặt" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {['R', 'L', 'U', 'D', 'F', 'B'].map((face) => (
            <div key={face} className="grid gap-2">
              {['', "'", '2'].map((suffix) => {
                const move = face + suffix
                return <Button key={move} type="button" variant="outline" className="min-h-11 min-w-11 font-mono motion-reduce:transition-none" aria-label={`Xoay ${move}`} onClick={() => update((current) => applyLessonMove(current, move))}>{move}</Button>
              })}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="icon-action" size="icon" className="min-h-11 min-w-11 motion-reduce:transition-none" aria-label="Hoàn tác nước cuối" title="Hoàn tác nước cuối" disabled={state.moves.length === 0} onClick={() => update(undoLessonMove)}><Undo2 aria-hidden="true" /></Button>
          <Button type="button" variant="icon-action" size="icon" className="min-h-11 min-w-11 motion-reduce:transition-none" aria-label="Bắt đầu lại bài tập" title="Bắt đầu lại bài tập" onClick={reset}><RotateCcw aria-hidden="true" /></Button>
          <span className="text-sm text-muted-foreground">{state.moves.length} nước xoay</span>
        </div>
        <div className="space-y-1 text-sm">
          <h4 className="font-medium">Lịch sử nước xoay</h4>
          <p className="max-h-32 overflow-auto break-words font-mono text-muted-foreground">{state.moves.join(' ') || 'Chưa có nước xoay.'}</p>
        </div>
        <p role="status" aria-live="polite" className="text-sm font-medium">
          {state.solved && !error ? 'Đã giải đúng khối Rubik của bài tập này!' : 'Chưa giải xong — hãy tiếp tục thử các nước xoay.'}
        </p>
      </>}
      <p className="text-xs text-muted-foreground">Kết quả chỉ xác nhận bài tập xáo R U này, không xác nhận toàn bộ bài học trong thư viện. Không dùng phím tắt toàn cục; hãy thao tác bằng các nút.</p>
    </section>
  )
}
