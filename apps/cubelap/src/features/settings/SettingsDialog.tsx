import { lazy, Suspense, useEffect } from 'react'
import { Dialog, DialogContent, DialogTitle } from '@rubik/shared/components/ui/dialog'
import { useModalCount } from '@rubik/shared/components/Modal'
import { closeSettings, useSettingsDialog } from '../../store/settingsDialog'
import './settings.css'

const SettingsPage = lazy(() => import('./SettingsPage'))

export function SettingsDialog() {
  const open = useSettingsDialog((s) => s.open)
  useEffect(() => {
    if (!open) return
    useModalCount.setState((state) => ({ count: state.count + 1 }))
    return () => { useModalCount.setState((state) => ({ count: Math.max(0, state.count - 1) })) }
  }, [open])
  return <Dialog open={open} onOpenChange={(next) => { if (!next) closeSettings() }}>
    <DialogContent showCloseButton={false} aria-describedby={undefined} className="settings-dialog" onEscapeKeyDown={(event) => event.stopPropagation()}>
      <Suspense fallback={<DialogTitle className="settings-dialog-loading">Settings</DialogTitle>}>
        <SettingsPage title={<DialogTitle asChild><h1>Settings</h1></DialogTitle>} onClose={closeSettings} />
      </Suspense>
    </DialogContent>
  </Dialog>
}
