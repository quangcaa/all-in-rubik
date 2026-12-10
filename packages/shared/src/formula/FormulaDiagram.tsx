import { memo, useEffect, useRef } from 'react'
import { cube3x3x3 } from 'cubing/puzzles'
import { getFormulaMask, normalizeFormula, stickerAt, type FormulaState } from './formulaPattern'

const STICKER_ID = /^(CORNERS|EDGES|CENTERS)-l(\d+)-o(\d+)$/
const DIMMED: Record<string, string> = {
  white: '#ddd', orange: '#a45300', limegreen: '#008800', red: '#900', '#26f': '#2352a6', yellow: '#d6bd55',
}
type Drawing = { svg: SVGSVGElement; colors: Map<string, string> }
const drawings = new Map<boolean, Promise<Drawing>>()

function getDrawing(lastLayer: boolean) {
  let drawing = drawings.get(lastLayer)
  if (!drawing) {
    drawing = (lastLayer ? cube3x3x3.llSVG() : cube3x3x3.svg()).then((source) => {
      const svg = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement as unknown as SVGSVGElement
      const colors = new Map<string, string>()
      for (const element of svg.querySelectorAll<SVGElement>('[id]')) {
        if (STICKER_ID.test(element.id)) colors.set(element.id, element.style.fill)
      }
      svg.querySelector('title')?.remove()
      svg.setAttribute('aria-hidden', 'true')
      svg.removeAttribute('width')
      svg.removeAttribute('height')
      // Inline the simple sticker symbols so thumbnails have no document-wide SVG IDs.
      for (const use of svg.querySelectorAll('use')) {
        if (!lastLayer && use.getAttribute('href') === '#sticker') {
          const rect = svg.querySelector('#sticker rect')!.cloneNode() as SVGRectElement
          rect.id = use.id
          rect.setAttribute('transform', use.getAttribute('transform')!)
          use.replaceWith(rect)
        } else {
          use.remove()
        }
      }
      svg.querySelector('defs')?.remove()
      svg.querySelectorAll('[id]:not([id*="-l"])').forEach((element) => element.removeAttribute('id'))
      return { svg, colors }
    })
    drawings.set(lastLayer, drawing)
  }
  return drawing
}

export type FormulaColorMap = Readonly<Partial<Record<string, string>>>

export const FormulaDiagram = memo(function FormulaDiagram({ setup, alg, stickering, played, lastLayer = false, colorMap, label, onError }: FormulaState & {
  lastLayer?: boolean
  colorMap?: FormulaColorMap
  label: string
  onError?: () => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const reportError = useRef(onError)
  reportError.current = onError

  useEffect(() => {
    const element = host.current!
    return () => {
      element.replaceChildren()
      element.removeAttribute('role')
      element.removeAttribute('aria-label')
    }
  }, [])

  // The previous drawing stays visible until the next step is ready, so stepping never flashes empty.
  useEffect(() => {
    const element = host.current
    if (!element) return
    let active = true
    void Promise.all([cube3x3x3.kpuzzle(), getDrawing(lastLayer), getFormulaMask(stickering)]).then(([puzzle, drawing, mask]) => {
      if (!active) return
      const solved = puzzle.defaultPattern()
      const { recognition, colorGrip } = normalizeFormula(solved, { setup, alg, played })
      const pattern = solved.applyAlg(recognition)
      const grip = solved.applyAlg(colorGrip)
      const svg = document.importNode(drawing.svg, true)
      for (const sticker of svg.querySelectorAll<SVGElement>('[id]')) {
        const match = STICKER_ID.exec(sticker.id)
        if (!match) continue
        const [, orbit, piece, face] = match
        const [from, side] = stickerAt(pattern, orbit, Number(piece), Number(face))
        const treatment = mask.orbits[orbit]?.pieces[from]?.facelets[side]
        const [colorPiece, colorSide] = stickerAt(grip, orbit, from, side)
        const original = drawing.colors.get(`${orbit}-l${colorPiece}-o${colorSide}`) ?? 'white'
        const base = colorMap && original === 'rgb(34, 102, 255)' ? '#26f' : original
        const color = colorMap?.[base] ?? base
        sticker.style.fill = treatment === 'ignored' ? '#5a605c' : treatment === 'dim' ? DIMMED[color] ?? color : color
        sticker.removeAttribute('id')
      }
      element.replaceChildren(svg)
      element.setAttribute('role', 'img')
      element.setAttribute('aria-label', label)
    }).catch(() => {
      // The formula text remains available; the stage decides how to surface the failure.
      if (active) reportError.current?.()
    })
    return () => { active = false }
  }, [setup, alg, stickering, played, lastLayer, colorMap, label])

  return <div ref={host} className="formula-diagram" />
})
