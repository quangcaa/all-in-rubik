import { useEffect, useState } from 'react'
import type { TimerPhase } from './useTimer'

export function HardwareTimerControls({ mode, status, phase = 'idle', locked, notice, error, inspection, onInspection, onConnect, onDisconnect }: {
  phase?: TimerPhase
  mode: 'stackmat' | 'smarttimer'
  status: 'disconnected' | 'connecting' | 'connected'
  locked: boolean
  notice: string
  error: string
  inspection: boolean
  onInspection: () => void
  onConnect: (deviceId: string) => Promise<void>
  onDisconnect: () => Promise<void>
}) {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [device, setDevice] = useState('')
  useEffect(() => {
    if (mode !== 'stackmat' || !navigator.mediaDevices?.enumerateDevices) return
    let disposed = false
    const update = () => {
      void navigator.mediaDevices.enumerateDevices().then((list) => {
        if (!disposed) setDevices(list.filter((item) => item.kind === 'audioinput'))
      }).catch(() => {})
    }
    update()
    navigator.mediaDevices.addEventListener('devicechange', update)
    return () => { disposed = true; navigator.mediaDevices.removeEventListener('devicechange', update) }
  }, [mode, status])
  const bluetoothUnavailable = mode === 'smarttimer' && !('bluetooth' in navigator)
  if (mode === 'smarttimer') return (
    <div className="smart-device-panel smart-device-wide" aria-label="Smart timer">
      <div className="smart-device-grid">
        <div className="smart-device-visual">
          <svg viewBox="0 0 200 44" strokeWidth="2" className={`smart-timer-visual phase-${phase}${status === 'connected' ? '' : ' is-disconnected'}`} role="img" aria-label={`Smart timer: ${status === 'connected' ? phase : status}`}>
            <rect x="1" y="1" width="198" height="42" rx="21" />
            <circle cx="22" cy="22" r="15" className="smart-timer-pad" />
            <circle cx="178" cy="22" r="15" className="smart-timer-pad" />
            <rect x="80" y="15" width="40" height="14" rx="4" />
            {phase === 'running' && <g className="smart-timer-running">{[92, 100, 108].map((cx) => <circle key={cx} cx={cx} cy="22" r="1.75" />)}</g>}
          </svg>
        </div>
        <div className="smart-device-controls">
          <span className={`smart-device-status is-${status}`} role="status" aria-label={`Bluetooth: ${status}`} title={status}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m7 7 10 10-5 4V3l5 4L7 17" /></svg>
          </span>
          <details className="smart-device-options" onKeyDown={(event) => { if (event.key === 'Escape') { event.currentTarget.open = false; event.currentTarget.querySelector('summary')?.focus() } }} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) event.currentTarget.open = false }}>
            <summary aria-label="Smart timer options" title="Smart timer options">···</summary>
            <div className="smart-device-menu">
              <span className="smart-device-menu-label">GAN Smart Timer</span>
              {status === 'connected' ? <>
                {inspection && <button type="button" disabled={locked} onClick={onInspection}>Inspection</button>}
                <button type="button" disabled={locked} onClick={() => void onDisconnect()}>Disconnect</button>
              </> : <button type="button" disabled={locked || status === 'connecting' || bluetoothUnavailable} onClick={() => void onConnect(device)}>Connect GAN Timer</button>}
            </div>
          </details>
        </div>
        {status !== 'connected' && <div className="smart-device-action"><button type="button" className="timer-mode-button smart-device-connect" disabled={locked || status === 'connecting' || bluetoothUnavailable} onClick={() => void onConnect(device)}>{status === 'connecting' ? 'Connecting...' : 'Connect'}</button></div>}
      </div>
      {notice && <p className="timer-mode-hint" role="status">{notice}</p>}
      {(error || bluetoothUnavailable) && <p className="timer-mode-error" role="alert">{error || 'Web Bluetooth requires a supported Chrome or Edge browser.'}</p>}
    </div>
  )
  return (
    <div className="hardware-timer-controls">
      <div className="flex flex-wrap items-center justify-center gap-2">
        {mode === 'stackmat' && <select className="select" aria-label="StackMat audio input" value={device} disabled={locked || status !== 'disconnected'} onChange={(event) => setDevice(event.target.value)}>
          <option value="">Default audio input</option>
          {devices.filter((item) => item.deviceId !== 'default' && item.deviceId !== 'communications').map((item, i) => <option key={item.deviceId} value={item.deviceId}>{item.label || `Audio input ${i + 1}`}</option>)}
        </select>}
        {status === 'connected' ? <>
          <span className="sr-only" role="status">Connected</span>
          {inspection && <button className="timer-mode-button" disabled={locked} onClick={onInspection}>Inspection</button>}
          <button className="timer-mode-button" disabled={locked} onClick={() => void onDisconnect()}>Disconnect</button>
        </> : <button className="timer-mode-button" disabled={locked || status === 'connecting' || bluetoothUnavailable} onClick={() => void onConnect(device)}>
          {status === 'connecting' ? 'Connecting...' : mode === 'stackmat' ? 'Connect StackMat' : 'Connect GAN Timer'}
        </button>}
        {notice && <span className="timer-mode-hint" role="status">{notice}</span>}
      </div>
      {(error || bluetoothUnavailable) && <p className="timer-mode-error" role="alert">{error || 'Web Bluetooth requires a supported Chrome or Edge browser.'}</p>}
    </div>
  )
}
