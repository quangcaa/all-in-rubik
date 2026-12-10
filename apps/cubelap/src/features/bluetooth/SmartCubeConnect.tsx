import { useState } from 'react'
import { confirmDialog } from '@rubik/shared/components/dialogs'
import { SmartCubeVisual } from './smart-cube-visual'
import { connectSmartCube, disconnectSmartCube, isWebBluetoothSupported, markSolved, useSmartCube } from './smartCube'

/** Thanh kết nối smart cube: chọn driver, hiện tên, pin, phần cứng */
export function SmartCubeConnect({ compact, locked = false, confirmSolved = false }: { compact?: boolean; locked?: boolean; confirmSolved?: boolean }) {
  const { status, name, battery, hardware, error } = useSmartCube()
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const act = async (action: () => Promise<void>) => {
    if (locked || busy) return
    setBusy(true)
    setActionError('')
    try { await action() } catch { setActionError('Could not update the cube. Try again.') }
    finally { setBusy(false) }
  }
  const connect = (driver: 'gan' | 'cubing') => act(async () => {
    if (confirmSolved && !await confirmDialog('Is your physical cube solved? Solve it before connecting so the displayed state matches your cube.')) return
    await connectSmartCube(driver)
  })
  const calibrate = () => act(async () => {
    if (confirmSolved && !await confirmDialog('Only mark as solved if your physical cube is fully solved. Recalibrate now?')) return
    await markSolved()
  })
  const supported = isWebBluetoothSupported()
  const connected = status === 'connected'
  const disabled = locked || busy || status === 'connecting'
  const statusLabel = connected ? 'Connected' : status === 'connecting' ? 'Connecting…' : 'Disconnected'

  if (compact) return (
    <div className="smart-device-panel" aria-label="Smart cube">
      <div className="smart-device-grid">
        <div className="smart-device-visual"><SmartCubeVisual /></div>
        <div className="smart-device-controls">
          {connected && battery != null && <span className={`smart-device-battery${battery < 20 ? ' is-low' : ''}`} aria-label={`Battery ${battery}%`} title={`Battery ${battery}%`}>{battery}%</span>}
          <span className={`smart-device-status is-${status}`} role="status" aria-label={`Bluetooth: ${statusLabel}`} title={statusLabel}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m7 7 10 10-5 4V3l5 4L7 17" /></svg>
          </span>
          <details className="smart-device-options" onKeyDown={(event) => { if (event.key === 'Escape') { event.currentTarget.open = false; event.currentTarget.querySelector('summary')?.focus() } }} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) event.currentTarget.open = false }}>
            <summary aria-label="Smart cube options" title="Smart cube options">···</summary>
            <div className="smart-device-menu">
              <span className="smart-device-menu-label">{connected ? name : 'Smart cube'}{connected && hardware ? ` · ${hardware}` : ''}</span>
              {connected ? <>
                <button type="button" disabled={locked || busy} onClick={() => void calibrate()} title="Only use when the physical cube is solved">Mark solved</button>
                <button type="button" disabled={locked || busy} onClick={() => void act(disconnectSmartCube)}>Disconnect</button>
              </> : <>
                <button type="button" disabled={disabled || !supported} onClick={() => void connect('gan')}>Connect GAN</button>
                <button type="button" disabled={disabled || !supported} onClick={() => void connect('cubing')}>GiiKER / GoCube / other</button>
              </>}
            </div>
          </details>
        </div>
        {!connected && <div className="smart-device-action">
          <button type="button" className="timer-mode-button smart-device-connect" disabled={disabled || !supported} onClick={() => void connect('gan')}>{status === 'connecting' ? 'Connecting…' : 'Connect'}</button>
          <button type="button" className="smart-device-driver" disabled={disabled || !supported} onClick={() => void connect('cubing')}>GiiKER / GoCube / other</button>
        </div>}
      </div>
      {!supported && <p className="timer-mode-error" role="alert">This browser does not support Web Bluetooth. Use Chrome or Edge (desktop, Android). On iOS you can use the Bluefy app.</p>}
      {(error || actionError) && <p role="alert" className="timer-mode-error">{error || actionError}</p>}
    </div>
  )

  if (!supported) return <p className="text-xs text-amber-500">This browser does not support Web Bluetooth. Use Chrome or Edge (desktop, Android). On iOS you can use the Bluefy app.</p>

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm card">
      {connected ? (
        <>
          <span className="chip bg-emerald-500/15 text-emerald-500">Connected</span>
          <span className="font-medium">{name}</span>
          {hardware && <span className="text-xs text-slate-500">{hardware}</span>}
          {battery != null && <span className={`text-xs ${battery < 20 ? 'text-rose-500' : 'text-slate-500'}`}>Battery {battery}%</span>}
          <button className="btn-ghost" disabled={locked || busy} onClick={() => void calibrate()} title="Only use when the physical cube is solved">Mark solved</button>
          <button className="btn-ghost text-rose-500" disabled={locked || busy} onClick={() => void act(disconnectSmartCube)}>Disconnect</button>
        </>
      ) : (
        <>
          <button className="btn-primary" disabled={disabled} onClick={() => void connect('gan')}>{status === 'connecting' ? 'Connecting…' : 'Connect GAN'}</button>
          <button className="btn-ghost border border-slate-300 dark:border-slate-700" disabled={disabled} onClick={() => void connect('cubing')}>GiiKER / GoCube / other</button>
        </>
      )}
      {(error || actionError) && <p role="alert" className="w-full text-xs text-rose-500">{error || actionError}</p>}
    </div>
  )
}
