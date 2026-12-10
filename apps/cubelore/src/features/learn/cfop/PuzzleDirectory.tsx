import { memo, useEffect, useRef, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { PUZZLES, casesOfSet, getPuzzle, setsOfPuzzle, type AlgCase, type AlgSetInfo, type PuzzleId, type PuzzleInfo } from '@rubik/shared/data/algs'
import { FormulaDiagram } from '@rubik/shared/formula/FormulaDiagram'
import { catalogHref, puzzleHref } from '../learnNavigation'
import { useAlgProgressMap } from '../shared'
import { catalogVisual } from './CatalogThumbnail'
import { PuzzleIllustration } from './PuzzleIllustration'

type GroupSpec = { id: string; label: string; sets: readonly string[] | RegExp; split?: true }
type PuzzleGroup = Omit<GroupSpec, 'sets'> & { sets: AlgSetInfo[] }

// The generated catalog retains each set's case subgroups, not its parent category.
// Only known split families use prefixes; unrelated sets are assigned by exact ID.
const grouping: Record<PuzzleId, readonly GroupSpec[]> = {
  '3x3': [
    { id: 'cfop', label: 'CFOP', sets: ['f2l', 'oll', 'pll'] },
    { id: 'last-slot', label: 'Khe cuối', sets: ['advancedf2l', 'wv', 'sv', 'cls', 'fruf'] },
    { id: 'roux', label: 'Roux', sets: ['sbls', 'cmll', 'eo4a'] },
    { id: 'last-layer', label: 'Tầng cuối mở rộng', sets: ['coll', 'ell', 'antipll'] },
    { id: 'vls', label: 'VLS', sets: /^vls(?:ub|ubul|uf|ufub|uful|ul|ne)$/, split: true },
    { id: 'zbll', label: 'ZBLL', sets: /^zbll(?:u|l|t|h|pi|s|as)$/, split: true },
    { id: 'ollcp', label: 'OLLCP', sets: /^ollcp\d+$/, split: true },
    { id: '1lll', label: '1LLL', sets: /^1lll\d+$/, split: true },
  ],
  '2x2': [
    { id: 'ortega', label: 'Ortega', sets: ['ortegaoll', 'ortegapbl'] },
    { id: 'eg', label: 'CLL và EG', sets: ['cll', 'eg1', 'eg2'] },
  ],
  '4x4': [{ id: 'parity', label: 'Parity', sets: ['ollparity', 'pllparity'] }],
  '5x5': [{ id: 'reduction', label: 'Ghép tâm và cạnh', sets: ['l2c', 'l2e'] }],
  '6x6': [{ id: 'reduction', label: 'Ghép tâm và cạnh', sets: ['6x6l2c', '6x6l2e'] }],
  sq1: [
    { id: 'cube-shape', label: 'Đưa về dạng khối', sets: ['sq1cs'] },
    { id: 'orientation', label: 'Định hướng', sets: ['sq1co', 'sq1eo'] },
    { id: 'permutation', label: 'Hoán vị và parity', sets: ['sq1cp', 'sq1ep', 'sq1parity'] },
    { id: 'lin', label: 'Phương pháp Lin', sets: ['sq1linpll', 'sq1linparitypll', 'sq1linpll1'] },
  ],
  megaminx: [
    { id: 'last-layer', label: 'Tầng cuối theo bước', sets: ['megaminxeo', 'megaminxco', 'megaminxep', 'megaminxcp'] },
    { id: 'oll', label: 'OLL', sets: /^megaminxoll\d+$/, split: true },
    { id: 'pll', label: 'PLL', sets: /^megaminxpll[a-z]$/, split: true },
  ],
  pyraminx: [{ id: 'edges', label: 'Các cạnh cuối', sets: ['l3e', 'l4e'] }],
  skewb: [{ id: 'sarah', label: 'Phương pháp Sarah', sets: ['sarahsadvanced'] }],
}

const directories = new Map(PUZZLES.map(({ id }) => {
  let remaining = setsOfPuzzle(id)
  const groups: PuzzleGroup[] = []
  for (const { id: groupId, label, sets, split } of grouping[id]) {
    const matches = remaining.filter((set) => sets instanceof RegExp ? sets.test(set.id) : sets.includes(set.id))
    if (matches.length) groups.push({ id: groupId, label, split, sets: matches })
    remaining = remaining.filter((set) => !matches.includes(set))
  }
  if (remaining.length) groups.push({ id: 'other', label: 'Bộ khác', sets: remaining })
  return [id, groups] as const
}))

const getSetPreview = (entry: AlgCase) => {
  if (!entry.setup?.trim()) return undefined
  const visual = catalogVisual(entry, entry.algs[0])
  if (!visual) return undefined
  return { puzzle: visual.puzzle, setup: entry.setup, stickering: visual.stickering, lastLayer: visual.lastLayer }
}

const previews = new Map(PUZZLES.flatMap(({ id }) => setsOfPuzzle(id).flatMap((set) => {
  for (const entry of casesOfSet(set.id)) {
    const visual = getSetPreview(entry)
    if (visual) return [[set.id, { visual, name: entry.name }] as const]
  }
  return []
})))

export function PuzzleChooser() {
  return <div className="sc-puzzle-families">
    {[{ id: 'cubes', label: 'Rubik N×N', cubes: true }, { id: 'variants', label: 'Puzzle biến thể', cubes: false }].map(({ id, label, cubes }) => <section className="sc-home-family" aria-labelledby={`sc-home-${id}`} key={id}>
      <h2 id={`sc-home-${id}`}>{label}</h2>
      <ul className="sc-tiles">
        {PUZZLES.filter((puzzle) => /^\d+x\d+$/.test(puzzle.id) === cubes).map(({ id: puzzle, label: name }) => <li key={puzzle}>
          <Link className="sc-tile" to={puzzleHref(puzzle)}>
            <PuzzleIllustration puzzle={puzzle} />
            <strong>{name}</strong>
            <span className="sc-count">{setsOfPuzzle(puzzle).length} bộ</span>
          </Link>
        </li>)}
      </ul>
    </section>)}
  </div>
}

const SetPreview = memo(function SetPreview({ set }: { set?: AlgSetInfo }) {
  const host = useRef<HTMLSpanElement>(null)
  const [visible, setVisible] = useState(false)
  const [failed, setFailed] = useState(false)
  const preview = set && previews.get(set.id)
  useEffect(() => {
    if (!preview || !host.current) return
    if (!('IntersectionObserver' in window)) { setVisible(true); return }
    const observer = new IntersectionObserver(([entry]) => {
      // Unmount drawings once they leave the scroll window to bound the live SVG count.
      setVisible(entry.isIntersecting)
    }, { rootMargin: '160px' })
    observer.observe(host.current)
    return () => observer.disconnect()
  }, [preview])
  return <span ref={host} className="sc-set-preview">
    {!preview || failed ? <span className="sc-preview-missing">Chưa có hình ca</span>
      : visible && <FormulaDiagram {...preview.visual} label={`Ca mẫu: ${preview.name}`} onError={() => setFailed(true)} />}
  </span>
})

function SetGroup({ group, progress, selected }: { group: PuzzleGroup; progress: ReturnType<typeof useAlgProgressMap>; selected: boolean }) {
  const [open, setOpen] = useState(selected)
  useEffect(() => { if (selected) setOpen(true) }, [selected])
  const sets = group.sets.map((set) => ({ set, learned: casesOfSet(set.id).filter((entry) => progress.get(entry.id)?.status === 'learned').length }))
  const learned = sets.reduce((sum, item) => sum + item.learned, 0)
  const total = sets.reduce((sum, { set }) => sum + set.count, 0)
  const tiles = () => <ul className="sc-set-tiles" aria-label={`Bộ công thức: ${group.label}`}>
    {sets.map(({ set, learned }) => <li key={set.id}>
      <Link className="sc-tile sc-set-tile" to={catalogHref(set.puzzle, set.id)}>
        <SetPreview set={set} />
        <strong>{set.shortName.replace(' — ', ' · ')}</strong>
        <span className="sc-count" aria-label={`Đã thuộc ${learned} trên ${set.count}`}>{learned}/{set.count}</span>
      </Link>
    </li>)}
  </ul>
  return <section className="sc-set-group" id={group.id} aria-labelledby={`sc-group-${group.id}`}>
    <h2 id={`sc-group-${group.id}`} tabIndex={-1}>{group.label}</h2>
    {group.split ? <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="sc-group-summary">
        <SetPreview set={group.sets.find((set) => previews.has(set.id))} />
        <span><strong>{group.sets.length} bộ công thức</strong><span className="sc-count" aria-label={`Đã thuộc ${learned} trên ${total}`}>{learned}/{total}</span></span>
        <ChevronDown aria-hidden="true" />
      </summary>
      {open && tiles()}
    </details> : tiles()}
  </section>
}

function PuzzleDirectory({ puzzle }: { puzzle: PuzzleInfo }) {
  const progress = useAlgProgressMap()
  const { hash } = useLocation()
  const root = useRef<HTMLDivElement>(null)
  const groups = directories.get(puzzle.id)!
  useEffect(() => {
    const section = groups.find((group) => `#${group.id}` === hash)
    const heading = section && root.current?.querySelector<HTMLElement>(`#sc-group-${section.id}`)
    if (!heading) return
    heading.closest('section')?.scrollIntoView({ block: 'start' })
    heading.focus({ preventScroll: true })
  }, [groups, hash])
  return <div className="page-scroll lore-scroll" ref={root}>
    <div className="lore-sheet sc-directory">
      <nav className="sc-breadcrumb" aria-label="Vị trí"><Link to="/">Trang chủ</Link><span aria-hidden="true">/</span><span aria-current="page">{puzzle.label}</span></nav>
      <header className="sc-directory-head">
        <PuzzleIllustration puzzle={puzzle.id} />
        <h1 className="lore-title">{puzzle.label}</h1>
        <Link className="lore-text-link" to={`/search?puzzle=${puzzle.id}`}><Search aria-hidden="true" />Tìm công thức {puzzle.label}</Link>
      </header>
      {groups.length > 1 && <nav className="sc-group-nav" aria-label="Nhóm công thức">
        {groups.map((group) => <Link key={group.id} to={`#${group.id}`} aria-current={hash === `#${group.id}` ? 'location' : undefined}>{group.label}</Link>)}
      </nav>}
      {groups.map((group) => <SetGroup key={group.id} group={group} progress={progress} selected={hash === `#${group.id}`} />)}
    </div>
  </div>
}

export function PuzzlePage() {
  const { puzzle: id } = useParams()
  const puzzle = getPuzzle(id?.toLowerCase() ?? '')
  return puzzle ? <PuzzleDirectory key={puzzle.id} puzzle={puzzle} /> : <Navigate to="/" replace />
}
