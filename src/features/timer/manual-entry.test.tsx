import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { manualResult } from './manual-entry'
import { TypingInput } from './typing-input'

describe('manual input modes', () => {
  it('preserves supported typing formats', () => {
    expect(manualResult('12345', false, 'none')).toEqual({ time: 83450, penalty: 'none' })
    expect(manualResult('1:02.345', true, 'none')).toEqual({ time: 62345, penalty: 'none' })
    expect(manualResult('1234', true, 'none')).toBeNull()
  })
  it('applies the explicit +2 to raw time, not twice to a suffix', () => {
    expect(manualResult('12.34', false, '+2')).toEqual({ time: 12340, penalty: '+2' })
    expect(manualResult('12.34+', false, '+2')).toEqual({ time: 10340, penalty: '+2' })
  })
  it('allows DNF without a time, including when a decimal is required', () => {
    expect(manualResult('', true, 'DNF')).toEqual({ time: 0, penalty: 'DNF' })
    expect(manualResult('DNF', true, '+2')).toEqual({ time: 0, penalty: 'DNF' })
    expect(manualResult('12.34', true, 'DNF')).toEqual({ time: 12340, penalty: 'DNF' })
  })
  it('rejects invalid input and does not create negative raw times', () => {
    expect(manualResult('abc', false, 'none')).toBeNull()
    expect(manualResult('100+', false, 'none')).toEqual({ time: 0, penalty: '+2' })
    expect(manualResult('0.00', false, 'none')).toBeNull()
  })
  it('renders a labelled, disabled input and save controls while unavailable', () => {
    const html = renderToStaticMarkup(<TypingInput precision={2} requireDecimal={false} timerSize={100} disabled onSubmit={async () => {}} />)
    expect(html).toContain('for="manual-solve-time"')
    expect(html).toContain('id="manual-solve-time"')
    expect(html).toContain('disabled=""')
    expect(html).toContain('aria-label="Time keypad" hidden=""')
    expect(html).toContain('Save time')
    expect(html).toContain('class="sr-only" for="manual-solve-time"')
    expect(html).not.toContain('Press Enter to save')
    expect(html).not.toContain('12.34 or 1234')
  })
})
