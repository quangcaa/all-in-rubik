import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Button } from '../../../components/ui/button'
import { BEGINNER_DEMO_GRIP, BEGINNER_STEPS } from '../../../data/beginner'
import { FormulaDiagram } from '../FormulaDiagram'
import { FormulaPreview } from '../FormulaPreview'
import { LearnNav } from '../LearnNav'
import { beginnerStepId } from '../learnNavigation'
import { AlgText } from '../shared'

const CONDITIONS: Record<string, string[]> = {
  'cross-front-half-turn': ['Cánh daisy ở UF: trắng hướng U, màu bên khớp tâm F và DF chưa đúng. Quay F2 một lần; kiểm tra DF trước khi chọn cánh tiếp theo.'],
  'corner-right-trigger': ['Cross trắng đúng. Đặt nhà của góc ở DFR và góc ở UFR. Lặp trọn trigger (tối đa 5 lần) đến khi DFR khớp cả ba màu.', 'Nếu góc nằm sai hoặc xoắn ở D, đặt slot sai ở DFR và chạy một trigger để đưa góc lên U; nhận diện lại trước khi chèn.'],
  'middle-right': ['Tầng một đúng. Cạnh UF không có vàng; sticker trước khớp tâm F, sticker trên khớp tâm R. Chạy một chuỗi rồi kiểm tra FR.', 'Nếu không còn cạnh phù hợp trên U, dùng công thức phải với slot sai ở FR để đẩy cạnh cần tìm lên U, rồi nhận diện lại.'],
  'middle-left': ['Tầng một đúng. Cạnh UF không có vàng; sticker trước khớp tâm F, sticker trên khớp tâm L. Chạy một chuỗi rồi kiểm tra FL.'],
  'yellow-line': ['Hai tầng dưới đúng. Chỉ nhìn cạnh vàng hướng U, bỏ qua góc.', 'Line: đặt hai cạnh vàng ở UL và UR. Chữ L: đặt ở UB và UL. Dot: chọn F bất kỳ cho lần đầu.', 'Sau mỗi chuỗi, nhận diện lại và chỉnh U theo đúng hình; chữ L có thể cần hai lần. Dừng khi đủ bốn cạnh vàng hướng U.'],
  'edge-cycle-back': ['Hai tầng dưới đúng, đã có Cross vàng. Thử cả bốn vị trí U; nếu bốn cạnh khớp tâm bên thì dừng.', 'Nếu đúng một cạnh khớp, xoay cả cube quanh trục đứng để đặt cạnh đó ở UB. Chuỗi chuyển UF → UR → UL → UF; kiểm tra lại sau mỗi lần và lặp lần hai nếu cần.', 'Nếu không vị trí U nào cho một hoặc bốn cạnh đúng, chạy một lần với F bất kỳ rồi thử các vị trí U và nhận diện lại. M quay cùng chiều L.'],
  'corner-cycle-ufr': ['Hai tầng dưới và bốn cạnh U đã đúng. So ba màu để tìm góc đúng nhà, không xét hướng vàng.', 'Nếu có một góc đúng nhà, xoay cả cube quanh trục đứng (không xoay riêng U) để đặt ở UFR, không phải UBR. Nếu không có, chạy một lần với F bất kỳ rồi nhận diện lại.', 'Kiểm tra sau mỗi chuỗi; giữ grip để lặp nếu cần. Chuỗi có thể xoắn góc: dừng khi bốn góc đúng nhà rồi mới chỉnh hướng.'],
  'corner-twist-pair': ['Chỉ áp nguyên chuỗi mẫu khi mọi viên đúng nhà, vàng ở UFR hướng F và vàng ở UBR hướng B; hai góc U còn lại đã hướng đúng.', "Với case khác, giữ F cố định. Dùng U để đưa góc cần xoắn vào UFR, rồi lặp trọn R' D' R D 2 hoặc 4 lần tới khi vàng hướng U. Luôn làm đủ D cuối.", 'Không xoay cả cube hay sửa hai tầng dưới đang tạm xáo trộn. Chỉ dùng U để đưa góc chưa đúng tiếp theo vào UFR. Khi các góc vàng đã hướng U, chỉnh U để khớp màu bên và kiểm tra đủ sáu mặt.'],
}

export default function BeginnerPage() {
  const { search, hash } = useLocation()
  const id = beginnerStepId(search, hash)
  const step = BEGINNER_STEPS.find((entry) => entry.id === id) ?? BEGINNER_STEPS[0]
  return (
    <div className="learn-page formula-page" lang="vi">
      <LearnNav />
      <BeginnerStep key={step.id} step={step} />
    </div>
  )
}

function BeginnerStep({ step }: { step: typeof BEGINNER_STEPS[number] }) {
  const [preview, setPreview] = useState<string | null>(null)
  return (
    <section id={step.id} className="grid min-w-0 scroll-mt-4 gap-4" aria-labelledby="beginner-step-title">
      <header className="formula-heading">
        <div className="formula-title"><h1 id="beginner-step-title">{step.step}. {step.title}</h1></div>
        <p className="formula-meta">Trắng ở D · Vàng ở U</p>
      </header>
      <div className="formula-beginner">
        {step.algs.map((entry) => {
          const setup = `${BEGINNER_DEMO_GRIP} ${entry.demo.setupAlg}`
          const expanded = preview === entry.id
          const previewId = `formula-preview-${entry.id}`
          return (
            <article key={entry.id} className="learn-surface min-w-0">
              <div className="formula-recognition">
                <FormulaDiagram setup={setup} label={`Trạng thái mẫu: ${entry.name}`} />
                <div className="formula-variant-body">
                  <h2 className="text-sm font-semibold">{entry.name}</h2>
                  <AlgText alg={entry.alg} className="formula-sequence" />
                  <div className="formula-actions">
                    <Button type="button" variant="ghost" className="min-h-11" aria-label={`${expanded ? 'Ẩn' : 'Xem'} 3D: ${entry.name}`} aria-expanded={expanded} aria-controls={expanded ? previewId : undefined} onClick={() => setPreview(expanded ? null : entry.id)}>{expanded ? 'Ẩn 3D' : 'Xem 3D'}</Button>
                  </div>
                </div>
              </div>
              {expanded && <FormulaPreview id={previewId} setup={setup} label={`Khối 3D: ${entry.name}`} />}
              <ul className="formula-conditions">
                {CONDITIONS[entry.id].map((text) => <li key={text}>{text}</li>)}
              </ul>
            </article>
          )
        })}
      </div>
    </section>
  )
}
