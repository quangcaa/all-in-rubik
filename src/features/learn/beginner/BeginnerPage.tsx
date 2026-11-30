import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { TwistyCube, type TwistyCubeHandle } from '../../../components/cube/TwistyCube'
import { PlayIcon, RewindIcon } from '../../../components/layout/icons'
import { NavbarDropdown } from '../../../components/NavbarDropdown'
import { Button } from '../../../components/ui/button'
import { BEGINNER_COVERAGE, BEGINNER_DEMO_GRIP, BEGINNER_STEPS, type BeginnerAlg } from '../../../data/beginner'
import { LearnNav } from '../LearnNav'
import { AlgText } from '../shared'

const shortTitle = (title: string) => title.replace(/\s*\(.*\)$/, '')

export default function BeginnerPage() {
  const ref = useRef<TwistyCubeHandle>(null)
  const [selected, setSelected] = useState<BeginnerAlg>(BEGINNER_STEPS[0].algs[0])
  const [tempo, setTempo] = useState(1)
  const show = (example: BeginnerAlg) => {
    ref.current?.pause()
    ref.current?.jumpToStart()
    setSelected(example)
  }

  return (
    <div className="learn-page">
      <LearnNav />
      <header className="learn-header flex flex-col gap-2">
        <div className="eyebrow">Beginner method</div>
        <h1 className="learn-title">Layer by Layer — 7 steps</h1>
        <p className="learn-description">Trắng ở D, vàng ở U. Đọc điều kiện và grip trước khi xoay; sau mỗi chuỗi kiểm tra mục tiêu và phần cần giữ.</p>
        <div className="academy-notice">
          <p>{BEGINNER_COVERAGE}</p>
          <p className="mt-2">Thứ tự mới: Cross trắng → góc trắng → tầng hai → Cross vàng → vị trí cạnh vàng → vị trí góc vàng → hướng góc vàng. Giữ nguyên các liên kết bước cũ; bước hướng góc nay ở cuối vì chu trình vị trí góc có thể xoắn góc.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button asChild variant="outline" className="min-h-11"><Link to="/learn/roadmap">Foundation</Link></Button>
            <Button asChild variant="outline" className="min-h-11"><Link to="/learn/notation">Ký hiệu / Notation</Link></Button>
          </div>
        </div>
        <nav className="mt-3 flex gap-2 overflow-x-auto pb-1 lg:hidden" aria-label="Lesson steps">
          {BEGINNER_STEPS.map((s) => <Button key={s.id} variant="outline" className="min-h-11" asChild><a href={`#${s.id}`}>{s.step}. {shortTitle(s.title)}</a></Button>)}
        </nav>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="learn-surface flex flex-col gap-4 p-5 lg:sticky lg:top-6" aria-label="Lesson player">
          <div className="aspect-square overflow-hidden rounded-lg bg-muted/40">
            <TwistyCube key={selected.id} ref={ref} alg={selected.alg} setupAlg={`${BEGINNER_DEMO_GRIP} ${selected.demo.setupAlg}`} setupAnchor={selected.demo.setupAnchor} tempoScale={tempo} background="none" />
          </div>
          <div className="flex flex-wrap items-center gap-2 [&_button[role=combobox]]:min-h-11">
            <Button className="min-h-11" onClick={() => ref.current?.play()}><PlayIcon data-icon="inline-start" />Play</Button>
            <Button variant="ghost" className="min-h-11" onClick={() => { ref.current?.pause(); ref.current?.jumpToStart() }}><RewindIcon data-icon="inline-start" />Reset case</Button>
            <NavbarDropdown label="Animation speed" value={String(tempo)} onChange={(value) => setTempo(Number(value))}
              options={[0.5, 1, 1.5, 2].map((value) => ({ value: String(value), label: `${value}×` }))} />
          </div>
          <div className="flex flex-col gap-2 rounded-lg bg-muted p-3" aria-live="polite">
            <p className="text-sm font-medium">{selected.name}</p>
            <p className="text-xs leading-relaxed text-muted-foreground">{selected.demo.note} Chọn ví dụ để xem trạng thái ban đầu, sau đó nhấn Play.</p>
            <p className="text-xs leading-relaxed text-muted-foreground">Grip: {selected.grip}</p>
            <AlgText alg={selected.alg} className="break-words text-sm" />
          </div>
          <nav className="hidden lg:block" aria-label="Lesson steps">
            <h2 className="eyebrow mb-2 px-3">Steps</h2>
            <div className="flex flex-col gap-1">
              {BEGINNER_STEPS.map((s) => <a key={s.id} href={`#${s.id}`} className="learn-group flex min-h-11 items-center gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">{s.step}</span>
                <span className="truncate">{shortTitle(s.title)}</span>
              </a>)}
            </div>
          </nav>
        </aside>
        <div className="flex min-w-0 flex-col gap-5">
          {BEGINNER_STEPS.map((step) => (
            <section key={step.id} id={step.id} className="learn-surface flex scroll-mt-6 flex-col gap-4 p-5 sm:p-7">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground">{step.step}</span>
                <div>
                  <h2 className="text-lg font-semibold tracking-tight">{step.title}</h2>
                  <p className="mt-1 text-sm text-primary">Goal: {step.goal}</p>
                </div>
              </div>
              <p className="text-sm leading-7 text-muted-foreground">{step.description}</p>
              <ul className="flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed text-muted-foreground">
                {step.points.map((p) => <li key={p}>{p}</li>)}
              </ul>
              <div className="flex flex-col gap-3">
                <h3 className="eyebrow">Ví dụ có điều kiện</h3>
                {step.algs.map((a) => <div key={a.id} className="flex flex-wrap items-start gap-3 rounded-lg border border-border p-4">
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <h4 className="text-sm font-medium">{a.name}</h4>
                    <AlgText alg={a.alg} className="break-words text-sm" />
                    <p className="text-xs leading-relaxed text-muted-foreground">{a.when}</p>
                    <dl className="text-xs leading-relaxed text-muted-foreground">
                      {([
                        ['Grip', a.grip], ['Tiền điều kiện', a.precondition], ['Mục tiêu', a.target],
                        ['Bảo toàn', a.preservation], ['Nhận diện / dừng', a.stop],
                      ] as const).map(([label, text]) => <div key={label} className="mt-2"><dt className="font-medium text-foreground">{label}</dt><dd>{text}</dd></div>)}
                    </dl>
                    <p className="text-xs text-muted-foreground">{a.evidence === 'fixed-fixture' ? 'Đã kiểm tra fixture mẫu độc lập; không suy ra bao phủ mọi case.' : 'Chỉ minh họa; chưa có bằng chứng độc lập cho thuật toán này.'}</p>
                  </div>
                  <Button variant="outline" className="min-h-11" onClick={() => show(a)} aria-pressed={selected.id === a.id} aria-label={`Show case ${a.name} in 3D`}><PlayIcon data-icon="inline-start" />Xem case 3D</Button>
                </div>)}
              </div>
              {step.tips && <ul className="flex flex-col gap-2 border-l-2 border-primary/40 pl-4 text-xs leading-relaxed text-muted-foreground">
                {step.tips.map((t) => <li key={t}>{t}</li>)}
              </ul>}
            </section>
          ))}
        </div>
      </div>
      <footer className="learn-surface mt-6 flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <p className="text-sm text-muted-foreground">Đã tự giải được và hiểu phần cần bảo toàn? Khám phá CFOP khi sẵn sàng; tài liệu này không cam kết thời gian giải.</p>
        <div className="flex flex-wrap gap-2">
          <Button asChild className="min-h-11"><Link to="/learn/f2l">Learn F2L</Link></Button>
          <Button asChild variant="outline" className="min-h-11"><Link to="/learn/oll">Browse OLL</Link></Button>
        </div>
      </footer>
    </div>
  )
}
