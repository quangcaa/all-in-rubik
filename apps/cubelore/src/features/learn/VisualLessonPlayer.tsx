import { useCallback, useMemo, useRef, useState } from 'react'
import { TwistyCube, type CubeTimeline, type TwistyCubeHandle } from '@rubik/shared/components/cube/TwistyCube'
import { Button } from '@rubik/shared/components/ui/button'
import { focusMask, milestoneSetup, type VisualLesson } from './visualLessons'

export function VisualLessonPlayer({ lesson }: { lesson: VisualLesson }) {
  return <VisualSequence key={lesson.id} lesson={lesson} />
}

function VisualSequence({ lesson }: { lesson: VisualLesson }) {
  const [index, setIndex] = useState(0)
  const [reset, setReset] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [fullColors, setFullColors] = useState(false)
  return <section className="learn-surface visual-lesson" aria-label={`Minh họa từng bước: ${lesson.title}`}>
    <div className="visual-heading"><div className="eyebrow">3D · từng bước · không chấm thành thạo</div><h2>{lesson.title}</h2><p>{lesson.grip}</p></div>
    <VisualSegment key={`${index}:${reset}`} lesson={lesson} index={index} speed={speed} fullColors={fullColors} />
    <div className="visual-controls">
      <Button variant="outline" disabled={index === 0} onClick={() => setIndex(index - 1)}>← Bước trước</Button>
      <Button variant="outline" disabled={index === lesson.steps.length - 1} onClick={() => setIndex(index + 1)}>Bước tiếp →</Button>
      <Button variant="ghost" onClick={() => { setIndex(0); setReset(reset + 1) }}>Reset case</Button>
      <label>Tốc độ <select aria-label="Animation speed" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>{[0.5, 1, 1.5, 2].map((s) => <option key={s} value={s}>{s}×</option>)}</select></label>
      <label className="visual-color-toggle"><input type="checkbox" checked={fullColors} onChange={(e) => setFullColors(e.target.checked)} />Hiện đầy đủ màu</label>
    </div>
    <p className="academy-caption">Kéo cube để đổi camera, không đổi grip. Chọn bước sẽ dừng và nạp snapshot đầu bước (setup + các đoạn trước), không tự phát. Màu mờ là viên ngoài vùng chú ý, không phải sticker bị mất.</p>
  </section>
}

function VisualSegment({ lesson, index, speed, fullColors }: { lesson: VisualLesson; index: number; speed: number; fullColors: boolean }) {
  const cube = useRef<TwistyCubeHandle>(null)
  const [timeline, setTimeline] = useState<CubeTimeline>({ playing: false, atStart: true, atEnd: false })
  const current = lesson.steps[index]
  const mask = useMemo(() => focusMask(current.pieces), [current.pieces])
  const onTimeline = useCallback((value: CubeTimeline) => setTimeline(value), [])
  const phase = !current.action ? 'Quan sát · không có nước xoay' : timeline.atEnd ? 'Sau đoạn · đã tới cuối timeline' : timeline.atStart ? 'Trước đoạn' : timeline.playing ? 'Đang xoay · chưa kết luận kết quả' : 'Tạm dừng giữa đoạn · chưa kết luận kết quả'
  function play() {
    if (timeline.atEnd) cube.current?.jumpToStart()
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) cube.current?.jumpToEnd()
    else cube.current?.play()
  }
  return <div className="visual-stage">
    <div className="visual-cube-column">
      <div className="visual-cube"><TwistyCube ref={cube} alg={current.action} setupAlg={milestoneSetup(lesson, index)} setupAnchor="start" initialTimestamp="start" visualization="3D" tempoScale={speed} stickeringMask={fullColors ? undefined : mask} onTimelineChange={onTimeline} /></div>
      <div className="visual-controls">
        <Button disabled={!current.action} onClick={play}>Play</Button>
        <Button variant="outline" disabled={!current.action} onClick={() => cube.current?.pause()}>Pause</Button>
        <Button variant="ghost" onClick={() => { cube.current?.pause(); cube.current?.jumpToStart() }}>Về đầu đoạn</Button>
      </div>
      <p className="academy-caption" role="status">{phase}</p>
    </div>
    <div className="visual-explanation">
      <div className="eyebrow">Bước {index + 1} / {lesson.steps.length}</div><h3>{current.title}</h3>
      <dl>{([
        ['Trước bước', current.before], ['Nhìn vào đâu', current.focus], ['Thao tác', current.action || 'Không xoay; kéo camera để quan sát.'], ['Vì sao', current.reason],
        [timeline.atEnd || !current.action ? 'Kết quả tại cuối đoạn' : 'Kết quả mong đợi · chưa xác nhận', current.expected],
      ] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <p className="academy-caption">Các cam kết bảo toàn chỉ áp dụng tại ranh giới được ghi rõ; trạng thái giữa nước xoay không phải kết quả cuối. Không xác minh thao tác trên cube thật.</p>
    </div>
  </div>
}
