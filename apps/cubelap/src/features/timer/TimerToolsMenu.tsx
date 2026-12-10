import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Modal } from '@rubik/shared/components/Modal'
import { Button } from '@rubik/shared/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@rubik/shared/components/ui/dropdown-menu'
import { Input } from '@rubik/shared/components/ui/input'
import { eventInfo, type EventId } from '@rubik/shared/lib/events'
import { generateBulkScrambles, generateStepScramble, MAX_BULK_SCRAMBLES, STEP_SCRAMBLES, supportsBulkScrambles, supportsStepScrambles, validScrambleQuantity, type ScrambleStep } from './timer-tool-scrambles'
import { MAX_BPM, MIN_BPM, validBpm, type useMetronome } from './use-metronome'

const stopKeys = (event: KeyboardEvent) => event.stopPropagation()
const steps = Object.keys(STEP_SCRAMBLES) as ScrambleStep[]

function StepScrambles({ event, onApply }: { event: EventId; onApply: (scramble: string) => boolean }) {
  const [step, setStep] = useState<ScrambleStep>('Cross')
  const [scramble, setScramble] = useState('')
  const [status, setStatus] = useState('')
  const [pending, setPending] = useState(false)
  const request = useRef(0)
  useEffect(() => () => { request.current++ }, [])

  const generate = async () => {
    const id = ++request.current
    setScramble('')
    setStatus('')
    setPending(true)
    try {
      const result = await generateStepScramble(event, step)
      if (id === request.current) setScramble(result)
    } catch {
      if (id === request.current) setStatus('Could not generate a practice scramble. Try again.')
    } finally {
      if (id === request.current) setPending(false)
    }
  }
  return <div className="grid gap-3" onKeyDown={stopKeys} onKeyUp={stopKeys}>
    <p className="text-sm text-muted-foreground">Practice setups for 3x3 and 3x3 One-Handed, not competition scrambles. Start from a solved cube.</p>
    <fieldset className="flex flex-wrap gap-2" disabled={pending}>
      <legend className="mb-2 text-sm font-medium">CFOP step</legend>
      {steps.map((item) => <Button key={item} type="button" size="sm" variant={step === item ? 'default' : 'outline'} aria-pressed={step === item} onClick={() => { setStep(item); setScramble(''); setStatus('') }}>{item}</Button>)}
    </fieldset>
    <p className="text-sm">{STEP_SCRAMBLES[step]}</p>
    {scramble && <code className="rounded-md border border-border p-3 break-words" aria-label="Practice scramble">{scramble}</code>}
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" disabled={pending} onClick={() => { void generate() }}>Generate</Button>
      <Button type="button" disabled={!scramble || pending} onClick={() => { if (!onApply(scramble)) setStatus('Switch to an eligible, idle session to apply a practice scramble.') }}>Use in Timer</Button>
    </div>
    {(pending || status) && <p className="text-sm" role="status">{pending ? 'Generating practice scramble…' : status}</p>}
  </div>
}

function BulkScrambles({ event }: { event: EventId }) {
  const [quantity, setQuantity] = useState('10')
  const [text, setText] = useState('')
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState('')
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])

  const generate = async () => {
    if (request.current || !validScrambleQuantity(Number(quantity))) return
    const controller = new AbortController()
    request.current = controller
    setPending(true)
    setText('')
    setStatus('')
    try {
      const result = await generateBulkScrambles(event, Number(quantity), controller.signal)
      if (!controller.signal.aborted) setText(result)
    } catch {
      if (!controller.signal.aborted) setStatus('Could not generate scrambles. Try again.')
    } finally {
      request.current = null
      if (!controller.signal.aborted) setPending(false)
    }
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setStatus('Copied scrambles.')
    } catch {
      setStatus('Clipboard unavailable. Select and copy from the list, or download it.')
    }
  }
  const download = () => {
    const url = URL.createObjectURL(new Blob([`${text}\n`], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `scrambles-${event}.txt`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }
  return <div className="grid gap-3" onKeyDown={stopKeys} onKeyUp={stopKeys}>
    <p className="text-sm text-muted-foreground">Generate a list for {eventInfo(event).name}. This does not change the Timer scramble.</p>
    <label className="grid gap-1 text-sm">Quantity (1–{MAX_BULK_SCRAMBLES})
      <Input className="w-28" type="number" min={1} max={MAX_BULK_SCRAMBLES} step={1} value={quantity} disabled={pending} onChange={(e) => setQuantity(e.target.value)} />
    </label>
    <div className="flex flex-wrap gap-2">
      <Button type="button" disabled={pending || !validScrambleQuantity(Number(quantity))} onClick={() => { void generate() }}>Generate</Button>
      <Button type="button" variant="outline" disabled={!text || pending} onClick={() => { void copy() }}>Copy</Button>
      <Button type="button" variant="outline" disabled={!text || pending} onClick={download}>Download .txt</Button>
    </div>
    {text && <textarea aria-label="Generated scrambles" readOnly rows={8} value={text} className="w-full resize-y rounded-md border border-input bg-transparent p-2 font-mono text-sm" />}
    {(pending || status) && <p className="text-sm" role="status">{pending ? 'Generating scrambles…' : status}</p>}
  </div>
}

type Metronome = ReturnType<typeof useMetronome>

function MetronomeSettings({ bpm, setBpm, metronome }: { bpm: string; setBpm: (bpm: string) => void; metronome: Metronome }) {
  const { playingBpm, starting, error, start, stop } = metronome
  const running = starting || playingBpm !== null
  return <div className="grid gap-3" onKeyDown={stopKeys} onKeyUp={stopKeys}>
    <p className="text-sm text-muted-foreground">Set a pace for practice. Close this dialog to use the Timer while the beat continues.</p>
    <label className="grid gap-1 text-sm">Tempo in BPM ({MIN_BPM}–{MAX_BPM})
      <Input className="w-28" type="number" min={MIN_BPM} max={MAX_BPM} step={1} value={bpm} disabled={running} onChange={(e) => setBpm(e.target.value)} />
    </label>
    <div className="flex gap-2">
      {running ? <Button type="button" onClick={stop}>Stop</Button> : <Button type="button" disabled={!validBpm(Number(bpm))} onClick={() => { void start(Number(bpm)) }}>Start</Button>}
    </div>
    {(starting || playingBpm !== null || error) && <p className="text-sm" role="status">{starting ? 'Starting audio…' : playingBpm !== null ? `Playing at ${playingBpm} BPM.` : error}</p>}
  </div>
}

const titles = { step: 'Scramble by step', bulk: 'Bulk scrambles', metronome: 'Metronome' } as const
type Tool = keyof typeof titles

export function TimerToolsMenu({ event, sessionId, disabled, canOpen, onApply, metronome }: {
  event: EventId; sessionId?: string; disabled: boolean; canOpen: () => boolean
  onApply: (event: EventId, sessionId: string, scramble: string) => boolean; metronome: Metronome
}) {
  const [bpm, setBpm] = useState('90')
  const [menuOpen, setMenuOpen] = useState(false)
  const [selection, setSelection] = useState<{ tool: Tool; event: EventId; sessionId?: string } | null>(null)
  const close = () => setSelection(null)
  const open = (tool: Tool) => {
    if (!disabled && canOpen()) setSelection({ tool, event, sessionId })
  }
  const sameSession = selection?.event === event && selection?.sessionId === sessionId
  const modalOpen = !!selection && (selection.tool === 'metronome' || sameSession)
  if (selection && !modalOpen) setSelection(null)
  if (disabled && menuOpen) setMenuOpen(false)

  return <>
    <DropdownMenu modal={false} open={menuOpen && !disabled} onOpenChange={setMenuOpen}>
      <DropdownMenuTrigger asChild><Button type="button" variant="outline" size="sm" className="navbar-dropdown-trigger !shrink-0" disabled={disabled} onKeyDown={stopKeys} onKeyUp={stopKeys}>Tools</Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label="Tools" onKeyDown={stopKeys} onKeyUp={stopKeys}>
        <DropdownMenuItem disabled={!sessionId || !supportsStepScrambles(event)} onSelect={() => open('step')}>{titles.step}</DropdownMenuItem>
        <DropdownMenuItem disabled={!sessionId || !supportsBulkScrambles(event)} onSelect={() => open('bulk')}>{titles.bulk}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => open('metronome')}>{titles.metronome}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <Modal open={modalOpen} onClose={close} title={selection ? titles[selection.tool] : undefined}>
      {modalOpen && selection.tool === 'step' && selection.sessionId && <StepScrambles event={selection.event} onApply={(scramble) => {
        if (!selection.sessionId || !onApply(selection.event, selection.sessionId, scramble)) return false
        close()
        return true
      }} />}
      {modalOpen && selection.tool === 'bulk' && <BulkScrambles event={selection.event} />}
      {modalOpen && selection.tool === 'metronome' && <MetronomeSettings bpm={bpm} setBpm={setBpm} metronome={metronome} />}
    </Modal>
  </>
}
