import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/button'
import { ACADEMY_LESSONS, isPassed, lessonById, lessonGroup } from './curriculum'
import { useAcademy } from './academyProgress'
import { LearnNav } from './LearnNav'

export default function AcademyRoadmapPage() {
  const academy = useAcademy()
  return <div className="learn-page"><LearnNav /><header className="learn-header"><div className="eyebrow">Knowledge graph · 3×3</div><h1 className="learn-title mt-3">Hiểu trước. Nhanh sau.</h1><p className="learn-description mt-3">Kiến thức nền dùng chung cho mọi phương pháp. Các mối nối dưới đây là khuyến nghị — bạn luôn được đọc tự do.</p></header>
    {academy.loading ? <p role="status">Đang tải tiến độ…</p> : academy.error ? <div role="alert" className="academy-notice">{academy.error}<Button onClick={academy.retry}>Thử lại</Button></div> : <ol className="academy-roadmap">{ACADEMY_LESSONS.map((lesson, i) => {
      const progress = academy.progress.find((p) => p.lessonId === lesson.id)
      const status = isPassed(lesson, progress) ? 'Đạt kiểm tra kiến thức' : progress?.contentVersion === lesson.version ? 'Đang học' : progress ? 'Nội dung mới — cần kiểm tra lại' : 'Chưa bắt đầu'
      return <li className="academy-roadmap-node" key={lesson.id}><span className="academy-step-number">0{i + 1}</span><div><div className="eyebrow">{lessonGroup(lesson.id)?.label} · {status}</div><h2 className="text-xl font-semibold mt-2"><Link to={`/learn/lesson/${lesson.id}`}>{lesson.title} →</Link></h2><p className="learn-description mt-2">{lesson.subtitle}</p><p className="academy-caption mt-3">Tiên quyết: {lesson.prerequisites.length ? lesson.prerequisites.map((id) => <Link className="academy-text-link mr-3" key={id} to={`/learn/lesson/${id}`}>{lessonById(id)?.title}</Link>) : 'Không có'}</p><p className="academy-caption mt-2">Kỹ năng: {lesson.skillIds.join(' · ')}</p></div></li>
    })}</ol>}
    <section className="academy-section"><div className="eyebrow">Sau Foundation</div><h2 className="text-2xl font-semibold mt-2">Chọn hướng đi của bạn</h2><div className="academy-grid mt-5"><Link className="learn-case-card p-6" to="/learn/beginner"><h3 className="font-semibold">First Solve · Beginner →</h3><p className="learn-description mt-2">Hướng dẫn 7 bước đã sửa, có điều kiện và fixture mẫu độc lập. Chưa chứng nhận mọi tình huống hoặc chấm thực hành; đọc coverage trước khi áp dụng.</p></Link><Link className="learn-case-card p-6" to="/learn/methods"><h3 className="font-semibold">CFOP, Roux, ZZ hay Petrus? →</h3><p className="learn-description mt-2">So sánh nguyên lý, kiến thức dùng chung và phạm vi nội dung thực sự có trong ứng dụng.</p></Link></div></section>
  </div>
}
