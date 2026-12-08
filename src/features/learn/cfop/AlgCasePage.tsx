import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ChevronLeftIcon, ChevronRightIcon } from '../../../components/layout/icons'
import { NavbarDropdown } from '../../../components/NavbarDropdown'
import { Button } from '../../../components/ui/button'
import { Field, FieldLabel } from '../../../components/ui/field'
import { Input } from '../../../components/ui/input'
import { casesOfSet, getCase, getGroupName, isAlgSetId, neighbourCases, stickeringOfSet, type AlgCase } from '../../../data/algs'
import type { LearnStatus } from '../../../lib/types'
import { FormulaDiagram } from '../FormulaDiagram'
import { LearnNav } from '../LearnNav'
import { FORMULA_LANDING } from '../learnNavigation'
import { AlgText, STATUS_DOT, STATUS_LABEL, saveAlgProgress, useAlgProgressMap } from '../shared'

const STATUSES: LearnStatus[] = ['unknown', 'learning', 'learned']

export default function AlgCasePage() {
  const { set, caseId } = useParams()
  const algCase = caseId ? getCase(caseId) : undefined
  if (!set || !isAlgSetId(set)) return <Navigate to={FORMULA_LANDING} replace />
  if (!algCase || algCase.set !== set) return <Navigate to={`/learn/${set}`} replace />
  return <AlgCaseContent key={algCase.id} algCase={algCase} />
}

function AlgCaseContent({ algCase }: { algCase: AlgCase }) {
  const progressMap = useAlgProgressMap()
  const progress = progressMap.get(algCase.id)
  const [selected, setSelected] = useState<number | null>(null)
  const [draft, setDraft] = useState<string | null>(null)
  const [savedCustom, setSavedCustom] = useState<string | null>(null)
  const { set } = algCase
  const chosenIndex = Math.max(0, Math.min(selected ?? progress?.chosenAlg ?? 0, algCase.algs.length - 1))
  const customAlg = savedCustom ?? progress?.customAlg?.trim() ?? ''
  const customInput = draft ?? customAlg
  const activeAlg = customAlg || algCase.algs[chosenIndex]
  const status = progress?.status ?? 'unknown'
  const { prev, next } = neighbourCases(algCase.id)
  const groupName = getGroupName(set, algCase.group)
  const groupCases = casesOfSet(set).filter((c) => c.group === algCase.group)
  const chooseAlg = (index: number) => {
    setSelected(index)
    setDraft(null)
    setSavedCustom('')
    void saveAlgProgress(algCase.id, { chosenAlg: index, customAlg: undefined })
  }
  const applyCustom = () => {
    if (draft === null) return
    const custom = draft.trim()
    setDraft(null)
    setSavedCustom(custom)
    void saveAlgProgress(algCase.id, { customAlg: custom || undefined })
  }

  return (
    <div className="learn-page formula-page">
      <LearnNav />
      <header className="formula-heading">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h1>{algCase.name}</h1>
          <span className="text-sm text-muted-foreground">{groupName}</span>
        </div>
        <nav className="flex flex-wrap gap-2" aria-label="Case navigation">
          <Button asChild variant="ghost" className="min-h-11"><Link to={`/learn/${set}`}>All {set.toUpperCase()} cases</Link></Button>
          {prev && <Button asChild variant="outline" className="min-h-11 min-w-11"><Link to={`/learn/${set}/${prev.id}`} aria-label={`Previous case: ${prev.name}`} title={prev.name}><ChevronLeftIcon /></Link></Button>}
          {next && <Button asChild variant="outline" className="min-h-11 min-w-11"><Link to={`/learn/${set}/${next.id}`} aria-label={`Next case: ${next.name}`} title={next.name}><ChevronRightIcon /></Link></Button>}
        </nav>
      </header>
      <section className="learn-surface formula-recognition p-3 sm:p-4" aria-label="Selected formula">
        {algCase.setup && <FormulaDiagram setup={algCase.setup} stickering={algCase.stickering ?? stickeringOfSet(set)} lastLayer={set !== 'f2l'} label={`Recognition: ${algCase.name}`} />}
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">{customAlg ? 'Custom algorithm' : `Selected · #${chosenIndex + 1}`}</h2>
          <AlgText alg={activeAlg} className="formula-sequence mt-1 block font-semibold" />
        </div>
      </section>
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="learn-surface flex min-w-0 flex-col gap-3 p-3 sm:p-4">
          <h2 className="text-sm font-semibold">Algorithm variants <span className="font-normal text-muted-foreground">· {algCase.algs.length}</span></h2>
          <div className="grid gap-2">
            {algCase.algs.map((alg, i) => (
              <button key={i} type="button" onClick={() => chooseAlg(i)} className="learn-alg-choice" data-active={!customAlg && i === chosenIndex} aria-pressed={!customAlg && i === chosenIndex}>
                <span className="shrink-0 text-xs text-muted-foreground">#{i + 1}</span>
                <AlgText alg={alg} className="formula-sequence min-w-0 text-sm" />
              </button>
            ))}
          </div>
        </section>
        <div className="grid min-w-0 gap-3">
          <form className="learn-surface grid min-w-0 gap-3 p-3 sm:p-4" onSubmit={(event) => { event.preventDefault(); applyCustom() }}>
            <Field><FieldLabel htmlFor="custom-algorithm">Your algorithm</FieldLabel>
              <Input id="custom-algorithm" className="min-h-11 font-mono" placeholder="e.g. R U R' U'" value={customInput} onChange={(event) => setDraft(event.target.value)} onBlur={applyCustom} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="outline" className="min-h-11">Save</Button>
              <Button type="button" variant="ghost" className="min-h-11" onClick={() => chooseAlg(chosenIndex)}>Reset to default</Button>
            </div>
          </form>
          <div className="learn-surface flex flex-wrap items-center justify-between gap-2 p-3 sm:p-4">
            <span className="text-sm font-medium" aria-hidden="true">Status</span>
            <NavbarDropdown label="Learning progress" value={status} options={STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))} onChange={(value) => void saveAlgProgress(algCase.id, { status: value as LearnStatus })} />
          </div>
        </div>
      </div>
      {groupCases.length > 1 && <nav className="learn-surface p-3 sm:p-4" aria-label="Cases in this group">
        <h2 className="mb-2 text-sm font-semibold">{groupName}</h2>
        <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-5">
          {groupCases.map((c) => <Link key={c.id} to={`/learn/${set}/${c.id}`} className="learn-group flex min-h-11 min-w-0 items-center gap-2 break-words" data-active={c.id === algCase.id} aria-current={c.id === algCase.id ? 'page' : undefined}>
            <span className={`size-1.5 shrink-0 rounded-full ${STATUS_DOT[progressMap.get(c.id)?.status ?? 'unknown']}`} aria-hidden="true" /><span className="min-w-0">{c.name}</span>
          </Link>)}
        </div>
      </nav>}
    </div>
  )
}
