import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import type { Solve } from '@rubik/shared/lib/types'
import { AverageDetailModal } from './AverageDetailModal'

vi.mock('@rubik/shared/components/Modal', () => ({ Modal: ({ title, children }: { title: string; children: ReactNode }) => <section aria-label={title}>{children}</section> }))

const group: Solve[] = [10000, 20000, 30000].map((time, i) => ({ id: String(i), sessionId: 'session', time, penalty: 'none', createdAt: i, scramble: 'R U' }))

describe('average detail content (static markup, not DOM interactions)', () => {
  it('computes mo3 without trimming and supplies an accessible copy status', () => {
    const html = renderToStaticMarkup(<AverageDetailModal title="mo3 current" solves={group} precision={2} onClose={() => {}} />)
    expect(html).toContain('20.00')
    expect(html).toContain('role="status"')
    expect(html).toContain('Copy results')
    expect(html).toContain('class="average-list"')
    expect(html.match(/class="average-index"/g)).toHaveLength(3)
    expect(html.match(/class="average-time font-mono"/g)).toHaveLength(3)
    expect(html.match(/class="average-scramble font-mono"/g)).toHaveLength(3)
    expect(html).not.toContain('(10.00)')
  })
  it('uses live penalties when calculating mo3', () => {
    const html = renderToStaticMarkup(<AverageDetailModal title="mo3" solves={group.map((s, i) => i === 0 ? { ...s, penalty: 'DNF' } : s)} precision={2} onClose={() => {}} />)
    expect(html).toContain('DNF')
  })
})
