import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { NavbarDropdown } from '../../components/NavbarDropdown'
import { BEGINNER_STEPS } from '../../data/beginner'
import { beginnerHref, CFOP_GROUPS, FORMULA_LANDING, resolveLearnLocation } from './learnNavigation'
import './learn.css'

export function LearnWorkspace({ controls, children }: { controls?: ReactNode; children: ReactNode }) {
  return (
    <div className="learn-page formula-page" lang="vi">
      <header className="learn-workspace-bar" aria-label="Thanh công cụ Learn">
        <div className="timer-brand-slot" aria-hidden="true" />
        <LearnNav />
        {controls}
      </header>
      <div className="page-scroll learn-workspace-scroll">{children}</div>
    </div>
  )
}

export function LearnNav() {
  const { pathname, search, hash } = useLocation()
  const navigate = useNavigate()
  const toolbar = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const scrollArea = toolbar.current?.closest('.learn-page')?.querySelector('.learn-workspace-scroll') ?? toolbar.current?.closest('main')
    if (scrollArea) scrollArea.scrollTop = 0
  }, [pathname, search, hash])
  const { method, group } = resolveLearnLocation(pathname, search, hash)
  const beginner = method === 'beginner'
  return (
    <div ref={toolbar} className="formula-toolbar">
      <nav className="formula-nav" aria-label="Method">
        <Link className="learn-nav-link" aria-current={beginner ? undefined : 'page'} to={FORMULA_LANDING}>CFOP</Link>
        <Link className="learn-nav-link" aria-current={beginner ? 'page' : undefined} to="/learn/beginner">Beginner</Link>
      </nav>
      {beginner ? (
        <div className="min-w-0">
          <NavbarDropdown label="Beginner step" value={group} maxWidth={270}
            options={BEGINNER_STEPS.map(({ id, step, title }) => ({ value: id, label: `${step}. ${title}` }))}
            onChange={(id) => navigate(beginnerHref(id))} />
        </div>
      ) : (
        <nav className="formula-nav" aria-label="CFOP group">
          {CFOP_GROUPS.map(({ id, label }) => <Link key={id} className="learn-nav-link" aria-current={group === id ? 'page' : undefined} to={`/learn/${id}`}>{label}</Link>)}
        </nav>
      )}
    </div>
  )
}
