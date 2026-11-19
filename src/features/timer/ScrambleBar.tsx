import { useState, type ReactNode } from 'react'

interface Props {
  scramble: string | null
  loading: boolean
  error?: string | null
  manual?: boolean
  fontSize: number
  canPrev: boolean
  onPrev: () => void
  onNext: () => void
  onSetCustom: (s: string) => void
}

export function ScrambleBar({ scramble, loading, error, manual, fontSize, canPrev, onPrev, onNext, onSetCustom }: Props) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    if (!scramble) return
    await navigator.clipboard.writeText(scramble)
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }

  if (editing) {
    return (
      <form
        className="scramble-editor mx-auto w-full max-w-4xl"
        onSubmit={(e) => {
          e.preventDefault()
          if (draft.trim()) onSetCustom(draft.trim().replace(/\s+/g, ' '))
          setEditing(false)
        }}
      >
        <label htmlFor="custom-scramble">Edit scramble</label>
        <textarea
          id="custom-scramble"
          rows={2}
          autoFocus
          className="scramble-editor-input"
          value={draft}
          placeholder="Paste or type a scramble"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setEditing(false)}
        />
        <div className="scramble-editor-actions">
          <span>Esc to cancel</span>
          <button type="button" onClick={() => setEditing(false)}>Cancel</button>
          <button className="scramble-editor-save" type="submit" disabled={!draft.trim()}>Use scramble</button>
        </div>
      </form>
    )
  }

  return (
    <div className="scramble-display mx-auto w-full">
      <p
        className="text-center font-mono leading-relaxed break-words text-slate-700 dark:text-slate-200"
        style={{ fontSize }}
      >
        {error ? <span role="alert" className="text-rose-400">{error}</span> : manual && !loading && !scramble ? <span>Other · use Edit to enter your scramble</span> : loading || !scramble ? <span className="text-slate-400 dark:text-slate-500">Generating scramble…</span> : scramble}
      </p>
      <div className="mt-1 flex items-center justify-center gap-0.5">
        <TinyButton onClick={onPrev} disabled={!canPrev} label="Previous scramble">
          <path d="m12 19-7-7 7-7M5 12h14" />
        </TinyButton>
        <TinyButton onClick={onNext} label="Next scramble">
          <path d="m12 5 7 7-7 7M5 12h14" />
        </TinyButton>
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
      </div>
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
