import type { TimerInput } from '../../store/settings'

export const INPUT_METHODS: { value: TimerInput; label: string }[] = [
  { value: 'timer', label: 'Keyboard / Touch' },
  { value: 'smartcube', label: 'Smart Cube' },
  { value: 'smarttimer', label: 'Smart Timer' },
  { value: 'typing', label: 'Typing' },
]
