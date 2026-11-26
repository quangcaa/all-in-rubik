import { NavLink } from 'react-router-dom'
import { ALG_SETS } from '../../data/algs'
import { cn } from '../../lib/utils'
import './learn.css'

const ITEMS = [
  { to: '/learn', label: 'Overview', end: true },
  { to: '/learn/beginner', label: 'Beginner', end: false },
  { to: '/learn/notation', label: 'Notation', end: false },
  ...ALG_SETS.map((s) => ({ to: `/learn/${s.id}`, label: s.shortName, end: false })),
  { to: '/trainer', label: 'Trainer', end: false },
]

export function LearnNav() {
  return (
    <nav className="learn-nav" aria-label="Academy navigation">
      {ITEMS.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end}
          className={({ isActive }) => cn('learn-nav-link', isActive && 'learn-nav-link-active')}>
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}
