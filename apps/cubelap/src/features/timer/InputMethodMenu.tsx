import type { TimerInput } from '../../store/settings'
import { ChevronDownIcon } from '@rubik/shared/components/layout/icons'
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@rubik/shared/components/ui/dropdown-menu'
import { INPUT_METHODS } from './input-methods'
import { InputMethodIcon } from './input-method-icons'

export function InputMethodMenu({ value, smartCompatible, onChange }: { value: TimerInput; smartCompatible: boolean; onChange: (value: TimerInput) => void }) {
  const current = INPUT_METHODS.find((method) => method.value === value)
  return <DropdownMenu modal={false}>
    <DropdownMenuTrigger className="navbar-dropdown-trigger puzzle-trigger pointer-coarse:min-h-11" aria-label="Timer input method" title={current?.label}
      onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}>
      <InputMethodIcon input={value} className="puzzle-icon" />
      <ChevronDownIcon className="size-4" />
    </DropdownMenuTrigger>
    <DropdownMenuContent aria-label="Timer input method" align="start" className="puzzle-grid-menu"
      onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}>
      <DropdownMenuRadioGroup value={value} aria-label="Timer input methods" className="puzzle-grid"
        onValueChange={(next) => onChange(next as TimerInput)}>
        {INPUT_METHODS.map((method) => (
          <DropdownMenuRadioItem key={method.value} value={method.value} aria-label={method.label} title={method.label} textValue={method.label}
            disabled={method.value === 'smartcube' && !smartCompatible} className="puzzle-tile">
            <InputMethodIcon input={method.value} className="puzzle-icon" />
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>
}
