import { useState, type KeyboardEvent } from 'react'
import { Modal } from '@rubik/shared/components/Modal'
import { Button } from '@rubik/shared/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@rubik/shared/components/ui/dropdown-menu'
import { Input } from '@rubik/shared/components/ui/input'
import { MAX_BPM, MIN_BPM, validBpm, type useMetronome } from './use-metronome'

const stopKeys = (event: KeyboardEvent) => event.stopPropagation()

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

export function TimerToolsMenu({ disabled, canOpen, metronome }: {
  disabled: boolean; canOpen: () => boolean; metronome: Metronome
}) {
  const [bpm, setBpm] = useState('90')
  const [menuOpen, setMenuOpen] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const openMetronome = () => {
    if (!disabled && canOpen()) setModalOpen(true)
  }
  if (disabled && menuOpen) setMenuOpen(false)

  return <>
    <DropdownMenu modal={false} open={menuOpen && !disabled} onOpenChange={setMenuOpen}>
      <DropdownMenuTrigger asChild><Button type="button" variant="outline" size="sm" className="navbar-dropdown-trigger !shrink-0" disabled={disabled} onKeyDown={stopKeys} onKeyUp={stopKeys}>Tools</Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label="Tools" onKeyDown={stopKeys} onKeyUp={stopKeys}>
        <DropdownMenuItem onSelect={openMetronome}>Metronome</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Metronome">
      {modalOpen && <MetronomeSettings bpm={bpm} setBpm={setBpm} metronome={metronome} />}
    </Modal>
  </>
}
