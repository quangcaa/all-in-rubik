import { useMemo, useState, type ReactNode } from 'react'
import { useCurrentSession } from '../timer/useCurrentSession'
import { DataTools } from '../stats/StatsPage'
import { DEFAULT_SETTINGS, useSettings, type ScramblePreview, type Theme, type TimerInput } from '../../store/settings'

const AVG_OPTIONS = [5, 12, 50, 100, 1000]

const THEME_LABEL: Record<Theme, string> = { dark: 'Dark', light: 'Light' }
const RUNNING_LABEL: Record<'full' | 'seconds' | 'hidden', string> = {
  full: 'Full (0.01s)',
  seconds: 'Seconds only',
  hidden: 'Hidden (show "Solving")',
}
const INPUT_LABEL: Record<TimerInput, string> = {
  timer: 'Timer with Space / touch',
  typing: 'Type time with keyboard',
  smartcube: 'Smart cube (Bluetooth)',
}
const PREVIEW_LABEL: Record<ScramblePreview, string> = {
  '2D': '2D image',
  '3D': '3D cube',
  off: 'Off',
}

export default function SettingsPage() {
  const settings = useSettings()
  const set = useSettings((s) => s.set)
  const reset = useSettings((s) => s.reset)
  const { session } = useCurrentSession()
  const [confirmReset, setConfirmReset] = useState(false)

  const changed = useMemo(
    () => (Object.keys(DEFAULT_SETTINGS) as (keyof typeof DEFAULT_SETTINGS)[]).some((k) => {
      const a = settings[k]
      const b = DEFAULT_SETTINGS[k]
      return Array.isArray(a) && Array.isArray(b) ? a.join() !== b.join() : a !== b
    }),
    [settings],
  )

  const toggleAverage = (n: number) => {
    const has = settings.averages.includes(n)
    if (has && settings.averages.length === 1) return
    const next = has ? settings.averages.filter((v) => v !== n) : [...settings.averages, n].sort((a, b) => a - b)
    set('averages', next)
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold">Settings</h1>
        {confirmReset ? (
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-500">Reset to defaults?</span>
            <button
              className="btn-danger"
              onClick={() => {
                reset()
                setConfirmReset(false)
              }}
            >
              Confirm
            </button>
            <button className="btn-ghost" onClick={() => setConfirmReset(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button className="btn-ghost" disabled={!changed} onClick={() => setConfirmReset(true)}>
            Reset to defaults
          </button>
        )}
      </div>

      <section className="card flex flex-col gap-4">
        <h2 className="font-semibold">Appearance</h2>

        <Field label="Theme" hint="Dark mode is easier on the eyes during long sessions.">
          <div className="flex gap-2">
            {(Object.keys(THEME_LABEL) as Theme[]).map((t) => (
              <button
                key={t}
                className={chipClass(settings.theme === t)}
                onClick={() => set('theme', t)}
              >
                {THEME_LABEL[t]}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Language" hint="Interface language. Vietnamese is not available yet.">
          <select className="input" value={settings.language} onChange={(e) => set('language', e.target.value as 'vi' | 'en')}>
            <option value="en">English</option>
            <option value="vi" disabled>
              Vietnamese (coming soon)
            </option>
          </select>
        </Field>

        <Field label="Cube animation speed" hint={`${settings.animationSpeed.toFixed(2)}× — used for the 3D cube in Learn and Trainer.`}>
          <input
            type="range"
            min={0.25}
            max={3}
            step={0.05}
            value={settings.animationSpeed}
            onChange={(e) => set('animationSpeed', Number(e.target.value))}
            className="w-full max-w-xs accent-indigo-500"
          />
        </Field>
      </section>

      <section className="card flex flex-col gap-4">
        <h2 className="font-semibold">Timer</h2>

        <Field label="Inspection (15 seconds)" hint="WCA rules: over 15s adds +2 seconds, over 17s is a DNF.">
          <input
            type="checkbox"
            checked={settings.inspection}
            onChange={(e) => set('inspection', e.target.checked)}
            className="h-4 w-4 accent-indigo-500"
          />
        </Field>

        <Field label="8s and 12s alerts" hint="Audible alerts when inspection is about to end.">
          <input
            type="checkbox"
            checked={settings.inspectionAlerts}
            disabled={!settings.inspection}
            onChange={(e) => set('inspectionAlerts', e.target.checked)}
            className="h-4 w-4 accent-indigo-500 disabled:opacity-50"
          />
        </Field>

        <Field label="Space hold time" hint="Hold long enough before releasing to start (0.3s like csTimer).">
          <div className="flex flex-wrap items-center gap-2">
            {[0, 300, 550].map((ms) => (
              <button key={ms} className={chipClass(settings.holdTime === ms)} onClick={() => set('holdTime', ms)}>
                {ms === 0 ? 'No hold' : `${(ms / 1000).toFixed(2)}s`}
              </button>
            ))}
            <input
              type="number"
              min={0}
              max={2000}
              step={50}
              value={settings.holdTime}
              onChange={(e) => set('holdTime', Math.min(2000, Math.max(0, Number(e.target.value) || 0)))}
              className="input w-24"
              aria-label="Space hold time (ms)"
            />
            <span className="text-xs text-slate-500">ms</span>
          </div>
        </Field>

        <Field label="Precision" hint="Show 2 digits (0.01s) or 3 digits (0.001s).">
          <div className="flex gap-2">
            {([2, 3] as const).map((p) => (
              <button key={p} className={chipClass(settings.precision === p)} onClick={() => set('precision', p)}>
                {p === 2 ? '0.01s' : '0.001s'}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Display while running" hint="Hiding the time helps you stay focused and avoid distractions.">
          <select
            className="input"
            value={settings.runningDisplay}
            onChange={(e) => set('runningDisplay', e.target.value as 'full' | 'seconds' | 'hidden')}
          >
            {(Object.keys(RUNNING_LABEL) as (keyof typeof RUNNING_LABEL)[]).map((k) => (
              <option key={k} value={k}>
                {RUNNING_LABEL[k]}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Input method" hint="Smart cube requires a Bluetooth connection on the Timer page.">
          <select className="input" value={settings.timerInput} onChange={(e) => set('timerInput', e.target.value as TimerInput)}>
            {(Object.keys(INPUT_LABEL) as TimerInput[]).map((k) => (
              <option key={k} value={k}>
                {INPUT_LABEL[k]}
              </option>
            ))}
          </select>
        </Field>
      </section>

      <section className="card flex flex-col gap-4">
        <h2 className="font-semibold">Scramble</h2>

        <Field label="Scramble preview" hint="2D is lighter; 3D is more visual but loads cubing.js.">
          <select
            className="input"
            value={settings.scramblePreview}
            onChange={(e) => set('scramblePreview', e.target.value as ScramblePreview)}
          >
            {(Object.keys(PREVIEW_LABEL) as ScramblePreview[]).map((k) => (
              <option key={k} value={k}>
                {PREVIEW_LABEL[k]}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Scramble font size" hint={`${settings.scrambleFontSize}px`}>
          <input
            type="range"
            min={14}
            max={40}
            step={1}
            value={settings.scrambleFontSize}
            onChange={(e) => set('scrambleFontSize', Number(e.target.value))}
            className="w-full max-w-xs accent-indigo-500"
          />
        </Field>
      </section>

      <section className="card flex flex-col gap-3">
        <h2 className="font-semibold">Displayed averages</h2>
        <p className="text-sm text-slate-500">Choose which averages (aoN) appear on the Timer page. At least one must stay selected.</p>
        <div className="flex flex-wrap gap-2">
          {AVG_OPTIONS.map((n) => (
            <button
              key={n}
              className={chipClass(settings.averages.includes(n))}
              onClick={() => toggleAverage(n)}
              aria-pressed={settings.averages.includes(n)}
            >
              ao{n}
            </button>
          ))}
        </div>
      </section>

      <DataTools sessionId={session?.id ?? null} sessionName={session?.name ?? 'session'} />
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 border-t border-slate-100 pt-4 first:border-0 first:pt-0 dark:border-slate-800">
      <div className="text-sm font-medium">{label}</div>
      {hint && <div className="text-xs text-slate-500">{hint}</div>}
      <div className="mt-1">{children}</div>
    </div>
  )
}

const chipClass = (active: boolean) =>
  `chip border px-3 py-1 ${
    active
      ? 'border-indigo-500 bg-indigo-600 text-white'
      : 'border-slate-300 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
  }`
