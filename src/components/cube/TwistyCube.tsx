import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import { TwistyPlayer, type PuzzleID } from 'cubing/twisty'

export interface CubeTimeline { playing: boolean; atStart: boolean; atEnd: boolean }
export type CubeStickeringMask = Exclude<ConstructorParameters<typeof TwistyPlayer>[0], undefined>['experimentalStickeringMaskOrbits']

export interface TwistyCubeHandle {
  player: TwistyPlayer | null
  play: () => void
  pause: () => void
  jumpToStart: () => void
  jumpToEnd: () => void
  addMove: (move: string) => void
}

export interface TwistyCubeProps {
  alg?: string
  setupAlg?: string
  /** 'start': setupAlg áp vào trạng thái giải xong; 'end': setupAlg là nghịch đảo của alg (dạng case) */
  setupAnchor?: 'start' | 'end'
  initialTimestamp?: 'start'
  puzzle?: PuzzleID
  visualization?: '3D' | '2D' | 'experimental-2D-LL' | 'PG3D'
  stickering?: string
  stickeringMask?: CubeStickeringMask
  onTimelineChange?: (timeline: CubeTimeline) => void
  controlPanel?: 'auto' | 'none' | 'bottom-row'
  background?: 'auto' | 'none' | 'checkered'
  tempoScale?: number
  hintFacelets?: 'floating' | 'none'
  backView?: 'none' | 'side-by-side' | 'top-right'
  className?: string
  ref?: Ref<TwistyCubeHandle>
}

/** Wrapper React cho <twisty-player>; giữ nguyên element khi cập nhật thuộc tính. */
export function TwistyCube({
  alg = '', setupAlg = '', setupAnchor = 'start', initialTimestamp, puzzle = '3x3x3', visualization = '3D',
  stickering, stickeringMask, onTimelineChange, controlPanel = 'none', background = 'none',
  tempoScale = 1, hintFacelets = 'none', backView = 'none', className, ref,
}: TwistyCubeProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<TwistyPlayer | null>(null)
  const playbackRevision = useRef(0)

  function pause() {
    playbackRevision.current += 1
    playerRef.current?.pause()
  }

  async function play() {
    const player = playerRef.current
    const revision = ++playbackRevision.current
    if (!player) return
    await player.experimentalModel.coarseTimelineInfo.get()
    if (playerRef.current !== player || playbackRevision.current !== revision) return
    player.play()
    // cubing's play() also awaits the timeline before starting its scheduler.
    await player.experimentalModel.coarseTimelineInfo.get()
    if (playerRef.current !== player || playbackRevision.current !== revision) player.pause()
  }

  useEffect(() => {
    const player = new TwistyPlayer({ puzzle, background: 'none', controlPanel: 'none', hintFacelets: 'none' })
    playerRef.current = player
    hostRef.current?.appendChild(player)
    return () => {
      playbackRevision.current += 1
      player.pause()
      player.remove()
      playerRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const p = playerRef.current
    if (!p) return
    p.puzzle = puzzle
    p.visualization = visualization
    p.experimentalStickering = (stickering ?? 'full') as never
    if (stickeringMask !== undefined) p.experimentalStickeringMaskOrbits = stickeringMask
    else p.experimentalModel.twistySceneModel.stickeringMaskRequest.set(null)
    p.controlPanel = controlPanel
    p.background = background
    p.hintFacelets = hintFacelets
    p.backView = backView
    p.experimentalSetupAnchor = setupAnchor
    p.experimentalSetupAlg = setupAlg
    p.alg = alg
  }, [alg, setupAlg, setupAnchor, puzzle, visualization, stickering, stickeringMask, controlPanel, background, hintFacelets, backView])

  useEffect(() => {
    if (playerRef.current && initialTimestamp !== undefined) playerRef.current.timestamp = initialTimestamp
  }, [alg, setupAlg, setupAnchor, puzzle, initialTimestamp])

  useEffect(() => { if (playerRef.current) playerRef.current.tempoScale = tempoScale }, [tempoScale])

  useEffect(() => {
    const player = playerRef.current
    if (!player || !onTimelineChange) return
    let active = true
    const listener = (value: CubeTimeline) => { if (active) onTimelineChange(value) }
    const prop = player.experimentalModel.coarseTimelineInfo
    prop.addFreshListener(listener)
    return () => { active = false; prop.removeFreshListener(listener) }
  }, [onTimelineChange])

  useImperativeHandle(ref, () => ({
    get player() { return playerRef.current },
    play: () => { void play() },
    pause,
    jumpToStart: () => { pause(); playerRef.current?.jumpToStart({ flash: false }) },
    jumpToEnd: () => { pause(); playerRef.current?.jumpToEnd({ flash: false }) },
    addMove: (m: string) => playerRef.current?.experimentalAddMove(m, { cancel: false }),
  }))

  return <div ref={hostRef} className={className ?? 'h-full w-full'} />
}
