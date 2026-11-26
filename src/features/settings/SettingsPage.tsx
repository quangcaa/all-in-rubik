import { useId, useState, type ReactNode } from 'react'
import { useCurrentSession } from '../timer/useCurrentSession'
import { DataTools } from '../stats/StatsPage'
import { DEFAULT_SETTINGS, useSettings, type ScramblePreview, type TimerInput } from '../../store/settings'
import { TimerDisplay } from '../timer/TimerDisplay'
import { INPUT_METHODS } from '../timer/input-methods'
import { Field as FormField, FieldContent, FieldDescription, FieldGroup, FieldLabel } from '../../components/ui/field'
import { Input } from '../../components/ui/input'
import { Switch } from '../../components/ui/switch'

const CATEGORIES = ['Timer', 'Appearance', 'Behavior', 'Data', 'Reset'] as const

export default function SettingsPage() {
  const settings = useSettings()
  const { set, reset } = settings
  const { session } = useCurrentSession()
  const [category, setCategory] = useState<typeof CATEGORIES[number]>('Timer')
  const [confirmReset, setConfirmReset] = useState(false)

  return (
    <div className="settings-page">
      <header className="settings-header"><h1>Settings</h1><p>Make AIRTimer work your way. Changes are saved on this device.</p></header>
      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings categories">
          {CATEGORIES.map((name) => <button type="button" key={name} aria-current={category === name ? 'page' : undefined} onClick={() => setCategory(name)}>{name}</button>)}
        </nav>
        <FieldGroup className="settings-content">
          {category === 'Timer' && <section className="settings-section" aria-labelledby="settings-timer-title">
            <h2 id="settings-timer-title">Timer</h2>
            <Field label="Input method" hint="Connect hardware on the Timer page. Smart Timer supports GAN Bluetooth timers.">{(id, hint) => <select id={id} aria-describedby={hint} value={settings.timerInput} onChange={(e) => set('timerInput', e.target.value as TimerInput)}>{INPUT_METHODS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</select>}</Field>
            <Field label="15-second inspection" hint="Over 15s: +2. Over 17s: DNF. Not used for blindfolded or fewest-moves events.">{(id, hint) => <Switch id={id} aria-describedby={hint} checked={settings.inspection} onCheckedChange={(checked) => set('inspection', checked)} />}</Field>
            {settings.inspection && <Field label="Inspection alerts" hint="Audible alerts at 8 and 12 seconds.">{(id, hint) => <Switch id={id} aria-describedby={hint} checked={settings.inspectionAlerts} onCheckedChange={(checked) => set('inspectionAlerts', checked)} />}</Field>}
            <Field label="Hold to start" hint="Space / touch hold duration in milliseconds (0–2000).">{(id, hint) => <Input id={id} aria-describedby={hint} type="number" min={0} max={2000} step={50} value={settings.holdTime} onChange={(e) => set('holdTime', Math.min(2000, Math.max(0, Number(e.target.value) || 0)))} />}</Field>
            <Field label="Time precision" hint="Display precision; stored times are unchanged.">{(id, hint) => <select id={id} aria-describedby={hint} value={settings.precision} onChange={(e) => set('precision', Number(e.target.value) as 2 | 3)}><option value={2}>2 decimal places (0.01s)</option><option value={3}>3 decimal places (0.001s)</option></select>}</Field>
            <Field label="While running">{(id) => <select id={id} value={settings.runningDisplay} onChange={(e) => set('runningDisplay', e.target.value as typeof settings.runningDisplay)}><option value="full">Full time (selected precision)</option><option value="seconds">Whole seconds</option><option value="hidden">Hidden — Solving</option></select>}</Field>
            <Field label="Zero out after solve" hint="Show zero instead of the last result while idle. Saved times and penalties are not changed.">{(id, hint) => <Switch id={id} aria-describedby={hint} checked={settings.zeroOutAfterSolve} onCheckedChange={(checked) => set('zeroOutAfterSolve', checked)} />}</Field>
          </section>}
          {category === 'Appearance' && <section className="settings-section" aria-labelledby="settings-appearance-title">
            <h2 id="settings-appearance-title">Appearance</h2>
            <Field label="Theme">{(id) => <select id={id} value={settings.theme} onChange={(e) => set('theme', e.target.value as typeof settings.theme)}><option value="dark">Dark</option><option value="light">Light</option></select>}</Field>
            <Field label="Timer size" hint="Scale the timer on desktop and mobile. Long times still fit the available width.">{(id, hint) => <div className="settings-range"><input id={id} aria-describedby={hint} type="range" min={60} max={140} step={5} value={settings.timerSize} onChange={(e) => set('timerSize', Number(e.target.value))} /><output htmlFor={id}>{settings.timerSize}%</output><button type="button" onClick={() => set('timerSize', DEFAULT_SETTINGS.timerSize)}>Reset size</button></div>}</Field>
            <div className="settings-timer-preview" aria-label="Timer size preview">
              <TimerDisplay phase="idle" elapsed={0} inspectionLeft={15000} inspectionState="none" precision={settings.precision} runningDisplay={settings.runningDisplay} lastResult={{ time: 12340, penalty: 'none' }} inInspection={false} timerSize={settings.timerSize} containerSized />
            </div>
            <Field label="Scramble preview">{(id) => <select id={id} value={settings.scramblePreview} onChange={(e) => set('scramblePreview', e.target.value as ScramblePreview)}><option value="2D">2D image</option><option value="3D">3D cube</option><option value="off">Off</option></select>}</Field>
            <Field label="Scramble font size">{(id) => <div className="settings-range"><input id={id} type="range" min={14} max={40} step={1} value={settings.scrambleFontSize} onChange={(e) => set('scrambleFontSize', Number(e.target.value))} /><output htmlFor={id}>{settings.scrambleFontSize}px</output></div>}</Field>
          </section>}
          {category === 'Behavior' && <section className="settings-section" aria-labelledby="settings-behavior-title">
            <h2 id="settings-behavior-title">Behavior</h2>
            <Field label="Confirm before deleting a solve" hint="Applies to history, solve details, and Ctrl/⌘ Z. Session deletion and replace imports always require confirmation.">{(id, hint) => <Switch id={id} aria-describedby={hint} checked={settings.confirmBeforeDelete} onCheckedChange={(checked) => set('confirmBeforeDelete', checked)} />}</Field>
            <Field label="Require a decimal point" hint="Manual entry only. On: enter 12.34 or 1:02.34. Off: 1234 also means 12.34. DNF and a trailing + for +2 remain supported.">{(id, hint) => <Switch id={id} aria-describedby={hint} checked={settings.manualEntryRequireDecimal} onCheckedChange={(checked) => set('manualEntryRequireDecimal', checked)} />}</Field>
            <div className="settings-note"><h3>Keyboard guide</h3><dl className="settings-shortcut-list"><dt>Space</dt><dd>Hold, then release to start inspection / timing. Hold again during inspection to start the solve.</dd><dt>Any non-modifier key</dt><dd>Stop a running keyboard timer.</dd><dt>Esc</dt><dd>Cancel the keyboard timer or inspection without saving.</dd><dt>Ctrl / ⌘ 1 · 2 · 3</dt><dd>Set the latest solve to OK · +2 · DNF.</dd><dt>Ctrl / ⌘ Z</dt><dd>Delete the latest solve.</dd><dt>Enter</dt><dd>Save a valid manual entry.</dd></dl><p>Timer shortcuts do not run while typing in an input or while a dialog is open. Touch and hold the timer to start on mobile.</p></div>
          </section>}
          {category === 'Data' && <section className="settings-section" aria-labelledby="settings-data-title">
            <h2 id="settings-data-title">Data</h2>
            <p className="settings-note">Sessions and solves are stored locally in this browser (IndexedDB). Back up regularly before clearing browser data. AIR backup and csTimer files can be imported; CSV is export-only.</p>
            <p className="settings-note">Current session: <strong>{session?.name ?? 'No session selected'}</strong>. Session exports use this session; a full backup includes all sessions.</p>
            <DataTools sessionId={session?.id ?? null} sessionName={session?.name ?? 'session'} />
          </section>}
          {category === 'Reset' && <section className="settings-section" aria-labelledby="settings-reset-title">
            <h2 id="settings-reset-title">Reset</h2>
            <div className="settings-note"><h3>Restore default settings</h3><p>Reset timer, appearance, and behavior preferences. Your sessions, solves, and selected session will be kept. This does not clear IndexedDB.</p></div>
            <div className="settings-reset-actions">{confirmReset ? <><p role="status">Restore all settings to their defaults?</p><button type="button" className="btn-danger" onClick={() => { reset(); setConfirmReset(false) }}>Confirm reset</button><button type="button" onClick={() => setConfirmReset(false)}>Cancel</button></> : <button type="button" onClick={() => setConfirmReset(true)}>Reset to defaults</button>}</div>
          </section>}
        </FieldGroup>
      </div>
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string, hintId?: string) => ReactNode }) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  return <FormField orientation="responsive" className="settings-row"><FieldContent className="settings-row-label"><FieldLabel htmlFor={id}>{label}</FieldLabel>{hint && <FieldDescription id={hintId}>{hint}</FieldDescription>}</FieldContent><div className="settings-row-control">{children(id, hintId)}</div></FormField>
}
