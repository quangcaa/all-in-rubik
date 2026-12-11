import { useEffect, useState } from 'react'
import { useSettings } from '../../store/settings'
import { openSettings } from '../../store/settingsDialog'
import { useFocusMode } from '../../components/layout/focusMode'
import { ChevronDownIcon, FullscreenIcon, SettingsIcon, TargetIcon, TimerIcon } from '@rubik/shared/components/layout/icons'
import { Button } from '@rubik/shared/components/ui/button'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@rubik/shared/components/ui/dropdown-menu'

export function TimerActionsMenu() {
  const [fullscreen, setFullscreen] = useState(!!document.fullscreenElement)
  const [error, setError] = useState('')
  const inspection = useSettings((s) => s.inspection)
  const set = useSettings((s) => s.set)
  const manualFocus = useFocusMode((s) => s.manualFocus)
  const setManualFocus = useFocusMode((s) => s.setManualFocus)
  useEffect(() => {
    const change = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])
  const toggleFullscreen = async () => {
    setError('')
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { setError('Full screen is not available in this browser.') }
  }
  return <>
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild><Button variant="icon-action" size="icon" className="navbar-dropdown-trigger border-border !w-9 !justify-center !p-0" aria-label="Timer actions" onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}><ChevronDownIcon /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label="Timer actions" style={{ display: manualFocus ? 'none' : undefined, width: 'max-content', maxWidth: 'calc(100vw - 24px)', minWidth: 0, maxHeight: 'min(240px, var(--radix-dropdown-menu-content-available-height))', overflowY: 'auto' }} onCloseAutoFocus={(event) => { if (useFocusMode.getState().manualFocus) event.preventDefault() }} onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}>
        <DropdownMenuGroup>
          <DropdownMenuCheckboxItem checked={fullscreen} onCheckedChange={() => { void toggleFullscreen() }}><FullscreenIcon />Full Screen</DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem checked={manualFocus} onCheckedChange={setManualFocus}><TargetIcon />Focus Mode</DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem checked={inspection} onCheckedChange={(checked) => set('inspection', checked)}><TimerIcon />Inspection</DropdownMenuCheckboxItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={openSettings}><SettingsIcon />Settings</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    {error && <span className="timer-actions-error" role="status">{error}</span>}
  </>
}
