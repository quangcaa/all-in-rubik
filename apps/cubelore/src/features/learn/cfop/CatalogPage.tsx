import { memo, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ChevronDown, Filter, GraduationCap, Layers, Palette, Printer, Search, Star } from 'lucide-react'
import { Link, Navigate, NavLink, useParams } from 'react-router-dom'
import { Alg } from 'cubing/alg'
import { ALG_SETS, casesOfSet, getCase, groupsOfSet, isAlgSetId, stickeringOfSet, type AlgCase } from '@rubik/shared/data/algs'
import { FormulaDiagram, type FormulaColorMap } from '@rubik/shared/formula/FormulaDiagram'
import { moveCount } from '@rubik/shared/formula/moveCount'
import type { AlgProgress, AlgSetId } from '@rubik/shared/lib/types'
import { trainerHref } from '../../trainer/practice'
import { FormulaStage } from '../FormulaStage'
import { catalogHref } from '../learnNavigation'
import { AlgText, FORMULA_STATUS_LABEL, saveAlgProgress, useAlgProgressMap } from '../shared'
import '../learn.css'
import './catalog.css'

const crossColors = [
  { id: 'white', label: 'Trắng', hex: '#fff' },
  { id: 'yellow', label: 'Vàng', hex: '#f5d835' },
  { id: 'red', label: 'Đỏ', hex: '#dc3333' },
  { id: 'orange', label: 'Cam', hex: '#ee7d24' },
  { id: 'green', label: 'Lục', hex: '#32cd32' },
  { id: 'blue', label: 'Lam', hex: '#2266ff' },
] as const

type CrossColor = (typeof crossColors)[number]['id']
const crossColorMaps: Record<CrossColor, FormulaColorMap> = {
  white: {},
  yellow: { white: 'yellow', yellow: 'white', limegreen: '#26f', '#26f': 'limegreen' },
  red: { white: 'red', yellow: 'orange', red: 'yellow', orange: 'white' },
  orange: { white: 'orange', yellow: 'red', red: 'white', orange: 'yellow' },
  green: { white: 'limegreen', yellow: '#26f', limegreen: 'yellow', '#26f': 'white' },
  blue: { white: '#26f', yellow: 'limegreen', limegreen: 'white', '#26f': 'yellow' },
}

const setNotes: Record<AlgSetId, { title: string; description: string; tip: string }> = {
  f2l: { title: 'Ghép hai tầng đầu', description: 'Ghép mỗi góc với cạnh tương ứng rồi đưa cả cặp vào khe để hoàn thành hai tầng đầu.', tip: 'Hình nhận diện minh họa khe trước phải (FR). Tìm vị trí góc và cạnh trước khi chọn công thức.' },
  oll: { title: 'Định hướng tầng cuối', description: 'Xoay các mảnh của tầng cuối để tất cả mặt trên cùng màu, chưa cần đúng vị trí.', tip: 'Quan sát hình tạo bởi các ô cùng màu trên mặt U và các ô ở viền. Mặt F nằm phía dưới hình.' },
  pll: { title: 'Hoán vị tầng cuối', description: 'Đổi vị trí các mảnh ở tầng cuối sau khi đã định hướng chúng để hoàn thành khối.', tip: 'So sánh màu các ô ở viền để nhận biết mảnh cần đổi chỗ. Mặt F nằm phía dưới hình.' },
}
const maxPreviewVariants = 4

function isCatalogCase(value: unknown, set: AlgSetId): value is AlgCase {
  if (!value || typeof value !== 'object') return false
  const entry = value as Partial<AlgCase>
  return entry.set === set && typeof entry.id === 'string' && !!entry.id.trim() && typeof entry.name === 'string'
    && typeof entry.group === 'string' && Array.isArray(entry.algs) && entry.algs.length > 0
    && entry.algs.every((alg) => typeof alg === 'string' && !!alg.trim())
    && [entry.setup, entry.stickering, entry.description, entry.recognition].every((text) => text === undefined || typeof text === 'string')
}

function useCatalog(set: AlgSetId) {
  const [remote, setRemote] = useState<AlgCase[]>()
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(`/api/v1/catalog/3x3/${set}`, { signal: controller.signal })
        if (!response.ok) return
        const data: { cases?: unknown } | null = await response.json()
        const entries = data?.cases
        if (!controller.signal.aborted && Array.isArray(entries) && entries.length > 0
          && entries.every((entry) => isCatalogCase(entry, set)) && new Set(entries.map((entry) => entry.id.toLowerCase())).size === entries.length) setRemote(entries)
      } catch {
        // The bundled catalog is available before a request completes and without a connection.
      } finally {
        if (!controller.signal.aborted) setSettled(true)
      }
    }
    void load()
    return () => controller.abort()
  }, [set])
  return { cases: remote ?? casesOfSet(set), settled }
}

function getSetup(entry: AlgCase): string | undefined {
  if (entry.setup) return entry.setup
  try { return new Alg(entry.algs[0]).invert().toString() } catch { return undefined }
}

type Preview = { caseId: string; index: number } | null

const CatalogCase = memo(function CatalogCase({ entry, group, colorMap, saved, previewIndex, onPreview }: {
  entry: AlgCase
  group: string
  colorMap: FormulaColorMap
  saved?: AlgProgress
  previewIndex?: number
  onPreview: (preview: Preview) => void
}) {
  const [showAll, setShowAll] = useState(false)
  const { set, id, name, algs } = entry
  const legacy = getCase(id)
  const setup = getSetup(entry)
  const custom = saved?.customAlg?.trim()
  const preferred = (legacy?.set === set ? legacy.algs : algs)[saved?.chosenAlg ?? 0]
  const stickering = entry.stickering ?? (set === 'f2l' ? 'LS' : stickeringOfSet(set))
  const previewAlg = previewIndex === undefined ? undefined : algs[previewIndex]
  const detailsId = `catalog-details-${id}`
  const initialVariants = algs.slice(1, 1 + maxPreviewVariants)
  const extraVariants = algs.slice(1 + maxPreviewVariants)
  const variant = (alg: string, index: number) => (
    <li key={index}>
      <button type="button" className="catalog-variant" onClick={() => onPreview({ caseId: id, index })} aria-pressed={previewIndex === index} aria-label={`Xem biến thể ${index} của ${name}`}>
        <AlgText alg={alg} className="formula-sequence" />
      </button>
    </li>
  )

  const learned = saved?.status === 'learned'
  const count = previewAlg ? moveCount(previewAlg) : undefined

  return (
    <article className="catalog-case" id={`catalog-case-${id}`} aria-labelledby={`catalog-name-${id}`}>
      <div className="catalog-case-top">
        <div className="catalog-case-thumb">
          <FormulaDiagram alg={algs[0]} stickering={stickering} lastLayer={set !== 'f2l'} colorMap={colorMap} label={`Nhận diện ${name}`} />
        </div>
        <div className="catalog-case-title">
          <h3 id={`catalog-name-${id}`}><Link to={catalogHref(set, id)}>{name}</Link></h3>
          <p className="catalog-breadcrumb">3×3 <span aria-hidden>–</span> <Link to={catalogHref(set)}>{set.toUpperCase()}</Link> <span aria-hidden>–</span> <span lang="en">{group}</span></p>
        </div>
        <p className="catalog-setup"><span>Thiết lập:</span> {setup ? <AlgText alg={setup} /> : <span>Chưa có</span>}</p>
        <div className="catalog-marks">
          <button type="button" className="catalog-mark" data-kind="learned" aria-pressed={learned} aria-label={`Đã thuộc ${name}`} title={learned ? 'Đã thuộc' : 'Đánh dấu đã thuộc'}
            onClick={() => void saveAlgProgress(id, { status: learned ? 'unknown' : 'learned' })}><GraduationCap aria-hidden /></button>
          <button type="button" className="catalog-mark" data-kind="bookmark" aria-pressed={!!saved?.bookmarked} aria-label={`Đánh dấu ${name}`} title={saved?.bookmarked ? 'Bỏ đánh dấu' : 'Đánh dấu'}
            onClick={() => void saveAlgProgress(id, { bookmarked: !saved?.bookmarked })}><Star aria-hidden /></button>
        </div>
      </div>
      <div className="catalog-standard"><span>Công thức chuẩn</span><AlgText alg={algs[0]} className="formula-sequence" /></div>
      {(custom || (preferred && preferred !== algs[0])) && <p className="catalog-saved">{custom ? 'Công thức riêng' : 'Đang ưu tiên'}: <AlgText alg={custom || preferred!} /></p>}
      {saved?.status === 'learning' && <p className="catalog-status">{FORMULA_STATUS_LABEL[saved.status]}</p>}
      {initialVariants.length > 0 && <ul className="catalog-variants" aria-label={`Biến thể của ${name}`}>{initialVariants.map((alg, i) => variant(alg, i + 1))}{showAll && extraVariants.map((alg, i) => variant(alg, i + 1 + maxPreviewVariants))}</ul>}
      <div className="catalog-case-actions">
        {extraVariants.length > 0 && <button type="button" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? 'Ẩn bớt công thức' : `Thêm công thức (${extraVariants.length})`}</button>}
        {legacy?.set === set && <Link to={trainerHref(set, id)}>Luyện {name}</Link>}
        {legacy?.set === set && <Link to={`/learn/${set}/${encodeURIComponent(id)}`}>Học & lưu tiến độ</Link>}
        <button type="button" className="catalog-expand" aria-expanded={!!previewAlg} aria-controls={detailsId} onClick={() => onPreview(previewAlg ? null : { caseId: id, index: 0 })}>
          {previewAlg ? 'Thu gọn' : 'Xem nhanh'}<ChevronDown aria-hidden />
        </button>
      </div>
      <div id={detailsId} hidden={!previewAlg} className="catalog-details">
        {previewAlg && <>
          {count && <p className="catalog-movecount"><span>STM {count.stm}</span><span>ETM {count.etm}</span></p>}
          {entry.description && <p>{entry.description}</p>}
          {entry.recognition && <p>{entry.recognition}</p>}
          {previewIndex !== 0 && <button className="catalog-play-standard" type="button" onClick={() => onPreview({ caseId: id, index: 0 })}>Xem công thức chuẩn</button>}
          <FormulaStage alg={previewAlg} stickering={stickering} lastLayer={set !== 'f2l'} colorMap={colorMap} label={`${name} · ${previewIndex === 0 ? 'Công thức chuẩn' : `Biến thể ${previewIndex}`}`} />
          <Link className="catalog-open" to={catalogHref(set, id)}>Mở trang ca <ArrowRight aria-hidden="true" /></Link>
        </>}
      </div>
    </article>
  )
})

export default function CatalogPage() {
  const params = useParams()
  const set = params.set?.toLowerCase()
  if (!set || !isAlgSetId(set)) return <Navigate to={catalogHref('f2l')} replace />
  return <CatalogWorkspace set={set} routeCaseId={params.caseId?.toLowerCase()} />
}

type CrossProps = { cross: CrossColor; setCross: (color: CrossColor) => void }

function CrossColors({ cross, setCross }: CrossProps) {
  return <div className="catalog-colors" role="group" aria-label="Chọn màu cross">
    {crossColors.map((color) => <button key={color.id} type="button" aria-pressed={cross === color.id} onClick={() => setCross(color.id)}><span style={{ backgroundColor: color.hex }} aria-hidden />{color.label}</button>)}
  </div>
}

function CatalogWorkspace({ set, routeCaseId }: { set: AlgSetId; routeCaseId?: string }) {
  const [cross, setCross] = useState<CrossColor>('white')
  return <CatalogContent key={set} set={set} routeCaseId={routeCaseId} cross={cross} setCross={setCross} />
}

function CatalogCaseView({ entry, cases, cross, setCross }: CrossProps & { entry: AlgCase; cases: AlgCase[] }) {
  const progress = useAlgProgressMap().get(entry.id)
  const [choice, setChoice] = useState(0)
  const [showColors, setShowColors] = useState(false)
  const { set, id, name, algs } = entry
  const legacy = getCase(id)
  const hasLegacy = legacy?.set === set
  const preferred = (hasLegacy ? legacy.algs : algs)[progress?.chosenAlg ?? 0]
  const custom = progress?.customAlg?.trim()
  const setup = getSetup(entry)
  const stickering = entry.stickering ?? (set === 'f2l' ? 'LS' : stickeringOfSet(set))
  const group = groupsOfSet(set).find((item) => item.id === entry.group)?.name ?? entry.group
  const position = cases.indexOf(entry)
  const previous = cases[position - 1]
  const next = cases[position + 1]
  const active = Math.min(choice, algs.length - 1)
  const learned = progress?.status === 'learned'
  const count = moveCount(algs[active])

  return <div className="page-scroll catalog-scroll" data-cross={cross}>
    <div className="lore-sheet lore-case-detail">
      <nav className="sc-breadcrumb" aria-label="Vị trí">
        <Link to="/">Trang chủ</Link><span aria-hidden>/</span><Link to="/a/3x3">3×3</Link><span aria-hidden>/</span><Link to={catalogHref(set)}>{set.toUpperCase()}</Link><span aria-hidden>/</span><span aria-current="page">{name}</span>
      </nav>
      <header className="lore-case-head">
        <div><h1 className="lore-title">{name}</h1><p className="catalog-breadcrumb">3×3 – {set.toUpperCase()} – <span lang="en">{group}</span></p></div>
        <div className="catalog-marks">
          <button type="button" className="catalog-mark" data-kind="learned" aria-pressed={learned} aria-label={`Đã thuộc ${name}`} onClick={() => void saveAlgProgress(id, { status: learned ? 'unknown' : 'learned' })}><GraduationCap aria-hidden /></button>
          <button type="button" className="catalog-mark" data-kind="bookmark" aria-pressed={!!progress?.bookmarked} aria-label={`Đánh dấu ${name}`} onClick={() => void saveAlgProgress(id, { bookmarked: !progress?.bookmarked })}><Star aria-hidden /></button>
        </div>
        {hasLegacy && <div className="lore-inline-nav">
          <Link to={`/learn/${set}/${encodeURIComponent(id)}`}>Học &amp; lưu tiến độ</Link>
          <Link className="lore-primary" to={trainerHref(set, id)}>Luyện {name} <ArrowRight className="size-4" aria-hidden="true" /></Link>
        </div>}
      </header>
      <div className="lore-case-layout">
        <section className="lore-case-player" aria-labelledby="case-player-title">
          <h2 id="case-player-title">Trình phát công thức</h2>
          <p className="catalog-movecount"><span>STM {count.stm}</span><span>ETM {count.etm}</span></p>
          <FormulaStage alg={algs[active]} stickering={stickering} lastLayer={set !== 'f2l'} colorMap={crossColorMaps[cross]} label={`${name} · ${active === 0 ? 'Công thức chuẩn' : `Biến thể ${active}`}`} />
        </section>
        <section className="lore-case-formulas" aria-labelledby="case-formulas-title">
          <h2 id="case-formulas-title">Chọn công thức</h2>
          {(custom || (preferred && preferred !== algs[0])) && <p className="catalog-saved">{custom ? 'Công thức riêng' : 'Đang ưu tiên'}: <AlgText alg={custom || preferred!} /></p>}
          {progress?.status === 'learning' && <p className="catalog-status">{FORMULA_STATUS_LABEL[progress.status]}</p>}
          <ul className="lore-formula-list">{algs.map((alg, index) => <li key={index}>
            <button className="catalog-variant lore-formula-choice" type="button" aria-pressed={active === index} onClick={() => setChoice(index)}>
              <span>{index === 0 ? 'Công thức chuẩn' : `Biến thể ${index}`}</span><AlgText alg={alg} className="formula-sequence" />
            </button>
          </li>)}</ul>
        </section>
        <aside className="lore-case-notes" aria-labelledby="case-recognition-title">
          <h2 id="case-recognition-title">Nhận diện ca</h2>
          <div className="catalog-case-thumb lore-case-thumb"><FormulaDiagram alg={algs[0]} stickering={stickering} lastLayer={set !== 'f2l'} colorMap={crossColorMaps[cross]} label={`Nhận diện ${name}`} /></div>
          <p className="catalog-setup"><span>Thiết lập</span> {setup ? <AlgText alg={setup} /> : 'Chưa có'}</p>
          {entry.description && <p>{entry.description}</p>}
          <p>{entry.recognition || setNotes[set].tip}</p>
          <button className="lore-action" type="button" aria-expanded={showColors} aria-controls="case-colors" onClick={() => setShowColors(!showColors)}><Palette aria-hidden="true" /> Màu cross</button>
          <div id="case-colors" hidden={!showColors}><p className="catalog-muted">Màu mặt đáy trong hình 2D</p><CrossColors cross={cross} setCross={setCross} /></div>
        </aside>
      </div>
      <nav className="lore-case-neighbors" aria-label="Các ca liền kề">
        {previous && <Link className="lore-action" to={catalogHref(set, previous.id)}><ArrowLeft aria-hidden="true" /> Ca trước: {previous.name}</Link>}
        {next && <Link className="lore-action" to={catalogHref(set, next.id)}>Ca sau: {next.name} <ArrowRight aria-hidden="true" /></Link>}
      </nav>
    </div>
  </div>
}

function CatalogContent({ set, routeCaseId, cross, setCross }: CrossProps & { set: AlgSetId; routeCaseId?: string }) {
  const { cases, settled } = useCatalog(set)
  const [group, setGroup] = useState('all')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const selected = routeCaseId && cases.find((entry) => entry.id.toLowerCase() === routeCaseId)
  if (routeCaseId) return selected ? <CatalogCaseView key={selected.id} entry={selected} cases={cases} cross={cross} setCross={setCross} /> : <div className="page-scroll lore-scroll"><div className="lore-sheet lore-case-detail">
    <Link className="lore-action" to={catalogHref(set)}><ArrowLeft aria-hidden="true" /> Về danh mục {set.toUpperCase()}</Link>
    {settled ? <h1 className="lore-title">Không tìm thấy ca</h1> : <p role="status">Đang tải ca…</p>}
  </div></div>
  return <CatalogList set={set} cases={cases} cross={cross} setCross={setCross} group={group} setGroup={setGroup} query={query} setQuery={setQuery} status={status} setStatus={setStatus} />
}

type CatalogFilters = { group: string; query: string; status: string; setGroup: (value: string) => void; setQuery: (value: string) => void; setStatus: (value: string) => void }

function CatalogList({ set, cases, cross, setCross, group, setGroup, query, setQuery, status, setStatus }: CrossProps & CatalogFilters & { set: AlgSetId; cases: AlgCase[] }) {
  const progress = useAlgProgressMap()
  const [tool, setTool] = useState<'color' | 'related' | 'filter' | null>(null)
  const [preview, setPreview] = useState<Preview>(null)
  const search = useRef<HTMLInputElement>(null)
  const note = setNotes[set]
  const groups = groupsOfSet(set)
  const labels = new Map(groups.map((item) => [item.id, item.name]))
  const groupCounts = new Map<string, number>(groups.map((item) => [item.id, 0]))
  const q = query.trim().toLowerCase()
  const matches = cases.filter((entry) => {
    const saved = progress.get(entry.id)
    if (q && ![entry.id, entry.name, entry.group, labels.get(entry.group), entry.setup, saved?.customAlg, ...entry.algs].some((text) => text?.toLowerCase().includes(q))) return false
    return status === 'all' || status === (saved?.status ?? 'unknown')
  })
  cases.forEach((entry) => { if (!groupCounts.has(entry.group)) groupCounts.set(entry.group, 0) })
  matches.forEach((entry) => groupCounts.set(entry.group, (groupCounts.get(entry.group) ?? 0) + 1))
  const visible = matches.filter((entry) => group === 'all' || entry.group === group)
  const visibleGroups = new Map<string, AlgCase[]>()
  visible.forEach((entry) => {
    const entries = visibleGroups.get(entry.group)
    if (entries) entries.push(entry)
    else visibleGroups.set(entry.group, [entry])
  })
  const learned = cases.filter((entry) => progress.get(entry.id)?.status === 'learned').length
  const isFiltered = query.trim() || group !== 'all' || status !== 'all'
  const toggleTool = (next: typeof tool) => setTool((current) => current === next ? null : next)
  const resetFilters = () => { setQuery(''); setGroup('all'); setStatus('all'); search.current?.focus() }

  return (
    <div className="page-scroll catalog-scroll" lang="vi" data-cross={cross}>
      <div className="catalog-shell formula-page">
        <nav className="sc-breadcrumb" aria-label="Vị trí">
          <Link to="/">Trang chủ</Link><span aria-hidden>/</span><Link to="/a/3x3">3×3</Link><span aria-hidden>/</span><span aria-current="page">{set.toUpperCase()}</span>
        </nav>
        <header className="catalog-heading"><h1>{set.toUpperCase()} <span>{note.title}</span></h1><p className="catalog-total">{cases.length} trường hợp <span>·</span> Đã thuộc {learned}</p></header>
        <nav className="catalog-tabs" aria-label="Bộ công thức 3×3">
          {ALG_SETS.map((item) => <NavLink key={item.id} to={catalogHref(item.id)}>{item.shortName}</NavLink>)}
          <Link to="/learn/beginner">Cơ bản</Link>
        </nav>
        <div className="catalog-search" role="search"><Search aria-hidden /><input type="search" ref={search} aria-label="Tìm trong danh mục" placeholder="Tìm ca, nhóm hoặc công thức…" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
        <div className="catalog-toolbar" role="group" aria-label="Công cụ danh mục">
          <Link className="lore-action lore-primary" to={trainerHref(set)}>Luyện bộ {set.toUpperCase()} <ArrowRight aria-hidden="true" /></Link>
          {set === 'pll' && <Link className="lore-action" to="/t/pllrecog">Nhận diện PLL hai mặt</Link>}
          <button type="button" onClick={() => window.print()}><Printer aria-hidden />In</button>
          <button type="button" aria-expanded={tool === 'color'} aria-controls="catalog-tool-color" onClick={() => toggleTool('color')}><Palette aria-hidden />Màu cross</button>
          <button type="button" aria-expanded={tool === 'related'} aria-controls="catalog-tool-related" onClick={() => toggleTool('related')}><Layers aria-hidden />Bộ liên quan</button>
          <button type="button" aria-expanded={tool === 'filter'} aria-controls="catalog-tool-filter" onClick={() => toggleTool('filter')}><Filter aria-hidden />Bộ lọc</button>
          {isFiltered && <button className="catalog-clear" type="button" onClick={resetFilters}>Xóa bộ lọc</button>}
        </div>
        <div className="catalog-tool-panel" id="catalog-tool-color" hidden={tool !== 'color'}>
          <p className="catalog-muted">Màu mặt đáy trong hình 2D</p>
          <CrossColors cross={cross} setCross={setCross} />
        </div>
        <div className="catalog-tool-panel" id="catalog-tool-related" hidden={tool !== 'related'}>
          <nav className="catalog-tools-links" aria-label="Bộ liên quan">{ALG_SETS.filter((item) => item.id !== set).map((item) => <Link key={item.id} to={catalogHref(item.id)}>{item.shortName} · {setNotes[item.id].title}</Link>)}<Link to="/learn/beginner">Phương pháp cơ bản</Link></nav>
        </div>
        <div className="catalog-tool-panel" id="catalog-tool-filter" hidden={tool !== 'filter'}>
          <label htmlFor="catalog-status">Trạng thái học</label>
          <select id="catalog-status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">Mọi trạng thái</option>
            {Object.entries(FORMULA_STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="catalog-groups" role="group" aria-label="Nhóm trường hợp">
          <button type="button" aria-pressed={group === 'all'} onClick={() => setGroup('all')}>Tất cả <span>{matches.length}</span></button>
          {[...groupCounts].map(([id, count]) => <button key={id} type="button" aria-pressed={group === id} onClick={() => setGroup(id)}><span className="catalog-group-label" lang="en">{labels.get(id) ?? id}</span> <span>{count}</span></button>)}
        </div>
        <div className="catalog-layout">
          <aside className="catalog-about" aria-labelledby="catalog-about-title">
            <h2 id="catalog-about-title">Về {set.toUpperCase()}</h2>
            <p>{note.description}</p><p>{note.tip}</p>
            <Link to={`/learn/${set}`}>Mở thư viện luyện tập →</Link>
          </aside>
          <div className="catalog-list">
            <p role="status" className="catalog-list-count">{visible.length} / {cases.length} trường hợp</p>
            {visible.length === 0 && <p className="catalog-empty">Không có trường hợp phù hợp.</p>}
            {[...groupCounts.keys()].map((id) => {
              const entries = visibleGroups.get(id)
              if (!entries?.length) return null
              const label = labels.get(id) ?? id
              return <section key={id} className="catalog-section" aria-labelledby={`catalog-group-${id}`}>
                <header><h2 id={`catalog-group-${id}`} lang="en">{label}</h2><span>{entries.length} ca</span></header>
                {entries.map((entry) => <CatalogCase key={entry.id} entry={entry} group={label} colorMap={crossColorMaps[cross]} saved={progress.get(entry.id)} previewIndex={preview?.caseId === entry.id ? preview.index : undefined} onPreview={setPreview} />)}
              </section>
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
