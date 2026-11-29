import { useId, useState, type ReactNode } from 'react'
import { useCurrentSession } from '../timer/useCurrentSession'
import { DataTools } from '../stats/StatsPage'
import { DEFAULT_SETTINGS, useSettings, type ScramblePreview, type TimerInput } from '../../store/settings'
import { TimerDisplay } from '../timer/TimerDisplay'
import { INPUT_METHODS } from '../timer/input-methods'
import { Field as FormField, FieldContent, FieldDescription, FieldGroup, FieldLabel } from '../../components/ui/field'
import { Input } from '../../components/ui/input'
import { Switch } from '../../components/ui/switch'
import { Button } from '../../components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select'

const CATEGORIES = ['Timer', 'Appearance', 'Behavior', 'Data', 'Reset'] as const
const PREVIEW_SCRAMBLE = "R U R' F2 D L2 U' B2 R2 D' F U2 L' B R' D2"

export default function SettingsPage() {
  const settings = useSettings()
  const { set, reset } = settings
  const { session } = useCurrentSession()
  const [category, setCategory] = useState<typeof CATEGORIES[number]>('Timer')
  const [confirmReset, setConfirmReset] = useState(false)

  return (
    <div className="settings-page">
      <header className="settings-header"><h1>Settings</h1><p>Make AIRTimer work your way. Changes save automatically in this browser, on this device.</p></header>
      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings categories">
          {CATEGORIES.map((name) => <Button variant="ghost" type="button" key={name} aria-current={category === name ? 'page' : undefined} onClick={() => { setCategory(name); setConfirmReset(false) }}>{name}</Button>)}
        </nav>
        <FieldGroup className="settings-content">
          {category === 'Timer' && <section className="settings-section" aria-labelledby="settings-timer-title">
            <h2 id="settings-timer-title">Timer</h2>
            <h3 className="settings-subheading">Input</h3>
            <Field label="Input method" hint="Connect hardware on the Timer page. Smart Timer supports GAN Bluetooth timers.">{(id, hint) => <SettingSelect id={id} hintId={hint} value={settings.timerInput} onValueChange={(value) => set('timerInput', value as TimerInput)} options={INPUT_METHODS} />}</Field>
            <Field label="Hold to start" hint="Space / touch hold duration in milliseconds (0–2000).">{(id, hint) => <HoldTimeInput id={id} hintId={hint} value={settings.holdTime} onChange={(value) => set('holdTime', value)} />}</Field>
            <h3 className="settings-subheading">Inspection</h3>
            <Field toggle label="15-second inspection" hint="For applicable keyboard / touch events, not typing or Smart Cube. Over 15s: +2. Over 17s: DNF. Not used for blindfolded or fewest-moves events.">{(id, hint) => <Switch id={id} aria-describedby={hint} checked={settings.inspection} onCheckedChange={(checked) => set('inspection', checked)} />}</Field>
            {settings.inspection && <Field toggle label="Inspection alerts" hint="Audible alerts at 8 and 12 seconds.">{(id, hint) => <Switch id={id} aria-describedby={hint} checked={settings.inspectionAlerts} onCheckedChange={(checked) => set('inspectionAlerts', checked)} />}</Field>}
            <h3 className="settings-subheading">Display</h3>
            <Field label="Time precision" hint="Display precision; stored times are unchanged.">{(id, hint) => <SettingSelect id={id} hintId={hint} value={String(settings.precision)} onValueChange={(value) => set('precision', Number(value) as 2 | 3)} options={[{ value: '2', label: '2 decimal places (0.01s)' }, { value: '3', label: '3 decimal places (0.001s)' }]} />}</Field>
            <Field label="While running">{(id) => <SettingSelect id={id} value={settings.runningDisplay} onValueChange={(value) => set('runningDisplay', value as typeof settings.runningDisplay)} options={[{ value: 'full', label: 'Full time (selected precision)' }, { value: 'seconds', label: 'Whole seconds' }, { value: 'hidden', label: 'Hidden — Solving' }]} />}</Field>
            <Field toggle label="Zero out after solve" hint="Show zero instead of the last result while idle. Saved times and penalties are not changed.">{(id, hint) => <Switch id={id} aria-describedby={hint} checked={settings.zeroOutAfterSolve} onCheckedChange={(checked) => set('zeroOutAfterSolve', checked)} />}</Field>
          </section>}
          {category === 'Appearance' && <section className="settings-section" aria-labelledby="settings-appearance-title">
            <h2 id="settings-appearance-title">Appearance</h2>
            <Field label="Theme">{(id) => <SettingSelect id={id} value={settings.theme} onValueChange={(value) => set('theme', value as typeof settings.theme)} options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]} />}</Field>
            <h3 className="settings-subheading">Timer</h3>
            <Field label="Timer size" hint="Scale the timer on desktop and mobile. Long times still fit the available width.">{(id, hint) => <div className="settings-range"><input id={id} aria-describedby={hint} type="range" min={60} max={140} step={5} value={settings.timerSize} onChange={(e) => set('timerSize', Number(e.target.value))} /><output htmlFor={id}>{settings.timerSize}%</output><Button variant="outline" type="button" onClick={() => set('timerSize', DEFAULT_SETTINGS.timerSize)}>Reset size</Button></div>}</Field>
            <div className="settings-timer-preview" aria-label="Timer size preview">
              <TimerDisplay phase="idle" elapsed={0} inspectionLeft={15000} inspectionState="none" precision={settings.precision} runningDisplay={settings.runningDisplay} lastResult={{ time: 12340, penalty: 'none' }} inInspection={false} timerSize={settings.timerSize} containerSized />
            </div>
            <h3 className="settings-subheading">Scramble</h3>
            <Field label="Scramble preview">{(id) => <SettingSelect id={id} value={settings.scramblePreview} onValueChange={(value) => set('scramblePreview', value as ScramblePreview)} options={[{ value: '2D', label: '2D image' }, { value: '3D', label: '3D cube' }, { value: 'off', label: 'Off' }]} />}</Field>
            <Field label="Scramble font size" hint="Preview the scramble text size below.">{(id, hint) => <div className="settings-range"><input id={id} aria-describedby={hint} type="range" min={14} max={40} step={1} value={settings.scrambleFontSize} onChange={(e) => set('scrambleFontSize', Number(e.target.value))} /><output htmlFor={id}>{settings.scrambleFontSize}px</output><Button variant="outline" type="button" aria-label="Reset scramble font size" onClick={() => set('scrambleFontSize', DEFAULT_SETTINGS.scrambleFontSize)}>Reset size</Button></div>}</Field>
            <div className="settings-scramble-preview" role="region" aria-label="Scramble text preview"><p style={{ fontSize: settings.scrambleFontSize }}>{PREVIEW_SCRAMBLE}</p></div>
          </section>}
          {category === 'Behavior' && <section className="settings-section" aria-labelledby="settings-behavior-title">
            <h2 id="settings-behavior-title">Behavior</h2>
            <Field toggle label="Confirm before deleting a solve" hint="Applies to history, solve details, and Ctrl/⌘ Z. Session deletion and replace imports always require confirmation.">{(id, hint) => <Switch id={id} aria-describedby={hint} checked={settings.confirmBeforeDelete} onCheckedChange={(checked) => set('confirmBeforeDelete', checked)} />}</Field>
            <Field toggle label="Require a decimal point" hint="Manual entry only. On: enter 12.34 or 1:02.34. Off: 1234 also means 12.34. DNF and a trailing + for +2 remain supported.">{(id, hint) => <Switch id={id} aria-describedby={hint} checked={settings.manualEntryRequireDecimal} onCheckedChange={(checked) => set('manualEntryRequireDecimal', checked)} />}</Field>
            <div className="settings-note"><h3>Keyboard guide</h3><dl className="settings-shortcut-list"><dt>Space</dt><dd>Hold, then release to start inspection / timing. Hold again during inspection to start the solve.</dd><dt>Any non-modifier key</dt><dd>Stop a running keyboard timer.</dd><dt>Esc</dt><dd>Cancel the keyboard timer or inspection without saving.</dd><dt>Ctrl / ⌘ 1 · 2 · 3</dt><dd>Set the latest solve to OK · +2 · DNF.</dd><dt>Ctrl / ⌘ Z</dt><dd>Delete the latest solve.</dd><dt>Enter</dt><dd>Save a valid manual entry.</dd></dl><p>Timer shortcuts do not run while typing in an input or while a dialog is open. Touch and hold the timer to start on mobile.</p></div>
          </section>}
          {category === 'Data' && <section className="settings-section" aria-labelledby="settings-data-title">
            <h2 id="settings-data-title">Data</h2>
            <p className="settings-note">Sessions and solves are stored locally in this browser (IndexedDB), not synced between devices. Back up regularly before clearing browser data. AIR backup and csTimer files can be imported; CSV is export-only. Data backups do not include device preferences.</p>
            <p className="settings-note">Current session: <strong>{session?.name ?? 'No session selected'}</strong>. Session exports use this session; a full backup includes all sessions.</p>
            <div className="settings-data-tools"><DataTools sessionId={session?.id ?? null} sessionName={session?.name ?? 'session'} /></div>
          </section>}
          {category === 'Reset' && <section className="settings-section" aria-labelledby="settings-reset-title">
            <h2 id="settings-reset-title">Reset</h2>
            <div className="settings-note"><h3>Restore default settings</h3><p>Reset timer, appearance, and behavior preferences, including the timer module layout and statistics blocks. Your sessions, solves, and selected session will be kept. This does not clear IndexedDB.</p></div>
            <div className="settings-reset-actions">{confirmReset ? <><p role="status">Restore all settings to their defaults?</p><Button type="button" variant="destructive" onClick={() => { reset(); setConfirmReset(false) }}>Confirm reset</Button><Button type="button" variant="outline" onClick={() => setConfirmReset(false)}>Cancel</Button></> : <Button type="button" variant="outline" onClick={() => setConfirmReset(true)}>Reset to defaults</Button>}</div>
          </section>}
        </FieldGroup>
      </div>
    </div>
  )
}

function SettingSelect({ id, hintId, value, onValueChange, options }: { id: string; hintId?: string; value: string; onValueChange: (value: string) => void; options: readonly { value: string; label: string }[] }) {
  return <Select value={value} onValueChange={onValueChange}><SelectTrigger id={id} aria-describedby={hintId}><SelectValue /></SelectTrigger><SelectContent className="settings-select-content" position="popper" align="end" style={{ maxHeight: 'min(240px, var(--radix-select-content-available-height))' }}>{options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent></Select>
}

function HoldTimeInput({ id, hintId, value, onChange }: { id: string; hintId?: string; value: number; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    if (draft !== null && draft.trim() !== '' && Number.isFinite(Number(draft))) onChange(Math.min(2000, Math.max(0, Math.round(Number(draft)))))
    setDraft(null)
  }
  return <Input id={id} aria-describedby={hintId} type="number" min={0} max={2000} step={50} value={draft ?? value} onChange={(e) => {
    const text = e.target.value
    setDraft(text)
    const number = Number(text)
    if (text.trim() !== '' && Number.isInteger(number) && number >= 0 && number <= 2000) onChange(number)
  }} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
}

function Field({ label, hint, toggle = false, children }: { label: string; hint?: string; toggle?: boolean; children: (id: string, hintId?: string) => ReactNode }) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  return <FormField orientation="responsive" className={`settings-row${toggle ? ' settings-row-toggle' : ''}`}><FieldContent className="settings-row-label"><FieldLabel htmlFor={id}>{label}</FieldLabel>{hint && <FieldDescription id={hintId}>{hint}</FieldDescription>}</FieldContent><div className="settings-row-control">{children(id, hintId)}</div></FormField>
}
