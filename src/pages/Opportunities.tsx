import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Bookmark, BookmarkCheck, Briefcase, Check, Info, Pencil, Plus, Trash2, X } from 'lucide-react'
import { Amount, EmptyState, MoneyInput, PageHeader, Row } from '@/components/common'
import { Badge, Button, Card, CardBody, CardHeader, Field, Input, NativeSelect, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } from '@/components/ui'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { EntryList, useEntryDialog } from '@/components/recurring'
import { useOpportunities, useSkills, useTransactions } from '@/hooks/data'
import { CRITERIA, catalogItem, rankOpportunities, type CatalogItem, type Ranked } from '@/lib/opportunities'
import { opportunityResults } from '@/lib/cashflow'
import { deleteOpportunity, saveOpportunity } from '@/db/repo'
import { OPPORTUNITY_STATUSES, type Opportunity, type OpportunityStatus } from '@/db/schema'
import { type Cents } from '@/lib/money'

const STATUS_LABEL: Record<OpportunityStatus, string> = { researching: 'Researching', planning: 'Planning', 'in-progress': 'In progress', earning: 'Earning', abandoned: 'Abandoned' }
const STATUS_TONE: Record<OpportunityStatus, 'neutral' | 'warning' | 'positive' | 'accent'> = { researching: 'neutral', planning: 'warning', 'in-progress': 'warning', earning: 'positive', abandoned: 'neutral' }

export default function Opportunities() {
  const saved = useOpportunities()
  const [tab, setTab] = useState(saved.length ? 'mine' : 'ideas')
  return (
    <>
      <PageHeader title="Income opportunities" description="Realistic ways to earn more with the skills you already have, ranked for one person working alongside a full-time job." />
      <Card className="mb-6 bg-surface-2/50">
        <CardBody className="flex gap-3 pt-4 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-muted" />
          <p className="text-muted">
            Prices and revenue are rough South African market ranges to plan with, <strong className="text-foreground">not promises</strong>. Revenue is money in before costs and tax; profit is what's left after them, and only your own recorded results show it.
            Before taking paid work, check your employment contract for limits on outside work and who owns what you build.
          </p>
        </CardBody>
      </Card>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="mine">My opportunities ({saved.length})</TabsTrigger>
          <TabsTrigger value="ideas">Ranked ideas</TabsTrigger>
        </TabsList>
        <TabsContent value="mine"><Mine onExplore={() => setTab('ideas')} /></TabsContent>
        <TabsContent value="ideas"><Ideas onSaved={() => setTab('mine')} /></TabsContent>
      </Tabs>
    </>
  )
}

// ── Ranked catalogue ────────────────────────────────────────────────────────────────────────

const fromCatalog = (c: CatalogItem) => ({
  catalogKey: c.key, name: c.name, description: c.description, skills: [...c.skills], startupCost: c.startupCost,
  timeCommitment: c.time, earningModel: c.pricing, difficulty: c.difficulty, firstSteps: [c.firstStep],
})

function Ideas({ onSaved }: { onSaved: () => void }) {
  const saved = useOpportunities()
  const skills = useSkills()
  const ranked = useMemo(() => rankOpportunities(skills), [skills])
  const [custom, setCustom] = useState(false)
  const savedKeys = new Set(saved.map((o) => o.catalogKey))
  const save = async (c: CatalogItem) => {
    await saveOpportunity({ ...fromCatalog(c), status: 'researching' })
    toast.success(`Saved “${c.name}”`, { action: { label: 'View', onClick: onSaved } })
  }
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Ranked by skill fit, start-up cost, time to start, profitability, difficulty, fit alongside a job and recurring potential. <a className="text-accent underline" href="#/settings">Edit your skills</a></p>
        <Button variant="outline" onClick={() => setCustom(true)}><Plus />Add your own idea</Button>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {ranked.map((r, i) => (
          <Card key={r.item.key} className="flex flex-col">
            <CardHeader
              title={<span className="flex items-baseline gap-2"><span className="text-muted num">{i + 1}.</span>{r.item.name}</span>}
              description={r.item.description}
              action={<Badge tone={r.score >= 80 ? 'positive' : r.score >= 65 ? 'warning' : 'neutral'} className="num" title="Weighted score out of 100">{r.score}/100</Badge>}
            />
            <CardBody className="flex flex-1 flex-col">
              <div className="grid gap-0.5 text-sm">
                <Row label="Suggested pricing">{r.item.pricing}</Row>
                <Row label="Start-up cost">{r.item.startupCost}</Row>
                <Row label="Time">{r.item.time}</Row>
                <Row label="Recurring revenue">{r.item.recurring}</Row>
                <Row label="Difficulty">{r.item.difficulty}</Row>
              </div>
              <p className="mt-3 rounded-md bg-accent-soft/50 px-3 py-2 text-sm"><span className="font-medium">First step:</span> {r.item.firstStep}</p>
              <details className="mt-3 flex-1 text-sm">
                <summary className="cursor-pointer text-[13px] text-accent">Details and score</summary>
                <IdeaDetails r={r} />
              </details>
              <div className="mt-4 border-t border-border pt-3">
                {savedKeys.has(r.item.key)
                  ? <Button size="sm" variant="outline" disabled><BookmarkCheck />Saved</Button>
                  : <Button size="sm" onClick={() => save(r.item)}><Bookmark />Save</Button>}
              </div>
            </CardBody>
          </Card>
        ))}
      </div>
      <OpportunityForm open={custom} onOpenChange={setCustom} />
    </>
  )
}

function IdeaDetails({ r }: { r: Ranked }) {
  const c = r.item
  return (
    <div className="mt-2 grid gap-3">
      <dl className="grid gap-2">
        <div><dt className="text-xs font-medium text-muted">Problem it solves</dt><dd>{c.problem}</dd></div>
        <div><dt className="text-xs font-medium text-muted">Target customer</dt><dd>{c.customer}</dd></div>
        <div><dt className="text-xs font-medium text-muted">Finding the first customer</dt><dd>{c.firstCustomer}</dd></div>
        <div><dt className="text-xs font-medium text-muted">Potential revenue (not profit)</dt><dd>{c.revenue}. Estimate only.</dd></div>
      </dl>
      <div>
        <p className="text-xs font-medium text-muted">Required skills</p>
        <div className="mt-1 flex flex-wrap gap-1">
          {r.matched.map((s) => <Badge key={s} tone="positive"><Check className="size-3" />{s}</Badge>)}
          {r.missing.map((s) => <Badge key={s} tone="negative"><X className="size-3" />{s}</Badge>)}
          {c.otherSkills.map((s) => <Badge key={s}>{s}</Badge>)}
        </div>
      </div>
      <div>
        <p className="text-xs font-medium text-muted">Score breakdown (1–5, higher is better)</p>
        <table className="mt-1 w-full text-xs">
          <tbody className="divide-y divide-border">
            {CRITERIA.map((k) => {
              const v = k.key === 'skillFit' ? r.skillFit : c.scores[k.key]
              return <tr key={k.key}><td className="py-1">{k.label}</td><td className="py-1 text-right text-muted">×{k.weight}</td><td className="w-10 py-1 text-right font-medium num">{Number.isInteger(v) ? v : v.toFixed(1)}</td></tr>
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ── Saved opportunities ─────────────────────────────────────────────────────────────────────

function Mine({ onExplore }: { onExplore: () => void }) {
  const opps = useOpportunities()
  const txs = useTransactions()
  const [editing, setEditing] = useState<Opportunity | null>(null)
  const [toDelete, setToDelete] = useState<Opportunity | null>(null)
  const entries = useEntryDialog()

  if (opps.length === 0) {
    return <EmptyState icon={Briefcase} title="No saved opportunities" action={<Button onClick={onExplore}>See ranked ideas</Button>}>Save an idea to track its status and notes, and record what it actually earns and costs.</EmptyState>
  }
  const order = (s: OpportunityStatus) => (['earning', 'in-progress', 'planning', 'researching', 'abandoned'] as const).indexOf(s)
  return (
    <>
      {entries.dialog}
      <div className="grid gap-4 lg:grid-cols-2">
        {[...opps].sort((a, b) => order(a.status) - order(b.status)).map((o) => {
          const r = opportunityResults(o.id, txs)
          const c = catalogItem(o.catalogKey)
          const linked = txs.filter((t) => t.opportunityId === o.id)
          return (
            <Card key={o.id} className={o.status === 'abandoned' ? 'opacity-70' : undefined}>
              <CardHeader title={o.name} description={<Badge tone={STATUS_TONE[o.status]}>{STATUS_LABEL[o.status]}</Badge>} action={
                <NativeSelect aria-label={`Status of ${o.name}`} className="h-8 w-36 text-[13px]" value={o.status}
                  onChange={async (e) => { const st = e.target.value as OpportunityStatus; await saveOpportunity({ ...o, status: st }); toast.success(`Marked as ${STATUS_LABEL[st].toLowerCase()}`) }}>
                  {OPPORTUNITY_STATUSES.map((st) => <option key={st} value={st}>{STATUS_LABEL[st]}</option>)}
                </NativeSelect>
              } />
              <CardBody>
                <div className="grid grid-cols-3 gap-x-4 rounded-md bg-surface-2/60 px-3 py-2">
                  <div><p className="text-xs text-muted">Revenue</p><Amount cents={r.revenue} className="font-medium" /></div>
                  <div><p className="text-xs text-muted">Direct costs</p><Amount cents={r.costs} className="font-medium" /></div>
                  <div><p className="text-xs text-muted">Profit</p><Amount cents={r.profit} tone="auto" className="font-medium" /></div>
                </div>
                <p className="mt-2 text-xs text-muted">
                  {r.count ? `From ${r.count} recorded entr${r.count === 1 ? 'y' : 'ies'}. Profit here is before tax.` : 'Nothing recorded yet. When it earns or costs money, record it here.'}
                  {o.estimatedMonthlyCents !== undefined ? <> Your own estimate: <Amount cents={o.estimatedMonthlyCents} /> a month.</> : null}
                </p>
                {o.notes ? <p className="mt-3 whitespace-pre-wrap text-sm">{o.notes}</p> : null}
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer text-[13px] text-accent">Details{linked.length ? ` and ${linked.length} entr${linked.length === 1 ? 'y' : 'ies'}` : ''}</summary>
                  <div className="mt-2 grid gap-1">
                    <p>{o.description}</p>
                    <Row label="Pricing">{c?.pricing ?? (o.earningModel || '—')}</Row>
                    <Row label="Start-up cost">{c?.startupCost ?? (o.startupCost || '—')}</Row>
                    <Row label="Time">{c?.time ?? (o.timeCommitment || '—')}</Row>
                    {c ? <p className="mt-1"><span className="font-medium">First step:</span> {c.firstStep}</p> : o.firstSteps[0] ? <p className="mt-1"><span className="font-medium">First step:</span> {o.firstSteps[0]}</p> : null}
                    {linked.length ? <div className="mt-2 border-t border-border"><EntryList entries={linked} onEdit={entries.edit} emptyText="" /></div> : null}
                  </div>
                </details>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
                  <Button size="sm" onClick={() => entries.add('income', o.id)}><Plus />Record income</Button>
                  <Button size="sm" variant="outline" onClick={() => entries.add('expense', o.id)}><Plus />Record cost</Button>
                  <span className="flex-1" />
                  <Button size="icon-sm" variant="ghost" aria-label={`Edit ${o.name}`} onClick={() => setEditing(o)}><Pencil /></Button>
                  <Button size="icon-sm" variant="ghost" aria-label={`Delete ${o.name}`} onClick={() => setToDelete(o)}><Trash2 /></Button>
                </div>
              </CardBody>
            </Card>
          )
        })}
      </div>
      <OpportunityForm open={!!editing} opportunity={editing ?? undefined} onOpenChange={(v) => !v && setEditing(null)} />
      <ConfirmDialog open={!!toDelete} onOpenChange={(v) => !v && setToDelete(null)} title={`Delete “${toDelete?.name}”?`}
        description="Your notes and status are removed. Recorded income stays under Additional income; recorded costs are kept and listed in Settings under data from removed features." confirmLabel="Delete opportunity"
        onConfirm={async () => { if (toDelete) { await deleteOpportunity(toDelete.id); toast.success('Opportunity deleted') } setToDelete(null) }} />
    </>
  )
}

function OpportunityForm({ open, opportunity, onOpenChange }: { open: boolean; opportunity?: Opportunity; onOpenChange: (o: boolean) => void }) {
  const blank = { name: '', description: '', notes: '', est: null as Cents | null, startupCost: '', timeCommitment: '', earningModel: '', firstStep: '' }
  const [f, setF] = useState(blank)
  const [k, setK] = useState<unknown>(null)
  const cur = open ? opportunity ?? 'new' : null
  if (cur !== k) {
    setK(cur)
    const o = opportunity
    setF(o ? { name: o.name, description: o.description, notes: o.notes ?? '', est: o.estimatedMonthlyCents ?? null, startupCost: o.startupCost, timeCommitment: o.timeCommitment, earningModel: o.earningModel, firstStep: o.firstSteps[0] ?? '' } : blank)
  }
  const set = (key: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [key]: e.target.value }))
  const fromCat = !!catalogItem(opportunity?.catalogKey)
  const submit = async () => {
    if (!f.name.trim()) return
    await saveOpportunity({
      ...(opportunity ?? { status: 'researching' as const, skills: [], difficulty: 'Intermediate' as const }),
      name: f.name.trim(), description: f.description.trim(), notes: f.notes.trim() || undefined, estimatedMonthlyCents: f.est ?? undefined,
      startupCost: f.startupCost.trim(), timeCommitment: f.timeCommitment.trim(), earningModel: f.earningModel.trim(),
      firstSteps: f.firstStep.trim() ? [f.firstStep.trim(), ...(opportunity?.firstSteps.slice(1) ?? [])] : [],
    })
    toast.success(opportunity ? 'Opportunity updated' : 'Opportunity added')
    onOpenChange(false)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange} size="lg" title={opportunity ? `Edit ${opportunity.name}` : 'Add your own idea'}
      footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button disabled={!f.name.trim()} onClick={submit}>{opportunity ? 'Save changes' : 'Add opportunity'}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="o-name" className="sm:col-span-2"><Input id="o-name" value={f.name} maxLength={100} onChange={set('name')} /></Field>
        <Field label="Description" htmlFor="o-desc" className="sm:col-span-2"><Textarea id="o-desc" rows={2} value={f.description} maxLength={2000} onChange={set('description')} /></Field>
        {!fromCat ? <>
          <Field label="Pricing" htmlFor="o-model"><Input id="o-model" value={f.earningModel} maxLength={300} placeholder="e.g. R5 000 per project" onChange={set('earningModel')} /></Field>
          <Field label="Start-up cost" htmlFor="o-cost"><Input id="o-cost" value={f.startupCost} maxLength={200} onChange={set('startupCost')} /></Field>
          <Field label="Time commitment" htmlFor="o-time"><Input id="o-time" value={f.timeCommitment} maxLength={200} onChange={set('timeCommitment')} /></Field>
          <Field label="First step" htmlFor="o-step"><Input id="o-step" value={f.firstStep} maxLength={300} onChange={set('firstStep')} /></Field>
        </> : null}
        <Field label="Your monthly revenue estimate (optional)" htmlFor="o-est" hint="Your guess, shown next to actual results. It isn't used in any calculation."><MoneyInput id="o-est" value={f.est} allowZero onChange={(v) => setF((p) => ({ ...p, est: v }))} /></Field>
        <Field label="Notes" htmlFor="o-notes" className="sm:col-span-2"><Textarea id="o-notes" rows={4} value={f.notes} maxLength={5000} onChange={set('notes')} /></Field>
      </div>
    </Dialog>
  )
}
