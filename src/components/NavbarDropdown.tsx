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
  onChange: (value: string) => void
}

export function NavbarDropdown({ label, value, options, disabled, onChange }: Props) {
  const groups = [...new Set(options.map((option) => option.group))]
  const selected = options.find((option) => option.value === value)
  return <Select value={value} onValueChange={onChange} disabled={disabled}>
    <SelectTrigger className="navbar-dropdown-trigger" aria-label={label} title={selected?.label}
      onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}>
      <SelectValue>{selected?.label}</SelectValue>
    </SelectTrigger>
    <SelectContent position="popper" align="start" aria-label={label}
      onKeyDown={(event) => event.stopPropagation()} onKeyUp={(event) => event.stopPropagation()}>
      {groups.map((group) => <SelectGroup key={group ?? ''}>
        {group && <SelectLabel>{group}</SelectLabel>}
        {options.filter((option) => option.group === group).map((option) =>
          <SelectItem key={option.value} value={option.value} disabled={option.disabled}>{option.label}</SelectItem>,
        )}
      </SelectGroup>)}
    </SelectContent>
  </Select>
}
