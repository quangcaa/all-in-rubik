import { TwistyCube } from '@rubik/shared/components/cube/TwistyCube'
import { eventInfo, type EventId } from '@rubik/shared/lib/events'

/** Ảnh trạng thái cube sau khi áp scramble */
export function ScramblePreview({ event, scramble, mode }: { event: EventId; scramble: string; mode: '2D' | '3D' }) {
  if (event === 'other') return <div className="flex h-full w-full items-center justify-center text-sm text-slate-400">Custom puzzle · no preview</div>
  const info = eventInfo(event)
  // Clock và Square-1 hiển thị rõ hơn ở 2D
  const visualization = mode === '2D' || info.puzzle === 'clock' ? '2D' : '3D'
  return (
    <div className="flex h-full min-h-24 w-full max-w-80 flex-col">
      {event === '333mirror' && <p className="text-center text-xs text-slate-400">3×3 move preview · Mirror shape not shown</p>}
      <div className="min-h-0 flex-1"><TwistyCube puzzle={info.puzzle} setupAlg={scramble} visualization={visualization} /></div>
    </div>
  )
}
