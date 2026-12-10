import { useLayoutEffect, useRef } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { BEGINNER_STEPS } from '@rubik/shared/data/beginner'
import { trainerHref } from '../trainer/practice'
import { ACADEMY_LESSONS, CFOP_STARTER, FOUNDATION, isPassed, lessonById, recommendLesson, type AcademyLesson } from './curriculum'
import { useAcademy } from './academyProgress'
import { beginnerHref, catalogHref } from './learnNavigation'

const stages = [
  { title: 'Cross', goal: 'Giải bốn cạnh đáy và kiểm tra màu bên khớp với tâm.', lessons: CFOP_STARTER.slice(0, 1) },
  { title: 'F2L', goal: 'Nhận diện cặp góc–cạnh rồi chèn vào khe để giải hai tầng đầu.', lessons: CFOP_STARTER.slice(1), catalog: 'f2l' },
  { title: 'OLL', goal: 'Định hướng các mảnh để mặt trên đồng màu, chưa cần đúng vị trí.', catalog: 'oll' },
  { title: 'PLL', goal: 'Đưa các mảnh tầng cuối về đúng vị trí để hoàn tất khối.', catalog: 'pll' },
] as const

export default function AcademyRoadmapPage() {
  const academy = useAcademy()
  const { hash } = useLocation()
  const initialHash = useRef(hash)
  const scroller = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const id = initialHash.current.slice(1)
    if (!id) return
    // The browser may have processed the fragment before this lazy route mounted.
    const target = document.getElementById(id)
    if (target && scroller.current?.contains(target)) target.scrollIntoView({ block: 'start' })
  }, [])

  const progressFor = (lesson: AcademyLesson) => academy.progress.find((p) => p.lessonId === lesson.id)
  const completed = ACADEMY_LESSONS.filter((lesson) => isPassed(lesson, progressFor(lesson))).length
  const next = recommendLesson(academy.progress)

  function lessonRows(lessons: AcademyLesson[]) {
    return <ul className="lore-lesson-list">{lessons.map((lesson) => {
      const progress = progressFor(lesson)
      const status = academy.loading || academy.error ? null : isPassed(lesson, progress) ? 'Đã đạt kiểm tra' : progress?.contentVersion === lesson.version ? 'Đang học' : progress ? 'Nội dung mới, cần kiểm tra lại' : 'Chưa bắt đầu'
      return <li className="academy-roadmap-node lore-lesson-row" key={lesson.id}>
        <Link className="lore-row-link" to={`/learn/lesson/${lesson.id}`}><strong>{lesson.title}</strong><ArrowRight aria-hidden="true" /></Link>
        <p>{lesson.subtitle}</p>
        <small>{status}{status && lesson.prerequisites.length > 0 && ' · '}{lesson.prerequisites.length > 0 && <>Nên học trước: {lesson.prerequisites.map((id) => <Link className="lore-text-link" key={id} to={`/learn/lesson/${id}`}>{lessonById(id)?.title}</Link>)}</>}</small>
      </li>
    })}</ul>
  }

  return <div ref={scroller} className="page-scroll lore-scroll">
    <div className="lore-sheet lore-roadmap">
      <nav className="sc-breadcrumb" aria-label="Vị trí">
        <Link to="/">Trang chủ</Link><span aria-hidden>/</span><span aria-current="page">Lộ trình</span>
      </nav>
      <header className="lore-roadmap-head">
        <h1 className="lore-title">Lộ trình học giải</h1>
        <p>Chưa giải được khối? Bắt đầu với Beginner. Đã giải được? Chuyển sang CFOP và tập riêng từng giai đoạn.</p>
        <nav aria-label="Mục lục lộ trình" className="lore-inline-nav">
          <a href="#beginner">Beginner</a><a href="#cfop">CFOP</a><a href="#kien-thuc">Kiến thức nền</a>
        </nav>
      </header>

      <section id="beginner" className="lore-chapter" aria-labelledby="beginner-title">
        <div className="lore-chapter-intro">
          <h2 id="beginner-title">Beginner</h2>
          <p>Giải lần lượt từng tầng. Mỗi bước có mục tiêu, minh họa và công thức để bạn đối chiếu với khối đang cầm.</p>
          <Link className="lore-action lore-primary" to={beginnerHref(BEGINNER_STEPS[0].id)}>Bắt đầu giải <ArrowRight aria-hidden="true" /></Link>
        </div>
        <ol className="lore-beginner-list">{BEGINNER_STEPS.map((step) => <li key={step.id}>
          <Link className="lore-row-link" to={beginnerHref(step.id)}><span className="lore-number" aria-hidden="true">{String(step.step).padStart(2, '0')}</span><strong>{step.title}</strong><ArrowRight aria-hidden="true" /></Link>
        </li>)}</ol>
      </section>

      <section id="cfop" className="lore-chapter" aria-labelledby="cfop-title">
        <div className="lore-chapter-intro">
          <h2 id="cfop-title">CFOP</h2>
          <p>Cross và F2L có bài học kèm kiểm tra kiến thức. OLL và PLL hiện có danh mục công thức, chưa có bài học riêng.</p>
          <Link className="lore-action" to="/learn/methods">So sánh phương pháp <ArrowRight aria-hidden="true" /></Link>
        </div>
        <ol className="lore-stages">{stages.map((stage, index) => <li className="lore-stage" key={stage.title}>
          <span className="lore-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
          <div><h3>{stage.title}</h3><p>{stage.goal}</p>
            {'lessons' in stage && lessonRows(stage.lessons)}
            {'catalog' in stage && <div className="lore-inline-nav">
              <Link to={catalogHref('3x3', stage.catalog)}>Tra công thức {stage.title}</Link>
              <Link to={trainerHref(stage.catalog)}>Luyện bộ {stage.title}</Link>
            </div>}
          </div>
        </li>)}</ol>
      </section>

      <section id="kien-thuc" className="lore-chapter" aria-labelledby="foundation-title">
        <div className="lore-chapter-intro">
          <h2 id="foundation-title">Kiến thức nền</h2>
          <p>Đọc ký hiệu, phân biệt cạnh và góc, hiểu phần cần giữ nguyên sau mỗi chuỗi xoay.</p>
          <Link className="lore-action" to="/learn/notation">Thử ký hiệu 3D <ArrowRight aria-hidden="true" /></Link>
          <div className="lore-study-progress">
            {academy.loading ? <p role="status">Đang tải tiến độ…</p> : academy.error ? <div role="alert"><p>{academy.error}</p><button className="lore-action" onClick={academy.retry} type="button">Thử lại</button></div> : <>
              <p><strong>{completed}/{ACADEMY_LESSONS.length}</strong> bài đạt kiểm tra kiến thức, lưu trên thiết bị này.</p>
              {next && <Link className="lore-action" to={`/learn/lesson/${next.id}`}>Bài tiếp theo <ArrowRight aria-hidden="true" /></Link>}
            </>}
          </div>
        </div>
        {lessonRows(FOUNDATION)}
      </section>
    </div>
  </div>
}
