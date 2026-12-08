import type { ReactNode } from 'react'

export function ModuleEmpty({ title = 'No solves yet', children }: { title?: string; children: ReactNode }) {
  return <div className="module-empty"><strong>{title}</strong><p>{children}</p></div>
}
