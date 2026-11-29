import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { TwistyCube, type TwistyCubeHandle } from '../../../components/cube/TwistyCube'
import { ChevronLeftIcon, ChevronRightIcon, ForwardIcon, PauseIcon, PlayIcon, RewindIcon } from '../../../components/layout/icons'
import { NavbarDropdown } from '../../../components/NavbarDropdown'
import { Button } from '../../../components/ui/button'
import { Field, FieldGroup, FieldLabel } from '../../../components/ui/field'
import { Input } from '../../../components/ui/input'
import { casesOfSet, getCase, getGroupName, isAlgSetId, neighbourCases, stickeringOfSet } from '../../../data/algs'
import { db, uid } from '../../../db/db'
import type { LearnStatus } from '../../../lib/types'
import { LearnNav } from '../LearnNav'
import { AlgText, STATUS_DOT, STATUS_LABEL, saveAlgProgress, useAlgProgressMap } from '../shared'

const STATUSES: LearnStatus[] = ['unknown', 'learning', 'learned']

export default function AlgCasePage() {
  const { set, caseId } = useParams()
  const progressMap = useAlgProgressMap()
  const ref = useRef<TwistyCubeHandle>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [customInput, setCustomInput] = useState<string | null>(null)
  const [anchor, setAnchor] = useState<'case' | 'solved'>('case')
  const [tempo, setTempo] = useState(1)
  const [backView, setBackView] = useState<'none' | 'side-by-side'>('none')
  const algCase = caseId ? getCase(caseId) : undefined
  const progress = algCase ? progressMap.get(algCase.id) : undefined

  useEffect(() => {
    if (!progress) return
    setSelected((cur) => cur ?? progress.chosenAlg)
    setCustomInput((cur) => cur ?? progress.customAlg ?? '')
  }, [progress])

  if (!algCase || !set || !isAlgSetId(set) || algCase.set !== set) {
    return <Navigate to={set && isAlgSetId(set) ? `/learn/${set}` : '/learn'} replace />
  }

  const chosenIndex = Math.min(selected ?? 0, algCase.algs.length - 1)
  const customAlg = (customInput ?? '').trim()
  const effectiveAlg = customAlg || algCase.algs[chosenIndex]
  const status = progress?.status ?? 'unknown'
  const { prev, next } = neighbourCases(algCase.id)
  const groupCases = casesOfSet(algCase.set).filter((c) => c.group === algCase.group)
  const chooseAlg = (index: number) => {
    setSelected(index)
    setCustomInput('')
    void saveAlgProgress(algCase.id, { chosenAlg: index, customAlg: undefined })
  }
  const applyCustom = () => {
    void saveAlgProgress(algCase.id, { customAlg: customAlg || undefined })
  }
  const mark = async (s: LearnStatus) => {
    await saveAlgProgress(algCase.id, { status: s })
    if (s !== 'unknown') await db.trainerResults.add({ id: uid(), caseId: algCase.id, time: 0, createdAt: Date.now(), mode: 'timed' })
  }

  return (
    <div className="learn-page">
      <LearnNav />
      <header className="learn-header flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-muted-foreground" aria-label="Breadcrumb">
            <Link to="/learn" className="hover:text-primary">Academy</Link><span aria-hidden="true">/</span>
            <Link to={`/learn/${set}`} className="hover:text-primary">{set.toUpperCase()}</Link><span aria-hidden="true">/</span>
            <span>{getGroupName(algCase.set, algCase.group)}</span>
          </nav>
          <nav className="flex gap-2" aria-label="Adjacent cases">
            {prev && <Button asChild variant="outline" size="sm"><Link to={`/learn/${set}/${prev.id}`} aria-label={`Previous case: ${prev.name}`} title={prev.name}><ChevronLeftIcon data-icon="inline-start" /><span className="hidden max-w-28 truncate sm:inline">{prev.name}</span></Link></Button>}
            {next && <Button asChild variant="outline" size="sm"><Link to={`/learn/${set}/${next.id}`} aria-label={`Next case: ${next.name}`} title={next.name}><span className="hidden max-w-28 truncate sm:inline">{next.name}</span><ChevronRightIcon data-icon="inline-end" /></Link></Button>}
          </nav>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="learn-title">{algCase.name}</h1>
          <span className="flex items-center gap-2 text-sm text-muted-foreground"><span className={`size-2 rounded-full ${STATUS_DOT[status]}`} />{STATUS_LABEL[status]}</span>
        </div>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        <section className="learn-surface flex min-w-0 flex-col gap-4 p-4 sm:p-6 lg:sticky lg:top-6" aria-label="Algorithm player">
          <div className="aspect-square overflow-hidden rounded-lg bg-muted/40">
            <TwistyCube ref={ref} alg={effectiveAlg} setupAlg={algCase.setup ?? ''} setupAnchor={anchor === 'case' ? 'end' : 'start'} stickering={algCase.stickering ?? stickeringOfSet(algCase.set)} tempoScale={tempo} backView={backView} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => ref.current?.play()}><PlayIcon data-icon="inline-start" />Play</Button>
            <Button variant="outline" size="sm" onClick={() => ref.current?.pause()}><PauseIcon data-icon="inline-start" />Pause</Button>
            <Button variant="icon-action" size="icon-sm" onClick={() => ref.current?.jumpToStart()} aria-label="Jump to start"><RewindIcon /></Button>
            <Button variant="icon-action" size="icon-sm" onClick={() => ref.current?.jumpToEnd()} aria-label="Jump to end"><ForwardIcon /></Button>
            <NavbarDropdown label="Playback speed" value={String(tempo)} onChange={(value) => setTempo(Number(value))}
              options={[0.3, 0.5, 1, 1.5, 2].map((value) => ({ value: String(value), label: `${value}×` }))} />
            <Button variant="ghost" size="sm" aria-pressed={backView !== 'none'} onClick={() => setBackView(backView === 'none' ? 'side-by-side' : 'none')}>{backView === 'none' ? 'Back view' : 'Hide back'}</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
            <NavbarDropdown label="Show cube state" value={anchor} onChange={(value) => setAnchor(value as 'case' | 'solved')}
              options={[{ value: 'case', label: 'Case state' }, { value: 'solved', label: 'From solved' }]} />
            {algCase.setup && <p className="min-w-0 text-xs text-muted-foreground">Setup: <AlgText alg={algCase.setup} className="break-words" /></p>}
          </div>
        </section>
        <div className="flex min-w-0 flex-col gap-4">
          <section className="learn-surface flex flex-col gap-4 p-5">
            <div className="flex items-baseline justify-between gap-2"><h2 className="font-semibold">Algorithms</h2><span className="text-xs text-muted-foreground">Tap to use</span></div>
            <div className="flex flex-col gap-2">
              {algCase.algs.map((a, i) => <button key={a + i} onClick={() => chooseAlg(i)} className="learn-alg-choice" data-active={!customAlg && i === chosenIndex} aria-pressed={!customAlg && i === chosenIndex}>
                <span className="shrink-0 text-xs text-muted-foreground">#{i + 1}</span><AlgText alg={a} className="min-w-0 break-words text-sm leading-relaxed" />
              </button>)}
            </div>
          </section>
          <section className="learn-surface flex flex-col gap-4 p-5">
            <FieldGroup><Field><FieldLabel htmlFor="custom-algorithm">Your algorithm</FieldLabel>
              <Input id="custom-algorithm" placeholder="e.g. R U R' U'" value={customInput ?? ''} onChange={(e) => setCustomInput(e.target.value)} onBlur={applyCustom} />
            </Field></FieldGroup>
            <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={applyCustom}>Save</Button><Button variant="ghost" size="sm" onClick={() => chooseAlg(chosenIndex)}>Reset to default</Button></div>
          </section>
          <section className="learn-surface flex flex-col gap-4 p-5">
            <h2 className="font-semibold">Progress</h2>
            <NavbarDropdown label="Learning progress" value={status} options={STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))} onChange={(value) => void mark(value as LearnStatus)} />
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm"><Link to={`/trainer?case=${algCase.id}`}>Practice this case</Link></Button>
              {next && <Button asChild variant="ghost" size="sm"><Link to={`/learn/${set}/${next.id}`}>Next case<ChevronRightIcon data-icon="inline-end" /></Link></Button>}
            </div>
          </section>
          {groupCases.length > 1 && <nav className="learn-surface flex flex-col gap-3 p-5" aria-label="Cases in this group">
            <h2 className="text-sm font-semibold">{getGroupName(algCase.set, algCase.group)}</h2>
            <div className="grid grid-cols-2 gap-1">
              {groupCases.map((c) => <Link key={c.id} to={`/learn/${set}/${c.id}`} className="learn-group flex min-w-0 items-center gap-2" data-active={c.id === algCase.id} aria-current={c.id === algCase.id ? 'page' : undefined}>
                <span className={`size-1.5 shrink-0 rounded-full ${STATUS_DOT[progressMap.get(c.id)?.status ?? 'unknown']}`} /><span className="truncate">{c.name}</span>
              </Link>)}
            </div>
          </nav>}
        </div>
      </div>
    </div>
  )
}
