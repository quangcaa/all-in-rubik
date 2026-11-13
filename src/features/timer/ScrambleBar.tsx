import { useState } from 'react'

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
        <TinyButton onClick={onPrev} disabled={!canPrev} label="Prev" />
        <TinyButton onClick={onNext} label="Next" />
        <TinyButton onClick={copy} disabled={!scramble} label={copied ? 'Copied' : 'Copy'} />
        <TinyButton
          onClick={() => {
            setDraft(scramble ?? '')
            setEditing(true)
          }}
          label="Edit"
        />
      </div>
    </div>
  )
}

function TinyButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="scramble-text-action px-2 py-1 text-2xs font-medium text-slate-400 transition-colors hover:text-emerald-400 active:text-emerald-300 disabled:pointer-events-none disabled:opacity-40"
    >
      {label}
    </button>
  )
}
