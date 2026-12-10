import { create } from 'zustand'
import { promptDialog } from '@rubik/shared/components/dialogs'
import type { KPattern, KPuzzle } from 'cubing/kpuzzle'

/**
 * Adapter smart cube dùng chung cho mọi trang.
 * - GAN (Gen2/3/4, 356i, 12 ui…): dùng gan-web-bluetooth, có pin, facelets, timestamp phần cứng.
 * - Hãng khác (GiiKER, GoCube, GAN đời cũ): dùng cubing/bluetooth.
 * Trạng thái cube được theo dõi bằng KPattern của 3x3x3.
 */
export type SmartDriver = 'gan' | 'cubing'
export type SmartStatus = 'disconnected' | 'connecting' | 'connected'

export interface SmartMove {
  move: string
  /** Mốc thời gian theo đồng hồ máy (performance.now) */
  timestamp: number
}

type MoveListener = (m: SmartMove, pattern: KPattern) => void

interface SmartCubeState {
  status: SmartStatus
  driver: SmartDriver | null
  name: string | null
  battery: number | null
  hardware: string | null
  error: string | null
  /** Tăng mỗi khi trạng thái cube đổi, để UI re-render */
  version: number
}

export const useSmartCube = create<SmartCubeState>(() => ({
  status: 'disconnected',
  driver: null,
  name: null,
  battery: null,
  hardware: null,
  error: null,
  version: 0,
}))

const SOLVED_FACELETS = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB'

let kpuzzle: KPuzzle | null = null
let pattern: KPattern | null = null
let disconnectFn: (() => Promise<void> | void) | null = null
let resetHardware: (() => Promise<void>) | null = null
const listeners = new Set<MoveListener>()

export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator
}

async function getKPuzzle(): Promise<KPuzzle> {
  if (!kpuzzle) {
    const { cube3x3x3 } = await import('cubing/puzzles')
    kpuzzle = await cube3x3x3.kpuzzle()
  }
  return kpuzzle
}

export function onSmartMove(l: MoveListener): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function currentPattern(): KPattern | null {
  return pattern
}

export function isPatternSolved(p: KPattern | null = pattern): boolean {
  return !!p && p.experimentalIsSolved({ ignorePuzzleOrientation: true, ignoreCenterOrientation: true })
}

function bump() {
  useSmartCube.setState((s) => ({ version: s.version + 1 }))
}

function handleMove(move: string, timestamp: number) {
  if (!pattern) return
  try {
    pattern = pattern.applyMove(move)
  } catch {
    return
  }
  const p = pattern
  listeners.forEach((l) => l({ move, timestamp }, p))
  bump()
}

/** Coi trạng thái hiện tại của cube là đã giải (dùng khi app bị lệch so với cube thật) */
export async function markSolved() {
  const kp = await getKPuzzle()
  pattern = kp.defaultPattern()
  await resetHardware?.()
  bump()
}

async function connectGan() {
  const { connectGanCube } = await import('gan-web-bluetooth')
  const conn = await connectGanCube(async (device, isFallback) => {
    if (!isFallback) return null
    // Một số trình duyệt không đọc được MAC: hỏi người dùng (được lưu lại cho lần sau)
    const key = `air-mac-${device.name ?? device.id}`
    const saved = localStorage.getItem(key)
    const mac = await promptDialog('Enter the cube MAC address (see the GAN app), format AA:BB:CC:DD:EE:FF', saved ?? '')
    if (mac) localStorage.setItem(key, mac.trim())
    return mac?.trim() || null
  })

  const sub = conn.events$.subscribe((e) => {
    switch (e.type) {
      case 'MOVE':
        handleMove(e.move, e.localTimestamp ?? performance.now())
        break
      case 'FACELETS':
        // Đồng bộ lại khi cube báo đã giải (tránh lệch do mất gói BLE)
        if (e.facelets === SOLVED_FACELETS && pattern && !isPatternSolved()) {
          getKPuzzle().then((kp) => {
            pattern = kp.defaultPattern()
            bump()
          })
        }
        break
      case 'BATTERY':
        useSmartCube.setState({ battery: e.batteryLevel })
        break
      case 'HARDWARE':
        useSmartCube.setState({ hardware: [e.hardwareName, e.softwareVersion].filter(Boolean).join(' ') || null })
        break
      case 'DISCONNECT':
        cleanup()
        break
    }
  })

  disconnectFn = async () => {
    sub.unsubscribe()
    await conn.disconnect()
  }
  resetHardware = () => conn.sendCubeCommand({ type: 'REQUEST_RESET' })
  useSmartCube.setState({ name: conn.deviceName })
  await conn.sendCubeCommand({ type: 'REQUEST_HARDWARE' })
  await conn.sendCubeCommand({ type: 'REQUEST_FACELETS' })
  await conn.sendCubeCommand({ type: 'REQUEST_BATTERY' })
}

async function connectCubing() {
  const { connectSmartPuzzle } = await import('cubing/bluetooth')
  const puzzle = await connectSmartPuzzle()
  try {
    pattern = await puzzle.getPattern()
  } catch {
    // Một số cube không hỗ trợ đọc trạng thái: giả định đã giải
  }
  puzzle.addAlgLeafListener((e) => handleMove(e.latestAlgLeaf.toString(), performance.now()))
  disconnectFn = () => puzzle.disconnect()
  resetHardware = null
  useSmartCube.setState({ name: puzzle.name() ?? 'Smart cube' })
}

export async function connectSmartCube(driver: SmartDriver) {
  if (!isWebBluetoothSupported()) {
    useSmartCube.setState({ error: 'This browser does not support Web Bluetooth. Use Chrome/Edge on desktop or Android.' })
    return
  }
  useSmartCube.setState({ status: 'connecting', error: null, driver })
  try {
    const kp = await getKPuzzle()
    pattern = kp.defaultPattern()
    if (driver === 'gan') await connectGan()
    else await connectCubing()
    useSmartCube.setState({ status: 'connected' })
    bump()
  } catch (err) {
    cleanup()
    const msg = err instanceof Error ? err.message : String(err)
    useSmartCube.setState({ error: /cancel/i.test(msg) ? null : msg })
  }
}

function cleanup() {
  disconnectFn = null
  resetHardware = null
  useSmartCube.setState({ status: 'disconnected', name: null, battery: null, hardware: null, driver: null })
}

export async function disconnectSmartCube() {
  try {
    await disconnectFn?.()
  } finally {
    cleanup()
  }
}

/** Trạng thái sau khi áp scramble lên cube đã giải, để biết người dùng đã xáo đúng chưa */
export async function scrambledPattern(scramble: string): Promise<KPattern> {
  const kp = await getKPuzzle()
  return kp.defaultPattern().applyAlg(scramble)
}
