import { memo, useEffect, useRef } from 'react'
import { getFormulaMask, getFormulaPuzzle, hasFormulaState, normalizeFormula, stickerAt, type FormulaState } from './formulaPattern'

const STICKER_ID = /^([A-Z0-9_]+)-l(\d+)-o(\d+)$/
const DIMMED: Record<string, string> = {
  white: '#ddd', orange: '#a45300', limegreen: '#008800', red: '#900', '#26f': '#2352a6', yellow: '#d6bd55',
}
type Drawing = { svg: SVGSVGElement; colors: Map<string, string> }
const drawings = new Map<string, Promise<Drawing>>()

function getDrawing({ info, loader }: ReturnType<typeof getFormulaPuzzle>, lastLayer: boolean) {
  const useLastLayer = lastLayer && info.llSVG && Boolean(loader.llSVG)
  const key = `${info.cubingId}:${useLastLayer}`
  let drawing = drawings.get(key)
  if (!drawing) {
    drawing = (useLastLayer ? loader.llSVG!() : loader.svg()).then((source) => {
      // Inline the generated sticker rule so its selector does not leak outside the SVG.
      const geometryStyle = /<style type="text\/css"><!\[CDATA\[\.sticker \{ stroke: #000000; stroke-width: 1px; \}\]\]><\/style>/
      const svg = new DOMParser().parseFromString(source.replace(geometryStyle, ''), 'image/svg+xml').documentElement as unknown as SVGSVGElement
      if (geometryStyle.test(source)) {
        for (const sticker of svg.querySelectorAll('.sticker')) {
          sticker.setAttribute('stroke', '#000000')
          sticker.setAttribute('stroke-width', '1')
        }
      }
      const colors = new Map<string, string>()
      for (const element of svg.querySelectorAll<SVGElement>('[id]')) {
        if (STICKER_ID.test(element.id)) colors.set(element.id, element.style.fill)
      }
      svg.querySelectorAll('title').forEach((title) => title.remove())
      svg.setAttribute('aria-hidden', 'true')
      svg.removeAttribute('width')
      svg.removeAttribute('height')
      // Inline visible sticker symbols so thumbnails have no document-wide SVG IDs.
      for (const use of svg.querySelectorAll('use')) {
        const href = use.getAttribute('href')
        const symbol = href?.startsWith('#') ? svg.querySelector(href) : null
        const transform = use.getAttribute('transform')
        if (!STICKER_ID.test(use.id) || !symbol || !transform) {
          use.remove()
          continue
        }
        const sticker = symbol.firstElementChild!.cloneNode(true) as SVGElement
        sticker.id = use.id
        sticker.setAttribute('transform', [transform, symbol.getAttribute('transform')].filter(Boolean).join(' '))
        use.replaceWith(sticker)
      }
      svg.querySelectorAll('defs').forEach((defs) => defs.remove())
      svg.removeAttribute('id')
      svg.querySelectorAll('[id]').forEach((element) => {
        if (!STICKER_ID.test(element.id)) element.removeAttribute('id')
      })
      if (!svg.querySelector('[id]')) throw new Error('Puzzle SVG has no visible stickers')
      return { svg, colors }
    })
    drawings.set(key, drawing)
  }
  return drawing
}

function clearDrawing(element: HTMLDivElement) {
  element.replaceChildren()
  element.removeAttribute('role')
  element.removeAttribute('aria-label')
}

export type FormulaColorMap = Readonly<Partial<Record<string, string>>>

export const FormulaDiagram = memo(function FormulaDiagram({ puzzle = '3x3', setup, alg, stickering, played, lastLayer = false, colorMap, label, onError }: FormulaState & {
  lastLayer?: boolean
  colorMap?: FormulaColorMap
  label: string
  onError?: () => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const reportError = useRef(onError)
  reportError.current = onError
  const hasState = hasFormulaState({ setup, alg, played })

  useEffect(() => {
    const element = host.current
    if (element) return () => clearDrawing(element)
  }, [puzzle, setup, alg, hasState])

  // The previous drawing stays visible until the next step is ready, so stepping never flashes empty.
  useEffect(() => {
    const element = host.current
    if (!element) return
    let active = true
    const spec = getFormulaPuzzle(puzzle)
    void Promise.all([spec.loader.kpuzzle(), getDrawing(spec, lastLayer), getFormulaMask(stickering, puzzle)]).then(([kpuzzle, drawing, mask]) => {
      if (!active) return
      const solved = kpuzzle.defaultPattern()
      const { recognition, colorGrip } = normalizeFormula(solved, { puzzle, setup, alg, played })
      const pattern = solved.applyAlg(recognition)
      const grip = solved.applyAlg(colorGrip)
      const svg = document.importNode(drawing.svg, true)
      for (const sticker of svg.querySelectorAll<SVGElement>('[id]')) {
        const [, orbit, piece, face] = STICKER_ID.exec(sticker.id)!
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
      if (!active) return
      clearDrawing(element)
      // The formula text remains available; the stage decides how to surface the failure.
      reportError.current?.()
    })
    return () => { active = false }
  }, [puzzle, setup, alg, stickering, played, lastLayer, colorMap, label, hasState])

  return hasState ? <div ref={host} className="formula-diagram" /> : null
})
