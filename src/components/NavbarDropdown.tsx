import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from './ui/select'

interface Option {
  value: string
  label: string
  disabled?: boolean
  group?: string
}

interface Props {
  label: string
  value: string
  options: Option[]
  disabled?: boolean
  maxWidth?: number
  onChange: (value: string) => void
}

export function NavbarDropdown({ label, value, options, disabled, maxWidth, onChange }: Props) {
  const groups = [...new Set(options.map((option) => option.group))]
  const selected = options.find((option) => option.value === value)
  return <Select value={value} onValueChange={onChange} disabled={disabled}>
    <SelectTrigger className="navbar-dropdown-trigger" aria-label={label} title={selected?.label}
      style={maxWidth ? { maxWidth: `min(${maxWidth}px, 100%)` } : undefined}
      onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}>
      <SelectValue>{selected?.label}</SelectValue>
    </SelectTrigger>
    <SelectContent position="popper" align="start" aria-label={label}
      className="[&_[data-position=popper]]:!min-w-0 [&_[data-position=popper]]:!h-auto [&_[data-position=popper]]:max-h-[inherit] [&_[data-position=popper]]:p-1"
      style={{ width: maxWidth ? `min(${maxWidth}px, calc(100vw - 24px))` : 'max-content', maxWidth: 'calc(100vw - 24px)', minWidth: 0, maxHeight: 'min(240px, var(--radix-select-content-available-height))' }}
      onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}>
      {groups.map((group) => <SelectGroup key={group ?? ''} className="p-0">
        {group && <SelectLabel className="truncate font-medium" title={group}>{group}</SelectLabel>}
        {options.filter((option) => option.group === group).map((option) =>
          <SelectItem key={option.value} value={option.value} disabled={option.disabled} title={option.label}
            className="[&>span:last-child]:min-w-0 [&>span:last-child]:flex-1 [&>span:last-child]:overflow-hidden">
            <span className="block min-w-0 truncate">{option.label}</span>
          </SelectItem>,
        )}
      </SelectGroup>)}
    </SelectContent>
  </Select>
}
