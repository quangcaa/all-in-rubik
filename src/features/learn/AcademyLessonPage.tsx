import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/button'
import { LessonCubeExercise } from '../../components/cube/LessonCubeExercise'
import type { AcademyAssessment } from '../../lib/types'
import { ACADEMY_GROUPS, ACADEMY_LESSONS, CONTENT_SOURCES, isPassed, lessonById, lessonGroup } from './curriculum'
import { assessLesson, saveLessonDraft, useAcademy } from './academyProgress'
import { LearnNav } from './LearnNav'

export default function AcademyLessonPage() {
  const { lessonId = '' } = useParams()
  return <LessonContent key={lessonId} lessonId={lessonId} />
}

function LessonContent({ lessonId }: { lessonId: string }) {
  const lesson = lessonById(lessonId)
  const academy = useAcademy()
  const progress = academy.progress.find((p) => p.lessonId === lesson?.id && p.contentVersion === lesson?.version)
  const [editedAnswers, setAnswers] = useState<Record<string, number>>()
  const answers = editedAnswers ?? progress?.answers ?? {}
  const [submittedResult, setResult] = useState<AcademyAssessment>()
  const latest = academy.assessments.filter((a) => a.lessonId === lesson?.id && a.contentVersion === lesson?.version).sort((a, b) => b.createdAt - a.createdAt)[0]
  const result = submittedResult ?? (editedAnswers === undefined && latest && JSON.stringify(latest.answers) === JSON.stringify(progress?.answers) ? latest : undefined)
  const [busy, setBusy] = useState(false)
  const [writeError, setWriteError] = useState('')
  const [savedOverride, setSaved] = useState<boolean>()
  const saved = savedOverride ?? !!progress

  if (!lesson) return <div className="learn-page"><LearnNav /><h1 className="learn-title my-8">Không tìm thấy bài học</h1><Link to="/learn/roadmap">Trở về lộ trình →</Link></div>
  if (academy.loading || academy.error) return <div className="learn-page"><LearnNav /><div className="academy-notice" role={academy.error ? 'alert' : 'status'}>{academy.error || 'Đang tải bài học và tiến độ…'}{academy.error && <Button onClick={academy.retry} variant="outline">Thử lại</Button>}</div></div>
  const group = lessonGroup(lesson.id)!
  const next = ACADEMY_LESSONS[ACADEMY_LESSONS.indexOf(lesson) + 1]
  const prerequisites = lesson.prerequisites.map((id) => lessonById(id)!).filter(Boolean)
  const unmet = prerequisites.filter((l) => !isPassed(l, academy.progress.find((p) => p.lessonId === l.id)))
  async function persist(nextAnswers: Record<string, number>, submit = false) {
    if (!lesson) return
    setBusy(true)
    setSaved(false)
    setWriteError('')
    try {
      if (submit) {
        const value = await assessLesson(lesson, nextAnswers)
        setResult(value.assessment)
      } else {
        await saveLessonDraft(lesson, nextAnswers)
      }
      setSaved(true)
    } catch {
      setWriteError('Chưa lưu được dữ liệu. Câu trả lời vẫn ở màn hình này; hãy thử lưu lại trước khi rời bài.')
    } finally { setBusy(false) }
  }

  return <div className="learn-page">
    <LearnNav />
    <header className="learn-header"><div className="eyebrow">{group.label} · Bài {group.lessons.indexOf(lesson) + 1} / {group.lessons.length}</div><h1 className="learn-title mt-3">{lesson.title}</h1><p className="learn-description mt-3">{lesson.subtitle}</p></header>
    <div className="academy-lesson-layout">
      <aside className="academy-lesson-sidebar">{ACADEMY_GROUPS.map((section) => <section key={section.id}><h2 className="eyebrow mt-4">Nội dung {section.label}</h2><ol className="mt-4 space-y-2">{section.lessons.map((l, i) => <li key={l.id}><Link aria-current={l.id === lesson.id ? 'page' : undefined} to={`/learn/lesson/${l.id}`} className="academy-lesson-link"><span className="metric">0{i + 1}</span>{l.title}</Link></li>)}</ol></section>)}<p className="academy-caption mt-5">Bạn được đọc mọi bài. Tiên quyết chỉ giúp chọn thứ tự học phù hợp.</p><Link className="academy-text-link" to="/learn/roadmap">Xem lộ trình →</Link></aside>
      <article className="academy-prose">
        <section className="learn-surface p-6"><h2>Mục tiêu bài học</h2><ul>{lesson.objectives.map((s) => <li key={s}>{s}</li>)}</ul><p className="academy-caption">Tiên quyết khuyến nghị: {prerequisites.length ? prerequisites.map((l, i) => <span key={l.id}>{i > 0 && ' · '}<Link className="academy-text-link" to={`/learn/lesson/${l.id}`}>{l.title}</Link></span>) : 'Không có'}</p>{unmet.length > 0 && <p className="academy-caption">Bạn chưa đạt kiểm tra tiên quyết. Vẫn có thể đọc và làm bài này tự do.</p>}</section>
        {lesson.sections.map((s) => <section key={s.title}><h2>{s.title}</h2><p>{s.text}</p></section>)}
        <section><h2>Thử từng bước</h2><ol>{lesson.steps.map((s) => <li key={s}>{s}</li>)}</ol><Link to="/learn/notation" className="academy-text-link">Mở minh họa ký hiệu 3D →</Link></section>
        {lesson.practice && <section className="learn-surface p-5"><h2>Thực hành cube ảo · tùy chọn</h2><p>Bài tập trạng thái nhỏ để thử thao tác. Kết quả ở đây độc lập với điểm kiểm tra lý thuyết bên dưới.</p><LessonCubeExercise /></section>}
        <section><h2>Lỗi thường gặp</h2><ul>{lesson.mistakes.map((s) => <li key={s}>{s}</li>)}</ul></section>
        <section className="learn-surface p-6" aria-labelledby="knowledge-check"><div className="eyebrow">Kiểm tra kiến thức · v{lesson.version}</div><h2 id="knowledge-check">Bạn đã hiểu nguyên lý?</h2><p>Đúng tất cả câu để đạt kiểm tra. Đây không phải chứng nhận thành thạo hay tốc độ giải.</p>
          <form onSubmit={(e) => { e.preventDefault(); void persist(answers, true) }}>
            {lesson.questions.map((q, index) => <fieldset key={q.id} className="academy-question" disabled={busy}><legend>{index + 1}. {q.prompt}</legend>{q.options.map((option, optionIndex) => <label key={option} className="academy-answer"><input type="radio" name={q.id} checked={answers[q.id] === optionIndex} onChange={() => { const value = { ...answers, [q.id]: optionIndex }; setAnswers(value); setResult(undefined); void persist(value) }} />{option}</label>)}{result && <p className="academy-caption">{result.answers[q.id] === q.correct ? 'Đúng. ' : 'Chưa đúng. '}{q.explanation}</p>}</fieldset>)}
            <div className="flex flex-wrap items-center gap-3"><Button type="submit" disabled={busy || lesson.questions.some((q) => answers[q.id] === undefined)}>{busy ? 'Đang lưu…' : 'Nộp kiểm tra'}</Button><span className="academy-caption" role="status">{saved ? 'Đã lưu trên thiết bị' : 'Chưa lưu thay đổi'}</span></div>
          </form>
          {writeError && <div role="alert" className="academy-notice"><p>{writeError}</p><Button variant="outline" disabled={busy} onClick={() => void persist(answers)}>Thử lưu lại</Button></div>}
          {result && <div className="academy-notice" role="status"><strong>{result.passed ? 'Đã đạt kiểm tra kiến thức' : 'Chưa đạt — hãy xem giải thích và thử lại'} · {result.score}/{result.total}</strong><p>Kết quả và câu trả lời đã lưu. Bạn có thể học lại bất cứ lúc nào.</p></div>}
        </section>
        <section><h2>Ghi nhớ</h2><p>{lesson.summary}</p><div className="flex flex-wrap gap-3">{next ? <Button asChild><Link to={`/learn/lesson/${next.id}`}>Bài tiếp: {next.title} →</Link></Button> : <Button asChild><Link to="/learn/methods">Cuối nhóm · xem hướng đi tiếp →</Link></Button>}<Button asChild variant="outline"><Link to="/learn">Về Academy</Link></Button></div></section>
        <footer className="academy-caption border-t border-border pt-5">Nội dung biên soạn cho {group.label}, không nhập dataset bên ngoài. Nguồn đối chiếu khái niệm: <ul>{CONTENT_SOURCES.map((source) => <li key={source.href}><a className="academy-text-link" href={source.href} target="_blank" rel="noreferrer">{source.label}</a></li>)}</ul></footer>
      </article>
    </div>
  </div>
}
