import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSettings } from '../../store/settings'
import { useFocusMode } from '../../components/layout/focusMode'
import { ChevronDownIcon, FullscreenIcon, SettingsIcon } from '../../components/layout/icons'
import { Button } from '../../components/ui/button'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '../../components/ui/dropdown-menu'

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
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label="Timer actions" onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}><ChevronDownIcon /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label="Timer actions" style={{ width: 'max-content', maxWidth: 'calc(100vw - 24px)', minWidth: 0, maxHeight: 'min(240px, var(--radix-dropdown-menu-content-available-height))', overflowY: 'auto' }} onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}>
        <DropdownMenuGroup>
          <DropdownMenuLabel>Workspace</DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => { void toggleFullscreen() }}><FullscreenIcon />{fullscreen ? 'Exit Full Screen' : 'Full Screen'}</DropdownMenuItem>
          <DropdownMenuCheckboxItem checked={manualFocus} onCheckedChange={setManualFocus}>Focus Mode</DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem checked={inspection} onCheckedChange={(checked) => set('inspection', checked)}>Inspection</DropdownMenuCheckboxItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup><DropdownMenuItem asChild><Link to="/settings"><SettingsIcon />Timer Settings</Link></DropdownMenuItem></DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
    {error && <span className="timer-actions-error" role="status">{error}</span>}
  </>
}
