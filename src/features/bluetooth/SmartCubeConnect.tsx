import { useState } from 'react'
import { confirmDialog } from '../../components/dialogs'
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

  if (!isWebBluetoothSupported()) {
    return (
      <p className="text-xs text-amber-500">
        This browser does not support Web Bluetooth. Use Chrome or Edge (desktop, Android). On iOS you can use the Bluefy app.
      </p>
    )
  }

  return (
    <div className={`flex flex-wrap items-center gap-2 text-sm ${compact ? '' : 'card'}`}>
      {status === 'connected' ? (
        <>
          <span className="chip bg-emerald-500/15 text-emerald-500">Connected</span>
          <span className="font-medium">{name}</span>
          {hardware && <span className="text-xs text-slate-500">{hardware}</span>}
          {battery != null && (
            <span className={`text-xs ${battery < 20 ? 'text-rose-500' : 'text-slate-500'}`}>Battery {battery}%</span>
          )}
          <button className="btn-ghost" disabled={locked || busy} onClick={() => void calibrate()} title="Only use when the physical cube is solved">
            Mark solved
          </button>
          <button className="btn-ghost text-rose-500" disabled={locked || busy} onClick={() => void act(disconnectSmartCube)}>
            Disconnect
          </button>
        </>
      ) : (
        <>
          <button className="btn-primary" disabled={locked || busy || status === 'connecting'} onClick={() => void connect('gan')}>
            {status === 'connecting' ? 'Connecting…' : 'Connect GAN'}
          </button>
          <button className="btn-ghost border border-slate-300 dark:border-slate-700" disabled={locked || busy || status === 'connecting'} onClick={() => void connect('cubing')}>
            GiiKER / GoCube / other
          </button>
        </>
      )}
      {(error || actionError) && <p role="alert" className="w-full text-xs text-rose-500">{error || actionError}</p>}
    </div>
  )
}
