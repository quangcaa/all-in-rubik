import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

interface Props {
  scramble: string | null
  loading: boolean
  error?: string | null
  manual?: boolean
  fontSize: number
  canPrev: boolean
  focused?: boolean
  onPrev: () => void
  onNext: () => void
  onSetCustom: (s: string) => void
}

export function ScrambleBar({ scramble, loading, error, manual, fontSize, canPrev, focused = false, onPrev, onNext, onSetCustom }: Props) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [copied, setCopied] = useState(false)
  const editorRef = useRef<HTMLFormElement>(null)
  const save = useCallback(() => {
    const value = draft.trim().replace(/\s+/g, ' ')
    if (!value) return
    onSetCustom(value)
    setEditing(false)
  }, [draft, onSetCustom])

  useEffect(() => {
    if (!editing || focused) return
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !editorRef.current?.contains(event.target)) {
        save()
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [editing, focused, save])

  const longScramble = (editing && !focused ? draft : scramble ?? '').trim().split(/\s+/).length > 60
  const scrambleStyle = {
    fontFamily: '"Roboto Mono Variable", monospace',
    fontWeight: 400,
    fontSize: longScramble ? Math.min(fontSize, 18) : fontSize,
    '--scramble-font-size': `${longScramble ? Math.min(fontSize, 18) : fontSize}px`,
    lineHeight: longScramble ? 1.9 : 1.7,
  } as CSSProperties

  const copy = async () => {
    if (!scramble) return
    await navigator.clipboard.writeText(scramble)
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }

  if (editing && !focused) {
    return (
      <form
        ref={editorRef}
        className="mx-auto w-full max-w-4xl"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <textarea
          id="custom-scramble"
          aria-label="Edit scramble"
          rows={1}
          autoFocus
          className="mx-auto block max-w-full min-w-[min(100%,18rem)] resize-none border border-[var(--timer-border)] bg-transparent px-3 py-2 text-center font-mono leading-relaxed text-[var(--timer-ink)] transition-colors placeholder:text-[var(--timer-muted)] focus:border-[var(--timer-accent)]"
          style={{ ...scrambleStyle, fieldSizing: 'content', outline: 'none', boxShadow: 'none' }}
          value={draft}
          placeholder="Paste or type a scramble"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault()
              e.stopPropagation()
              setEditing(false)
            } else if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              save()
            }
          }}
        />
        <div className="mt-1 flex items-center justify-center gap-0.5">
          <TinyButton label="Cancel editing (Esc)" onClick={() => setEditing(false)}>
            <path d="m6 6 12 12M6 18 18 6" />
          </TinyButton>
          <TinyButton label="Save scramble (Enter)" onClick={save} disabled={!draft.trim()}>
            <path d="m5 12 4 4L19 6" />
          </TinyButton>
        </div>
      </form>
    )
  }

  return (
    <div className="scramble-display mx-auto w-full">
      <p
        className="text-center font-mono leading-relaxed break-words text-slate-700 dark:text-slate-200"
        style={scrambleStyle}
      >
        {error ? <span role="alert" className="text-rose-400">{error}</span> : manual && !loading && !scramble ? <span>Use Edit to enter your scramble</span> : loading || !scramble ? <span className="text-slate-400 dark:text-slate-500">Generating scramble…</span> : scramble.trim().split(/\s+/).map((move, index) => <span key={index} className="inline-block whitespace-nowrap">{move}{'\u00a0'}</span>)}
      </p>
      {(!focused || error) && <div className="mt-1 flex items-center justify-center gap-0.5">
        {!focused && <TinyButton onClick={onPrev} disabled={!canPrev} label="Previous scramble">
          <path d="m12 19-7-7 7-7M5 12h14" />
        </TinyButton>}
        <TinyButton onClick={onNext} label="Next scramble">
          <path d="m12 5 7 7-7 7M5 12h14" />
        </TinyButton>
        {!focused && <>
          <TinyButton onClick={copy} disabled={!scramble} label={copied ? 'Copied' : 'Copy scramble'}>
            {copied ? <path d="m5 12 4 4L19 6" /> : <><rect x="9" y="9" width="12" height="12" rx="1" /><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" /></>}
          </TinyButton>
          <TinyButton
            onClick={() => {
              setDraft(scramble ?? '')
              setEditing(true)
            }}
            label="Edit scramble"
          >
            <path d="m16 3 5 5M4 20l4-1L21 6a2.1 2.1 0 0 0-3-3L5 16l-1 4Z" />
          </TinyButton>
          <span className="sr-only" role="status">{copied ? 'Scramble copied' : ''}</span>
        </>}
      </div>}
    </div>
  )
}

function TinyButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="scramble-text-action inline-flex min-h-11 min-w-11 items-center justify-center px-2 py-1 text-2xs font-medium text-slate-400 transition-colors hover:text-emerald-400 active:text-emerald-300 disabled:pointer-events-none disabled:opacity-40"
    >
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </button>
  )
}
