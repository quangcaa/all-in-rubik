import { NavLink } from 'react-router-dom'
import { ALG_SETS } from '../../data/algs'

interface NavItem {
  to: string
  label: string
  end?: boolean
}

const ITEMS: NavItem[] = [
  { to: '/learn', label: 'Overview', end: true },
  { to: '/learn/beginner', label: 'Beginner' },
  { to: '/learn/notation', label: 'Notation' },
  ...ALG_SETS.map((s) => ({ to: `/learn/${s.id}`, label: s.shortName })),
  { to: '/trainer', label: 'Trainer' },
]

/** Shared sub-navigation for the whole Learn area */
export function LearnNav() {
  return (
    <nav className="-mx-4 -mt-4 border-b border-slate-200 bg-slate-100/85 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-950/85">
      <div className="flex h-11 items-center gap-1 overflow-x-auto">
        {ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `shrink-0 rounded-md px-2.5 py-1 text-sm font-medium whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
