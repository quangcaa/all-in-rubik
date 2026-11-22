import { useEffect, useState } from 'react'

export function HardwareTimerControls({ mode, status, locked, notice, error, inspection, onInspection, onConnect, onDisconnect }: {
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
