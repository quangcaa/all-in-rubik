import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { formatSolve } from '@rubik/shared/lib/format'
import type { Penalty } from '@rubik/shared/lib/types'
import { manualResult } from './manual-entry'

export function TypingInput({ precision, requireDecimal, timerSize, disabled, onDraftChange, onSubmit }: {
  precision: 2 | 3; requireDecimal: boolean; timerSize: number; disabled: boolean
  onDraftChange?: (hasDraft: boolean) => void
  onSubmit: (time: number, penalty: Penalty) => Promise<void>
}) {
  const [value, setValue] = useState('')
  const [penalty, setPenalty] = useState<Penalty>('none')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [touched, setTouched] = useState(false)
  const [mobile, setMobile] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const pendingRef = useRef(false)
  const result = manualResult(value, requireDecimal, penalty)
  const locked = disabled || saving
  const invalid = touched && !!value && !result

  useEffect(() => {
    const query = window.matchMedia('(max-width: 767px) and (pointer: coarse)')
    const update = () => setMobile(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    if (!locked) inputRef.current?.focus({ preventScroll: true })
  }, [locked])

  const update = (next: string, nextPenalty = penalty) => {
    onDraftChange?.(!!next.trim() || nextPenalty !== 'none')
    setValue(next)
    setError('')
    setTouched(false)
    inputRef.current?.focus({ preventScroll: true })
  }
  const submit = async () => {
    setTouched(true)
    if (locked || pendingRef.current || !result) return
    pendingRef.current = true
    setSaving(true)
    setError('')
    try {
      await onSubmit(result.time, result.penalty)
      onDraftChange?.(false)
      setValue('')
      setPenalty('none')
      setTouched(false)
    } catch {
      setError('Could not save this time. Your entry is kept. Try again.')
    } finally {
      pendingRef.current = false
      setSaving(false)
    }
  }
  const toggle = (next: Penalty) => {
    const nextPenalty = penalty === next ? 'none' : next
    onDraftChange?.(!!value.trim() || nextPenalty !== 'none')
    setPenalty(nextPenalty)
    inputRef.current?.focus({ preventScroll: true })
  }

  return (
    <form className="typing-timer timer-mode-content" aria-label="Typing timer" onSubmit={(e) => { e.preventDefault(); void submit() }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { if (value.trim() || result) void submit(); else setTouched(true) } }}>
      <label className="sr-only" htmlFor="manual-solve-time">Enter your time</label>
      <input
        id="manual-solve-time" ref={inputRef} aria-describedby="manual-time-hint" aria-invalid={invalid}
        style={{ '--timer-scale': timerSize / 100 } as CSSProperties}
        className="typing-time-input" inputMode={mobile ? 'none' : 'decimal'} readOnly={mobile}
        autoComplete="off" spellCheck={false} placeholder="0.00" maxLength={24}
        disabled={locked} value={value} onChange={(e) => update(e.target.value)} onBlur={() => setTouched(true)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') { e.preventDefault(); update('', 'none'); setPenalty('none') }
          if (!mobile || e.ctrlKey || e.altKey || e.metaKey) return
          if (/^[\d.:+]$/.test(e.key)) { e.preventDefault(); update((value + e.key).slice(0, 24)) }
          if (e.key === 'Backspace') { e.preventDefault(); update(value.slice(0, -1)) }
        }}
      />
      <p id="manual-time-hint" className={invalid ? 'timer-mode-error' : 'sr-only'} aria-live="polite">
        {invalid ? 'Enter a valid time' + (requireDecimal ? ' with a decimal point.' : '.')
          : result ? formatSolve(result, precision) : ''}
      </p>
      <div className="typing-actions timer-last-penalties">
        <button type="button" className="penalty-plus-two" aria-pressed={penalty === '+2'} disabled={locked} onPointerDown={(e) => e.preventDefault()} onClick={() => toggle('+2')}>+2</button>
        <button type="button" className="penalty-dnf" aria-pressed={penalty === 'DNF'} disabled={locked} onPointerDown={(e) => e.preventDefault()} onClick={() => toggle('DNF')}>DNF</button>
      </div>
      <div className="typing-numpad" aria-label="Time keypad" hidden={!mobile}>
        {['1', '2', '3', 'back', '4', '5', '6', '+2', '7', '8', '9', 'DNF', ':', '0', '.', 'save'].map((key) => (
          <button key={key} type="button" className={`timer-mode-button ${key === 'save' ? 'numpad-save' : ''}`}
            aria-label={key === 'back' ? 'Backspace' : key === 'save' ? 'Save time' : undefined}
            aria-pressed={key === '+2' || key === 'DNF' ? penalty === key : undefined}
            disabled={locked || (key === 'save' && !result)}
            onPointerDown={(event) => {
              // Keep input focus so blur validation cannot shift a key before its click.
              event.preventDefault()
            }}
            onClick={() => {
              if (key === 'save') void submit()
              else if (key === 'back') update(value.slice(0, -1))
              else if (key === '+2' || key === 'DNF') toggle(key)
              else update((value + key).slice(0, 24))
            }}>{key === 'back' ? 'Delete' : key === 'save' ? 'Enter' : key}</button>
        ))}
      </div>
      {error && <p className="timer-mode-error" role="alert">{error}</p>}
    </form>
  )
}
