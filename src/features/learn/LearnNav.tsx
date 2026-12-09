import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { NavbarDropdown } from '../../components/NavbarDropdown'
import { BEGINNER_STEPS } from '../../data/beginner'
import { beginnerHref, CFOP_GROUPS, FORMULA_LANDING, resolveLearnLocation } from './learnNavigation'
import './learn.css'

const METHODS = [{ value: 'cfop', label: 'CFOP' }, { value: 'beginner', label: 'Beginner' }]
const CFOP_OPTIONS = CFOP_GROUPS.map(({ id, label }) => ({ value: id, label }))
const BEGINNER_OPTIONS = BEGINNER_STEPS.map(({ id, step, title }) => ({ value: id, label: `${step}. ${title}` }))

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
  const toolbar = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const scrollArea = toolbar.current?.closest('.learn-page')?.querySelector('.learn-workspace-scroll') ?? toolbar.current?.closest('main')
    if (scrollArea) scrollArea.scrollTop = 0
  }, [pathname, search, hash])
  const { method, group } = resolveLearnLocation(pathname, search, hash)
  return (
    <nav ref={toolbar} className="formula-toolbar" aria-label="Điều hướng Learn">
      <NavbarDropdown label="Phương pháp" value={method} options={METHODS}
        onChange={(value) => navigate(value === 'beginner' ? '/learn/beginner' : FORMULA_LANDING)} />
      {method === 'beginner' ? (
        <NavbarDropdown key="step" label="Bước học" value={group} maxWidth={270}
          options={BEGINNER_OPTIONS} onChange={(id) => navigate(beginnerHref(id))} />
      ) : (
        <NavbarDropdown key="set" label="Bộ công thức" value={group} options={CFOP_OPTIONS}
          onChange={(id) => navigate(`/learn/${id}`)} />
      )}
    </nav>
  )
}
