import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Bookmark, BookmarkCheck, Briefcase, Pencil, Plus, Trash2 } from 'lucide-react'
import { Amount, EmptyState, MoneyInput, PageHeader, Row } from '@/components/common'
import { Badge, Button, Card, CardBody, CardHeader, Field, Input, NativeSelect, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } from '@/components/ui'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { useTransactionDialog } from '@/components/transactions'
import { useOpportunities, useTransactions } from '@/hooks/data'
import { OPPORTUNITY_CATALOG, type CatalogItem } from '@/lib/opportunities'
import { deleteOpportunity, saveOpportunity } from '@/db/repo'
import { OPPORTUNITY_STATUSES, type Opportunity, type OpportunityStatus } from '@/db/schema'
import { lastMonths, today, formatDate } from '@/lib/dates'
import { type Cents } from '@/lib/money'

const STATUS_LABEL: Record<OpportunityStatus, string> = { researching: 'Researching', planned: 'Planned', active: 'Active', completed: 'Completed' }
const STATUS_TONE: Record<OpportunityStatus, 'neutral' | 'warning' | 'positive' | 'accent'> = { researching: 'neutral', planned: 'warning', active: 'positive', completed: 'accent' }

export default function Opportunities() {
  const saved = useOpportunities()
  const [tab, setTab] = useState(saved.length ? 'mine' : 'explore')
  return (
    <>
      <PageHeader title="Income opportunities" description="Realistic ways to add a second income stream, starting with ones that use software development skills and cost little to start. No earnings are guaranteed; what counts is the income you actually record." />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="mine">My opportunities ({saved.length})</TabsTrigger>
          <TabsTrigger value="explore">Explore ideas</TabsTrigger>
        </TabsList>
        <TabsContent value="mine"><Mine onExplore={() => setTab('explore')} /></TabsContent>
        <TabsContent value="explore"><Explore onSaved={() => setTab('mine')} /></TabsContent>
      </Tabs>
    </>
  )
}

function OpportunityDetails({ o }: { o: Pick<CatalogItem, 'description' | 'skills' | 'startupCost' | 'timeCommitment' | 'earningModel' | 'firstSteps'> }) {
  return (
    <>
      <p className="text-sm">{o.description}</p>
      <div className="mt-3 grid gap-1 text-sm">
        <Row label="Startup cost">{o.startupCost}</Row>
        <Row label="Time">{o.timeCommitment}</Row>
        <Row label="Earning model">{o.earningModel}</Row>
      </div>
      <div className="mt-3 flex flex-wrap gap-1">{o.skills.map((s) => <Badge key={s}>{s}</Badge>)}</div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-[13px] text-accent">First steps</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5">{o.firstSteps.map((s) => <li key={s}>{s}</li>)}</ol>
      </details>
    </>
  )
}

function Explore({ onSaved }: { onSaved: () => void }) {
  const saved = useOpportunities()
  const [custom, setCustom] = useState(false)
  const savedKeys = new Set(saved.map((o) => o.catalogKey))
  const save = async (c: CatalogItem) => {
    const { key, ...rest } = c
    await saveOpportunity({ ...rest, catalogKey: key, status: 'researching' })
    toast.success(`Saved “${c.name}”`, { action: { label: 'View', onClick: onSaved } })
  }
  return (
    <>
      <div className="mb-4 flex justify-end"><Button variant="outline" onClick={() => setCustom(true)}><Plus />Add your own idea</Button></div>
      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {OPPORTUNITY_CATALOG.map((c) => (
          <Card key={c.key} className="flex flex-col">
            <CardHeader title={c.name} action={<Badge tone={c.difficulty === 'Beginner' ? 'positive' : c.difficulty === 'Intermediate' ? 'warning' : 'negative'}>{c.difficulty}</Badge>} />
            <CardBody className="flex flex-1 flex-col">
              <div className="flex-1"><OpportunityDetails o={c} /></div>
              <div className="mt-4 border-t border-border pt-3">
                {savedKeys.has(c.key)
                  ? <Button size="sm" variant="outline" disabled><BookmarkCheck />Saved</Button>
                  : <Button size="sm" onClick={() => save(c)}><Bookmark />Save to my opportunities</Button>}
              </div>
            </CardBody>
          </Card>
        ))}
      </div>
      <OpportunityForm open={custom} onOpenChange={setCustom} />
    </>
  )
}

function Mine({ onExplore }: { onExplore: () => void }) {
  const opps = useOpportunities()
  const txs = useTransactions()
  const [editing, setEditing] = useState<Opportunity | null>(null)
  const [toDelete, setToDelete] = useState<Opportunity | null>(null)
  const d = useTransactionDialog('income')
  const since = lastMonths(today(), 3)[0]!.start

  const stats = useMemo(() => new Map(opps.map((o) => {
    const linked = txs.filter((t) => t.opportunityId === o.id)
    const income = linked.filter((t) => t.kind === 'income').reduce((s, t) => s + t.amountCents, 0)
    const costs = linked.filter((t) => t.kind === 'expense').reduce((s, t) => s + t.amountCents, 0)
    const recentIncome = linked.filter((t) => t.kind === 'income' && t.date >= since).reduce((s, t) => s + t.amountCents, 0)
    return [o.id, { income, costs, profit: income - costs, avgMonthly: Math.round(recentIncome / 3), count: linked.length, first: linked.map((t) => t.date).sort()[0] }]
  })), [opps, txs, since])

  if (opps.length === 0) {
    return <EmptyState icon={Briefcase} title="No saved opportunities" action={<Button onClick={onExplore}>Explore ideas</Button>}>Save an idea to track its status, your notes, and the income and costs it actually produces.</EmptyState>
  }
  const order = (s: OpportunityStatus) => ['active', 'planned', 'researching', 'completed'].indexOf(s)
  return (
    <>
      {d.dialog}
      <div className="grid gap-4 lg:grid-cols-2">
        {[...opps].sort((a, b) => order(a.status) - order(b.status)).map((o) => {
          const s = stats.get(o.id)!
          return (
            <Card key={o.id}>
              <CardHeader title={o.name} description={o.difficulty} action={
                <NativeSelect aria-label={`Status of ${o.name}`} className="h-8 w-36 text-[13px]" value={o.status} onChange={async (e) => { await saveOpportunity({ ...o, status: e.target.value as OpportunityStatus }); toast.success(`Marked as ${STATUS_LABEL[e.target.value as OpportunityStatus].toLowerCase()}`) }}>
                  {OPPORTUNITY_STATUSES.map((st) => <option key={st} value={st}>{STATUS_LABEL[st]}</option>)}
                </NativeSelect>
              } />
              <CardBody>
                <Badge tone={STATUS_TONE[o.status]}>{STATUS_LABEL[o.status]}</Badge>
                <div className="mt-3 grid grid-cols-2 gap-x-6 rounded-md bg-surface-2/60 px-3 py-2 sm:grid-cols-4">
                  <div><p className="text-xs text-muted">Actual income</p><Amount cents={s.income} className="font-medium" /></div>
                  <div><p className="text-xs text-muted">Costs</p><Amount cents={s.costs} className="font-medium" /></div>
                  <div><p className="text-xs text-muted">Actual profit</p><Amount cents={s.profit} tone="auto" className="font-medium" /></div>
                  <div><p className="text-xs text-muted">Your estimate</p>{o.estimatedMonthlyCents !== undefined ? <><Amount cents={o.estimatedMonthlyCents} className="font-medium" /><span className="text-xs text-muted">/mo</span></> : <span className="text-sm text-muted">Not set</span>}</div>
                </div>
                <p className="mt-2 text-xs text-muted">
                  {s.count ? <>From {s.count} linked transaction{s.count > 1 ? 's' : ''} since {formatDate(s.first!)}. Last 3 months averaged <Amount cents={s.avgMonthly} /> income per month{o.estimatedMonthlyCents !== undefined ? <> versus your estimate of <Amount cents={o.estimatedMonthlyCents} /></> : null}.</> : 'No linked transactions yet. Record income or costs for this opportunity to see actual results.'}
                </p>
                {o.notes ? <p className="mt-3 whitespace-pre-wrap text-sm">{o.notes}</p> : null}
                <details className="mt-3"><summary className="cursor-pointer text-[13px] text-accent">Details</summary><div className="mt-2"><OpportunityDetails o={o} /></div></details>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
                  <Button size="sm" onClick={() => d.add('income', { opportunityId: o.id, categoryId: 'inc-freelance' })}><Plus />Record income</Button>
                  <Button size="sm" variant="outline" onClick={() => d.add('expense', { opportunityId: o.id, essential: false })}><Plus />Record cost</Button>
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
        description="Your notes and status are removed. Linked income and cost transactions are kept, just no longer linked." confirmLabel="Delete opportunity"
        onConfirm={async () => { if (toDelete) { await deleteOpportunity(toDelete.id); toast.success('Opportunity deleted') } setToDelete(null) }} />
    </>
  )
}

function OpportunityForm({ open, opportunity, onOpenChange }: { open: boolean; opportunity?: Opportunity; onOpenChange: (o: boolean) => void }) {
  const [f, setF] = useState({ name: '', description: '', notes: '', est: null as Cents | null, skills: '', startupCost: '', timeCommitment: '', earningModel: '', difficulty: 'Beginner' as Opportunity['difficulty'] })
  const [k, setK] = useState<unknown>(null)
  const cur = open ? opportunity ?? 'new' : null
  if (cur !== k) {
    setK(cur)
    const o = opportunity
    setF({ name: o?.name ?? '', description: o?.description ?? '', notes: o?.notes ?? '', est: o?.estimatedMonthlyCents ?? null, skills: o?.skills.join(', ') ?? '', startupCost: o?.startupCost ?? '', timeCommitment: o?.timeCommitment ?? '', earningModel: o?.earningModel ?? '', difficulty: o?.difficulty ?? 'Beginner' })
  }
  const set = (key: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [key]: e.target.value }))
  const submit = async () => {
    if (!f.name.trim()) return
    await saveOpportunity({
      ...(opportunity ?? { status: 'researching' as const, firstSteps: [] }),
      name: f.name.trim(), description: f.description.trim(), notes: f.notes.trim() || undefined, estimatedMonthlyCents: f.est ?? undefined,
      skills: f.skills.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 30), startupCost: f.startupCost.trim(), timeCommitment: f.timeCommitment.trim(), earningModel: f.earningModel.trim(), difficulty: f.difficulty,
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
        <Field label="Skills (comma separated)" htmlFor="o-skills"><Input id="o-skills" value={f.skills} onChange={set('skills')} /></Field>
        <Field label="Difficulty" htmlFor="o-diff"><NativeSelect id="o-diff" value={f.difficulty} onChange={set('difficulty')}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></NativeSelect></Field>
        <Field label="Startup cost" htmlFor="o-cost"><Input id="o-cost" value={f.startupCost} maxLength={200} onChange={set('startupCost')} /></Field>
        <Field label="Time commitment" htmlFor="o-time"><Input id="o-time" value={f.timeCommitment} maxLength={200} onChange={set('timeCommitment')} /></Field>
        <Field label="Earning model" htmlFor="o-model"><Input id="o-model" value={f.earningModel} maxLength={300} onChange={set('earningModel')} /></Field>
        <Field label="Your monthly revenue estimate" htmlFor="o-est" hint="An estimate only. Actual income comes from linked transactions."><MoneyInput id="o-est" value={f.est} allowZero onChange={(v) => setF((p) => ({ ...p, est: v }))} /></Field>
        <Field label="Notes" htmlFor="o-notes" className="sm:col-span-2"><Textarea id="o-notes" rows={4} value={f.notes} maxLength={5000} onChange={set('notes')} /></Field>
      </div>
    </Dialog>
  )
}
