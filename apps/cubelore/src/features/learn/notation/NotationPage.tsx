import { useRef, useState } from 'react'
import { TwistyCube, type TwistyCubeHandle } from '@rubik/shared/components/cube/TwistyCube'
import { Button } from '@rubik/shared/components/ui/button'
import { LearnNav } from '../LearnNav'

const BASIC = ['U', "U'", 'U2', 'D', "D'", 'D2', 'L', "L'", 'L2', 'R', "R'", 'R2', 'F', "F'", 'F2', 'B', "B'", 'B2']
const WIDE = ['u', "u'", 'd', "d'", 'l', "l'", 'r', "r'", 'f', "f'", 'b', "b'"]
const SLICE = ['M', "M'", 'M2', 'E', "E'", 'E2', 'S', "S'", 'S2']
const ROTATION = ['x', "x'", 'x2', 'y', "y'", 'y2', 'z', "z'", 'z2']

const SECTIONS: { title: string; moves: string[]; note: string }[] = [
  { title: 'Xoay một mặt', moves: BASIC, note: 'Chữ in hoa đứng riêng chỉ một lượt xoay mặt đó 90° theo chiều kim đồng hồ khi nhìn thẳng vào mặt.' },
  { title: 'Xoay hai lớp', moves: WIDE, note: 'Chữ thường chỉ lượt xoay mặt ngoài cùng với lớp giữa kế bên theo cùng chiều.' },
  { title: 'Xoay lớp giữa', moves: SLICE, note: 'M nằm giữa L và R (cùng chiều với L), E nằm giữa U và D (cùng chiều với D), S nằm giữa F và B (cùng chiều với F).' },
  { title: 'Xoay cả khối', moves: ROTATION, note: 'Đổi hướng cầm khối Rubik mà không thay đổi vị trí tương đối giữa các mảnh.' },
]

export default function NotationPage() {
  const ref = useRef<TwistyCubeHandle>(null)
  const [moves, setMoves] = useState<string[]>([])
  const [baseAlg, setBaseAlg] = useState('')
  const [resetKey, setResetKey] = useState(0)
  const apply = (m: string) => {
    ref.current?.addMove(m)
    setMoves((prev) => [...prev, m])
  }
  const rebuild = (next: string[]) => {
    setMoves(next)
    setBaseAlg(next.join(' '))
    setResetKey((k) => k + 1)
  }

  return (
    <div className="learn-page">
      <LearnNav />
      <header className="learn-header flex flex-col gap-2">
        <div className="eyebrow">Kiến thức nền</div>
        <h1 className="learn-title">Ký hiệu Rubik</h1>
        <p className="learn-description">
          Chọn một nước để xem khối xoay. Dấu nháy (<span className="font-mono">&apos;</span>) là ngược chiều kim đồng hồ; số 2 là xoay nửa vòng.
        </p>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section className="learn-surface flex min-w-0 flex-col gap-4 p-5 lg:sticky lg:top-6" aria-label="Khối Rubik tương tác">
          <div className="aspect-square overflow-hidden rounded-lg bg-muted/40">
            <TwistyCube key={resetKey} ref={ref} alg={baseAlg} background="none" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => rebuild(moves.slice(0, -1))} disabled={!moves.length}>Hoàn tác</Button>
            <Button variant="ghost" size="sm" onClick={() => rebuild([])}>Đặt lại</Button>
            <span className="ml-auto text-xs text-muted-foreground">{moves.length} nước</span>
          </div>
          <code className="max-h-32 min-h-12 overflow-auto whitespace-normal break-words rounded-lg bg-muted p-3 text-sm" aria-live="polite" aria-label="Chuỗi nước xoay">
            {moves.join(' ') || '—'}
          </code>
        </section>
        <div className="flex flex-col gap-4">
          {SECTIONS.map((section) => (
            <section key={section.title} className="learn-surface p-5 sm:p-6">
              <h2 className="text-base font-semibold">{section.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{section.note}</p>
              <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {section.moves.map((m) => <Button key={m} variant="outline" size="sm" onClick={() => apply(m)} aria-label={`Xoay ${m}`}><code>{m}</code></Button>)}
              </div>
            </section>
          ))}
        </div>
      </div>
      <section className="learn-surface mt-6 flex flex-col gap-3 p-5 text-sm leading-relaxed text-muted-foreground sm:p-6">
        <h2 className="text-base font-semibold text-foreground">Cách cầm và quy ước</h2>
        <p><strong>U</strong> là mặt trên, <strong>D</strong> là mặt dưới, <strong>L</strong> là mặt trái, <strong>R</strong> là mặt phải, <strong>F</strong> là mặt trước và <strong>B</strong> là mặt sau.</p>
        <p>Luôn nhìn thẳng vào mặt đang xoay để xác định chiều kim đồng hồ. Trong các bài học, mặc định cầm khối với <strong>mặt trắng ở dưới</strong> và <strong>mặt vàng ở trên</strong>.</p>
        <p>Ví dụ: <span className="font-mono">R U R&apos; U&apos;</span> là xoay mặt phải rồi mặt trên theo chiều kim đồng hồ, sau đó xoay mặt phải rồi mặt trên theo chiều ngược lại.</p>
      </section>
    </div>
  )
}
