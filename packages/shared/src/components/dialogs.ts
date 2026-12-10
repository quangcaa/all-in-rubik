import { create } from 'zustand'

export type DialogRequest = { id: number; title: string; message: string; initialValue?: string; resolve: (value: string | null) => void }
let nextId = 0
export const useDialogs = create<{ requests: DialogRequest[] }>(() => ({ requests: [] }))

function request(title: string, message: string, initialValue?: string) {
  return new Promise<string | null>((resolve) => {
    useDialogs.setState((s) => ({ requests: [...s.requests, { id: nextId++, title, message, initialValue, resolve }] }))
  })
}

export async function confirmDialog(message: string, title = 'Confirm deletion') {
  return (await request(title, message)) !== null
}

export function promptDialog(message: string, initialValue = '', title = 'Cube MAC address') {
  return request(title, message, initialValue)
}
