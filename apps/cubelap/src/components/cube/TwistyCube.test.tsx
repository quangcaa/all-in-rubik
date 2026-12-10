// @vitest-environment happy-dom
import { act, createRef, StrictMode } from 'react'
import type { TwistyCubeHandle } from '@rubik/shared/components/cube/TwistyCube'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, expect, it, vi } from 'vitest'
import { TwistyCube } from '@rubik/shared/components/cube/TwistyCube'
import type { PuzzleID, TwistyPlayer } from 'cubing/twisty'
import { puzzles } from 'cubing/puzzles'
import { LastSolveModule } from '../../features/timer/TimerModules'
import type { Solve } from '@rubik/shared/lib/types'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
vi.stubGlobal('IntersectionObserver', class {
  callback: (entries: unknown[], observer: unknown) => void
  constructor(callback: (entries: unknown[], observer: unknown) => void) { this.callback = callback }
  observe(target: Element) { queueMicrotask(() => this.callback([{ target, isIntersecting: true, intersectionRect: { height: 100 } }], this)) }
  unobserve() {}
  disconnect() {}
})
const host = document.createElement('div')
document.body.append(host)
const root = createRoot(host)
afterEach(async () => { await act(async () => root.render(null)) })
afterAll(async () => {
  await act(async () => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
})

function descendants(node: Node): Element[] {
  const shadow = (node as Node & { shadow?: ShadowRoot }).shadow
  return [...Array.from(node.childNodes).flatMap((child) => child instanceof Element
    ? [child, ...descendants(child)] : []), ...(shadow ? descendants(shadow) : [])]
}

async function expectColors(player: TwistyPlayer, puzzleID: PuzzleID, scramble: string) {
  const kpuzzle = await puzzles[puzzleID].kpuzzle()
  const expected = kpuzzle.defaultPattern().applyAlg(scramble)
  await vi.waitFor(() => {
    const puzzle = descendants(player).find((element) => element.tagName.toLowerCase() === 'twisty-2d-puzzle') as Element & { kpuzzle: typeof kpuzzle; svgWrapper: { originalColors: Record<string, string>; gradients: Record<string, Element> } }
    expect(puzzle).toBeDefined()
    expect(puzzle.kpuzzle).toBe(kpuzzle)
    const { originalColors, gradients } = puzzle.svgWrapper
    for (const orbit of kpuzzle.definition.orbits) {
      const data = expected.patternData[orbit.orbitName]
      for (let i = 0; i < orbit.numPieces; i++) {
        for (let o = 0; o < orbit.numOrientations; o++) {
          const id = `${orbit.orbitName}-l${i}-o${o}`
          const source = `${orbit.orbitName}-l${data.pieces[i]}-o${(orbit.numOrientations - data.orientation[i] + o) % orbit.numOrientations}`
          expect(gradients[id].children[0].getAttribute('stop-color'), id).toBe(originalColors[source] ?? 'undefined')
          for (const stop of Array.from(gradients[id].children)) {
            expect(stop.getAttribute('offset'), `${id} rendered offset`).toBe('100%')
          }
        }
      }
    }
  }, { timeout: 3000 })
}

it('publishes real timeline boundaries and removes the listener on teardown', async () => {
  const ref = createRef<TwistyCubeHandle>()
  const listener = vi.fn()
  await act(async () => root.render(<StrictMode><TwistyCube ref={ref} alg="R U" visualization="2D" onTimelineChange={listener} /></StrictMode>))
  const player = ref.current!.player!
  await act(async () => { ref.current!.jumpToEnd() })
  await vi.waitFor(() => expect(listener).toHaveBeenLastCalledWith({ playing: false, atStart: false, atEnd: true }))
  const remove = vi.spyOn(player.experimentalModel.coarseTimelineInfo, 'removeFreshListener')
  await act(async () => root.render(null))
  expect(remove).toHaveBeenCalledOnce()
})

it.each(['R', 'R U'])('starts empty-setup %s lessons at the beginning on mount and reset', async (alg) => {
  const ref = createRef<TwistyCubeHandle>()
  const listener = vi.fn()
  const render = async (key: number) => {
    await act(async () => root.render(<StrictMode><TwistyCube key={key} ref={ref} alg={alg} setupAlg="" initialTimestamp="start" visualization="2D" onTimelineChange={listener} /></StrictMode>))
    await vi.waitFor(() => expect(listener).toHaveBeenLastCalledWith({ playing: false, atStart: true, atEnd: false }))
    expect(await ref.current!.player!.experimentalModel.coarseTimelineInfo.get()).toMatchObject({ atStart: true, atEnd: false })
    await expectColors(ref.current!.player!, '3x3x3', '')
  }
  await render(0)
  const previous = ref.current!.player!
  await act(async () => ref.current!.jumpToEnd())
  await vi.waitFor(() => expect(listener).toHaveBeenLastCalledWith({ playing: false, atStart: false, atEnd: true }))
  await render(1)
  expect(ref.current!.player).not.toBe(previous)
  expect(previous.isConnected).toBe(false)
})

it('does not restart an opted-in timeline when colors or visualization change', async () => {
  const ref = createRef<TwistyCubeHandle>()
  await act(async () => root.render(<TwistyCube ref={ref} alg="R U" initialTimestamp="start" visualization="2D" stickering="OLL" />))
  const player = ref.current!.player!
  await act(async () => ref.current!.jumpToEnd())
  expect(await player.experimentalModel.coarseTimelineInfo.get()).toMatchObject({ atStart: false, atEnd: true })
  await act(async () => root.render(<TwistyCube ref={ref} alg="R U" initialTimestamp="start" visualization="experimental-2D-LL" stickeringMask={{ orbits: {} }} />))
  expect(ref.current!.player).toBe(player)
  expect(await player.experimentalModel.coarseTimelineInfo.get()).toMatchObject({ atStart: false, atEnd: true })
  await act(async () => root.render(<TwistyCube ref={ref} alg="R U" initialTimestamp="start" visualization="2D" />))
  expect(await player.experimentalModel.coarseTimelineInfo.get()).toMatchObject({ atStart: false, atEnd: true })
})

it.each(['pause', 'jumpToStart', 'unmount'] as const)('cancels pending playback on %s before timeline readiness', async (operation) => {
  const ref = createRef<TwistyCubeHandle>()
  await act(async () => root.render(<TwistyCube ref={ref} alg="R U" visualization="2D" />))
  const player = ref.current!.player!
  const timeline = await player.experimentalModel.coarseTimelineInfo.get()
  let resolve!: (value: typeof timeline) => void
  const pending = new Promise<typeof timeline>((done) => { resolve = done })
  const get = vi.spyOn(player.experimentalModel.coarseTimelineInfo, 'get').mockReturnValue(pending)
  const play = vi.spyOn(player, 'play')
  try {
    ref.current!.play()
    if (operation === 'unmount') await act(async () => root.render(null))
    else ref.current![operation]()
    await act(async () => { resolve(timeline); await pending })
    expect(play).not.toHaveBeenCalled()
  } finally { resolve(timeline); get.mockRestore(); play.mockRestore() }
})

it('renders the latest saved scramble after the initial puzzle model loads late', async () => {
  const loader = puzzles['3x3x3']
  const kpuzzle = await loader.kpuzzle()
  let resolvePuzzle!: (value: typeof kpuzzle) => void
  const pendingPuzzle = new Promise<typeof kpuzzle>((resolve) => { resolvePuzzle = resolve })
  const spy = vi.spyOn(loader, 'kpuzzle').mockReturnValue(pendingPuzzle)
  try {
    const solve: Solve = { id: 'restored', sessionId: 'session', time: 28110, penalty: 'none', scramble: 'R U F', createdAt: 1700000000000 }
    await act(async () => { root.render(<StrictMode><LastSolveModule solves={[solve]} event="333" precision={2} /></StrictMode>) })
    await vi.waitFor(() => expect(spy).toHaveBeenCalled())
    await act(async () => { root.render(<StrictMode><LastSolveModule solves={[{ ...solve, scramble: 'F2 D L' }]} event="333" precision={2} /></StrictMode>) })
    resolvePuzzle(kpuzzle)
    await expectColors(host.querySelector('twisty-player') as TwistyPlayer, '3x3x3', 'F2 D L')
  } finally { resolvePuzzle(kpuzzle); spy.mockRestore() }
})

it('does not mount a solved preview for a saved empty scramble', async () => {
  const solve: Solve = { id: 'empty', sessionId: 'session', time: 28110, penalty: 'none', scramble: '', createdAt: 1700000000000 }
  await act(async () => { root.render(<LastSolveModule solves={[solve]} event="333" precision={2} />) })
  expect(host.querySelector('twisty-player')).toBeNull()
})

it.each(['3x3x3', '2x2x2', '4x4x4', 'pyraminx', 'skewb'] as const)('renders initial %s scramble colors under StrictMode', async (puzzle) => {
  await act(async () => { root.render(<StrictMode><TwistyCube puzzle={puzzle} setupAlg="R U" visualization="2D" /></StrictMode>) })
  const player = host.querySelector('twisty-player') as TwistyPlayer
  expect((await player.experimentalModel.setupAlg.get()).alg.toString()).toBe('R U')
  await expectColors(player, puzzle, 'R U')
})

it.each(['start', 'end'] as const)('applies setupAnchor=%s with a nonempty alg', async (setupAnchor) => {
  await act(async () => { root.render(<TwistyCube setupAlg="R U" alg="F D" setupAnchor={setupAnchor} visualization="2D" />) })
  const player = host.querySelector('twisty-player') as TwistyPlayer
  player.jumpToStart({ flash: false })
  await expectColors(player, '3x3x3', setupAnchor === 'start' ? 'R U' : "R U D' F'")
  player.jumpToEnd({ flash: false })
  await expectColors(player, '3x3x3', setupAnchor === 'start' ? 'R U F D' : 'R U')
})

it.each(['   ', 'R U ?'])('characterizes solved fallback for a truthy unusable saved scramble %j', async (scramble) => {
  const solve: Solve = { id: 'unusable', sessionId: 'session', time: 28110, penalty: 'none', scramble, createdAt: 1700000000000 }
  await act(async () => { root.render(<LastSolveModule solves={[solve]} event="333" precision={2} />) })
  const player = host.querySelector('twisty-player') as TwistyPlayer
  expect(player).not.toBeNull()
  const setup = await player.experimentalModel.setupAlg.get()
  expect(setup.alg.toString()).toBe('')
  expect(setup.issues.errors.length).toBe(scramble.trim() ? 1 : 0)
  await expectColors(player, '3x3x3', '')
})

it('updates scramble without replacing the player', async () => {
  await act(async () => { root.render(<TwistyCube setupAlg="R U F" visualization="2D" />) })
  const player = host.querySelector('twisty-player') as TwistyPlayer
  await expectColors(player, '3x3x3', 'R U F')
  await act(async () => { root.render(<TwistyCube setupAlg="F2 D L" visualization="2D" />) })
  expect(host.querySelector('twisty-player')).toBe(player)
  await expectColors(player, '3x3x3', 'F2 D L')
})

it('uses the latest scramble when the SVG finishes loading late', async () => {
  const loader = puzzles['3x3x3']
  const svg = await loader.svg()
  let resolveSVG!: (svg: string) => void
  const pendingSVG = new Promise<string>((resolve) => { resolveSVG = resolve })
  const spy = vi.spyOn(loader, 'svg').mockReturnValue(pendingSVG)
  try {
    await act(async () => { root.render(<StrictMode><TwistyCube setupAlg="R" visualization="2D" /></StrictMode>) })
    await vi.waitFor(() => expect(spy).toHaveBeenCalled())
    await act(async () => { root.render(<StrictMode><TwistyCube setupAlg="F2 D L" visualization="2D" /></StrictMode>) })
    resolveSVG(svg)
    await expectColors(host.querySelector('twisty-player') as TwistyPlayer, '3x3x3', 'F2 D L')
  } finally { resolveSVG(svg); spy.mockRestore() }
})

it('renders Last Solve after serialized solves arrive and detaches the previous player on a new solve', async () => {
  const solve: Solve = { id: 'saved', sessionId: 'session', time: 12340, penalty: 'none', scramble: 'R U F', createdAt: 1700000000000 }
  await act(async () => { root.render(<StrictMode><LastSolveModule solves={[]} event="333" precision={2} /></StrictMode>) })
  expect(host.querySelector('twisty-player')).toBeNull()
  const restored: Solve[] = JSON.parse(JSON.stringify([solve]))
  await act(async () => { root.render(<StrictMode><LastSolveModule solves={restored} event="333" precision={2} /></StrictMode>) })
  const previous = host.querySelector('twisty-player') as TwistyPlayer
  await expectColors(previous, '3x3x3', solve.scramble)
  await act(async () => { root.render(<StrictMode><LastSolveModule solves={[...restored, { ...solve, id: 'new', scramble: 'F2 D L' }]} event="333" precision={2} /></StrictMode>) })
  expect(previous.isConnected).toBe(false)
  expect(host.querySelectorAll('twisty-player')).toHaveLength(1)
  await expectColors(host.querySelector('twisty-player') as TwistyPlayer, '3x3x3', 'F2 D L')
})
