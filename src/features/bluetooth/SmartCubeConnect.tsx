import { connectSmartCube, disconnectSmartCube, isWebBluetoothSupported, markSolved, useSmartCube } from './smartCube'

/** Thanh kết nối smart cube: chọn driver, hiện tên, pin, phần cứng */
export function SmartCubeConnect({ compact }: { compact?: boolean }) {
  const { status, name, battery, hardware, error } = useSmartCube()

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
          <button className="btn-ghost" onClick={() => markSolved()} title="Mark the current state as solved">
            Mark solved
          </button>
          <button className="btn-ghost text-rose-500" onClick={() => disconnectSmartCube()}>
            Disconnect
          </button>
        </>
      ) : (
        <>
          <button className="btn-primary" disabled={status === 'connecting'} onClick={() => connectSmartCube('gan')}>
            {status === 'connecting' ? 'Connecting…' : 'Connect GAN'}
          </button>
          <button className="btn-ghost border border-slate-300 dark:border-slate-700" disabled={status === 'connecting'} onClick={() => connectSmartCube('cubing')}>
            GiiKER / GoCube / other
          </button>
          <span className="text-xs text-slate-500">The cube must be solved when connecting.</span>
        </>
      )}
      {error && <p className="w-full text-xs text-rose-500">{error}</p>}
    </div>
  )
}
