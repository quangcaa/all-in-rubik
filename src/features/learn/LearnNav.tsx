import { Link, NavLink, useLocation } from 'react-router-dom'
import { ALG_SETS } from '../../data/algs'
import { cn } from '../../lib/utils'
import './learn.css'

const ITEMS = [
  { to: '/learn', label: 'Tổng quan', end: true },
  { to: '/learn/roadmap', label: 'Lộ trình', end: false },
  { to: '/learn/methods', label: 'Phương pháp', end: false },
  { to: '/learn/beginner', label: 'Beginner', end: false },
  { to: '/learn/notation', label: 'Ký hiệu', end: false },
  ...ALG_SETS.map((s) => ({ to: `/learn/${s.id}`, label: s.shortName, end: false })),
  { to: '/trainer', label: 'Trainer', end: false },
]

export function LearnNav() {
  const { pathname } = useLocation()
  return (
    <>
    <nav className="learn-nav" aria-label="Academy navigation">
      {ITEMS.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end}
          className={({ isActive }) => cn('learn-nav-link', isActive && 'learn-nav-link-active')}>
          {item.label}
        </NavLink>
      ))}
    </nav>
    {pathname === '/learn/beginner' && <aside className="academy-notice" aria-label="Giới hạn hướng dẫn Beginner"><strong>Tài liệu Beginner hiện hữu · chưa xác minh toàn bộ</strong><p>Hướng dẫn còn điểm chưa nhất quán giữa các bước và chưa bao phủ mọi tình huống. Không coi đây là bộ giải toàn diện đã được kiểm chứng. Hãy đối chiếu hướng cầm, đầu vào và nguồn trước khi áp dụng.</p><p><Link className="academy-text-link" to="/learn/lesson/pieces">Học Foundation trước →</Link> · <a className="academy-text-link" href="https://jperm.net/3x3" target="_blank" rel="noreferrer">Tham khảo Beginner tại J Perm</a></p></aside>}
    </>
  )
}
