import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { AlertTriangle, BookOpen, Briefcase, ListChecks, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import { Amount, EmptyState, MoneyInput, PageHeader, Row, Stat } from '@/components/common'
import { Badge, Button, Card, CardBody, CardHeader, Field, Input, NativeSelect, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } from '@/components/ui'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { EntryList, useEntryDialog } from '@/components/recurring'
import { OpportunityGuide } from '@/components/opportunity-guide'
import { IncomeProfileEditor } from '@/components/income-profile'
import { useEverydaySpending, useOpportunities, useRecurring, useTransactions } from '@/hooks/data'
import { useProfile } from '@/lib/profile'
import {
  STATUS_LABEL, catalogItem, financialContext, highlights, isActive, needsReassessment, nextTask, progress, project, projectFromCatalog,
  recommend, tasksFromGuide, trackerTotals, whyBest, workNext, type Scored,
} from '@/lib/opportunities'
import { opportunityResults } from '@/lib/cashflow'
import { formatDate, today } from '@/lib/dates'
import { formatMoney, type Cents } from '@/lib/money'
import { deleteOpportunity, saveOpportunity } from '@/db/repo'
import { newId } from '@/db/db'
import { OPPORTUNITY_STATUSES, type Opportunity, type OpportunityStatus, type OpportunityTask, type ProjectionAssumptions } from '@/db/schema'

const STATUS_TONE: Record<OpportunityStatus, 'neutral' | 'warning' | 'positive'> = {
  'not-started': 'neutral', researching: 'neutral', preparing: 'warning', 'finding-customers': 'warning', 'in-progress': 'warning',
  earning: 'positive', paused: 'neutral', completed: 'positive', abandoned: 'neutral',
}
const scoreTone = (s: number) => (s >= 70 ? 'positive' : s >= 55 ? 'warning' : 'neutral')

const saveTasks = (o: Opportunity, tasks: OpportunityTask[]) => saveOpportunity({ ...o, tasks })

export default function Opportunities() {
  const opps = useOpportunities()
  const txs = useTransactions()
  const rules = useRecurring()
  const everyday = useEverydaySpending()
  const profile = useProfile()
  const ctx = useMemo(() => financialContext(rules, everyday), [rules, everyday])
  const ranked = useMemo(() => recommend(profile, ctx, { opportunities: opps, transactions: txs }), [profile, ctx, opps, txs])
  const [tab, setTab] = useState('recommended')
  const [guideKey, setGuideKey] = useState<string | null>(null)

  const trackedFor = (key: string) => opps.find((o) => o.catalogKey === key && o.status !== 'abandoned')
  const start = async (s: Scored, assumptions?: ProjectionAssumptions) => {
    await saveOpportunity({ ...projectFromCatalog(s.item), ...(assumptions ? { assumptions } : {}) })
    toast.success(`“${s.item.name}” added to your projects with its checklist`, { action: { label: 'View', onClick: () => { setGuideKey(null); setTab('projects') } } })
  }
  const openGuide = (key: string) => { setGuideKey(key); window.scrollTo({ top: 0 }) }

  const guide = guideKey ? ranked.find((r) => r.item.key === guideKey) : undefined
  if (guide) {
    const tracked = trackedFor(guide.item.key)
    return (
      <OpportunityGuide scored={guide} profile={profile} tracked={tracked} onBack={() => setGuideKey(null)}
        onStart={(a) => void start(guide, a)}
        onSaveAssumptions={(assumptions) => { if (tracked) void saveOpportunity({ ...tracked, assumptions, estimatedMonthlyCents: project(assumptions).revenue }) }} />
    )
  }

  return (
    <>
      <PageHeader title="Income opportunities" description="Your income-generation coach: realistic opportunities matched to your skills, time and money, with a step-by-step plan and a tracker for each." />
      <Overview ranked={ranked} opps={opps} ctxExplanation={ctx.explanation} onOpen={openGuide} onProjects={() => setTab('projects')} />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="recommended">Recommended</TabsTrigger>
          <TabsTrigger value="projects">My projects ({opps.length})</TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
        </TabsList>
        <TabsContent value="recommended"><Recommended ranked={ranked} onOpen={openGuide} onStart={(s) => void start(s)} /></TabsContent>
        <TabsContent value="projects"><Projects onExplore={() => setTab('recommended')} onOpenGuide={openGuide} /></TabsContent>
        <TabsContent value="profile"><IncomeProfileEditor profile={profile} /></TabsContent>
      </Tabs>
      <p className="mt-8 text-xs text-muted">
        Recommendations are deterministic calculations from your profile, your recurring income and expenses, and your own project results. They are not live market research or financial advice.
        Prices and volumes are illustrative assumptions, not guaranteed earnings. Before taking paid work, check your employment contract for limits on outside work and who owns what you build.
      </p>
    </>
  )
}

// ── Overview dashboard ──────────────────────────────────────────────────────────────────────

function Overview({ ranked, opps, ctxExplanation, onOpen, onProjects }: { ranked: Scored[]; opps: readonly Opportunity[]; ctxExplanation: string; onOpen: (k: string) => void; onProjects: () => void }) {
  const txs = useTransactions()
  const t = today()
  const picks = highlights(ranked)
  const totals = trackerTotals(opps, txs)
  const next = workNext(opps).slice(0, 3)
  const warnings = opps.flatMap((o) => { const w = needsReassessment(o, txs, t); return w ? [{ o, w }] : [] })
  const [best, ...others] = picks
  return (
    <div className="mb-6 grid gap-4">
      <Card>
        <CardBody className="grid grid-cols-2 gap-4 pt-4 md:grid-cols-4">
          <Stat label="Active projects" value={totals.active} />
          <Stat label="Income generated" value={<Amount cents={totals.revenue} />} sub="Recorded against projects" />
          <Stat label="Costs incurred" value={<Amount cents={totals.costs} />} />
          <Stat label="Actual profit" value={<Amount cents={totals.profit} tone="auto" />} sub="Before tax" />
        </CardBody>
      </Card>

      {warnings.map(({ o, w }) => (
        <Card key={o.id} className="border-warning/40">
          <CardBody className="flex gap-3 pt-4 text-sm"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" /><p><span className="font-medium">Reassess {o.name}: </span>{w}</p></CardBody>
        </Card>
      ))}

      {best ? (
        <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
          <Card className="border-accent/40">
            <CardHeader title={<span className="text-xs font-medium uppercase tracking-wide text-muted">{best.title}</span>} action={<Badge tone="positive" className="num">{best.scored.score}/100</Badge>} />
            <CardBody>
              <p className="text-lg font-semibold">{best.scored.item.name}</p>
              <p className="mt-2 text-sm text-muted">{best.why}</p>
              <Button className="mt-4" onClick={() => onOpen(best.scored.item.key)}><BookOpen />Open the plan</Button>
            </CardBody>
          </Card>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            {others.map((h) => (
              <button key={h.title} type="button" onClick={() => onOpen(h.scored.item.key)} className="cursor-pointer rounded-lg border border-border bg-surface px-4 py-3 text-left transition-colors hover:bg-surface-2">
                <p className="text-xs text-muted">{h.title}</p>
                <p className="font-medium">{h.scored.item.name} <span className="text-xs font-normal text-muted num">{h.scored.score}/100</span></p>
                <p className="text-xs text-muted">{h.why}</p>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {next.length ? (
        <Card>
          <CardHeader title="Work on next" action={<Button size="sm" variant="ghost" onClick={onProjects}>All projects</Button>} />
          <CardBody>
            <ul className="grid gap-2 text-sm">
              {next.map(({ opportunity: o, task }) => (
                <li key={task.id} className="flex items-start gap-3">
                  <input type="checkbox" className="mt-1" aria-label={`Mark done: ${task.text}`} checked={false}
                    onChange={() => void saveTasks(o, (o.tasks ?? []).map((x) => (x.id === task.id ? { ...x, done: true } : x)))} />
                  <span className="flex-1">{task.text}<span className="block text-xs text-muted">{o.name}{task.dueDate ? ` · due ${formatDate(task.dueDate)}` : ''}{task.dueDate && task.dueDate < today() ? ' (overdue)' : ''}</span></span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      ) : null}
      <p className="text-xs text-muted">Money used for recommendations: {ctxExplanation}</p>
    </div>
  )
}

// ── Recommendations ─────────────────────────────────────────────────────────────────────────

function Recommended({ ranked, onOpen, onStart }: { ranked: Scored[]; onOpen: (k: string) => void; onStart: (s: Scored) => void }) {
  const [all, setAll] = useState(false)
  const [custom, setCustom] = useState(false)
  const fresh = ranked.filter((r) => !r.tracked)
  const shown = all ? ranked : fresh.slice(0, 5)
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted">Your top {Math.min(5, fresh.length)} opportunities, ranked mostly on whether you can realistically start: skills, start-up cost, time to first income and the hours you have. Edit your profile to change them.</p>
        <Button variant="outline" onClick={() => setCustom(true)}><Plus />Add your own idea</Button>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {shown.map((r, i) => {
          const m = project(r.item.defaults)
          return (
            <Card key={r.item.key} className="flex flex-col">
              <CardHeader title={<span className="flex items-baseline gap-2"><span className="text-muted num">{i + 1}.</span>{r.item.name}</span>} description={r.item.category}
                action={<Badge tone={scoreTone(r.score)} className="num">{r.score}/100</Badge>} />
              <CardBody className="flex flex-1 flex-col text-sm">
                <p>{r.item.summary}</p>
                <div className="mt-3 grid gap-0.5">
                  <Row label="Start-up cost">{r.item.startupCostCents ? formatMoney(r.item.startupCostCents) : 'R0'}</Row>
                  <Row label="First income in about">{r.item.weeksToFirstIncome} weeks</Row>
                  <Row label="Hours needed">{r.item.minHoursPerWeek}+ a week</Row>
                  <Row label="Moderate scenario (illustrative)"><Amount cents={m.revenue} /> revenue, <Amount cents={m.net} /> profit / month</Row>
                </div>
                <p className="mt-3 flex-1 rounded-md bg-accent-soft/50 px-3 py-2"><span className="font-medium">Why for you: </span>{whyBest(r)}</p>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
                  <Button size="sm" onClick={() => onOpen(r.item.key)}><BookOpen />Open guide</Button>
                  {r.tracked ? <Badge tone="positive" className="self-center">In your projects</Badge> : <Button size="sm" variant="outline" onClick={() => onStart(r)}><Play />Start as a project</Button>}
                </div>
              </CardBody>
            </Card>
          )
        })}
      </div>
      {ranked.length > shown.length || all ? (
        <div className="mt-4 text-center"><Button variant="ghost" onClick={() => setAll((v) => !v)}>{all ? 'Show only the top 5' : `Show all ${ranked.length} opportunities`}</Button></div>
      ) : null}
      <OpportunityForm open={custom} onOpenChange={setCustom} />
    </>
  )
}

// ── Execution tracker ───────────────────────────────────────────────────────────────────────

function Projects({ onExplore, onOpenGuide }: { onExplore: () => void; onOpenGuide: (k: string) => void }) {
  const opps = useOpportunities()
  const txs = useTransactions()
  const [editing, setEditing] = useState<Opportunity | null>(null)
  const [toDelete, setToDelete] = useState<Opportunity | null>(null)
  const entries = useEntryDialog()

  if (opps.length === 0) {
    return <EmptyState icon={Briefcase} title="No projects yet" action={<Button onClick={onExplore}>See recommendations</Button>}>Start an opportunity as a project to get its step-by-step checklist, deadlines and a record of what it actually earns and costs.</EmptyState>
  }
  const order = (s: OpportunityStatus) => ['earning', 'in-progress', 'finding-customers', 'preparing', 'researching', 'not-started', 'paused', 'completed', 'abandoned'].indexOf(s)
  return (
    <>
      {entries.dialog}
      <div className="grid gap-4">
        {[...opps].sort((a, b) => order(a.status) - order(b.status)).map((o) => (
          <ProjectCard key={o.id} o={o} txs={txs} onEdit={() => setEditing(o)} onDelete={() => setToDelete(o)} onOpenGuide={onOpenGuide}
            onRecord={(kind) => entries.add(kind, o.id)} onEditEntry={entries.edit} />
        ))}
      </div>
      <OpportunityForm open={!!editing} opportunity={editing ?? undefined} onOpenChange={(v) => !v && setEditing(null)} />
      <ConfirmDialog open={!!toDelete} onOpenChange={(v) => !v && setToDelete(null)} title={`Delete “${toDelete?.name}”?`}
        description="Its tasks, notes and status are removed. Recorded income stays under Additional income; recorded costs are kept and listed in Settings under data from removed features." confirmLabel="Delete project"
        onConfirm={async () => { if (toDelete) { await deleteOpportunity(toDelete.id); toast.success('Project deleted') } setToDelete(null) }} />
    </>
  )
}

function ProjectCard({ o, txs, onEdit, onDelete, onOpenGuide, onRecord, onEditEntry }: {
  o: Opportunity
  txs: ReturnType<typeof useTransactions>
  onEdit: () => void
  onDelete: () => void
  onOpenGuide: (k: string) => void
  onRecord: (kind: 'income' | 'expense') => void
  onEditEntry: Parameters<typeof EntryList>[0]['onEdit']
}) {
  const r = opportunityResults(o.id, txs)
  const c = catalogItem(o.catalogKey)
  const tasks = o.tasks ?? []
  const pct = progress(tasks)
  const next = nextTask(tasks)
  const linked = txs.filter((t) => t.opportunityId === o.id)
  const [newTask, setNewTask] = useState('')
  const setTask = (id: string, patch: Partial<OpportunityTask>) => saveTasks(o, tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)))
  const stageName = (i?: number) => (i === undefined ? 'Your own tasks' : c?.stages[i] ? `Stage ${i + 1}: ${c.stages[i]!.title}` : `Stage ${i + 1}`)
  const groups = [...new Set(tasks.map((t) => t.stage ?? -1))].sort((a, b) => (a === -1 ? 1 : b === -1 ? -1 : a - b))
  return (
    <Card className={!isActive(o.status) ? 'opacity-80' : undefined}>
      <CardHeader title={o.name} description={<><Badge tone={STATUS_TONE[o.status]}>{STATUS_LABEL[o.status]}</Badge>{o.deadline ? <span className="ml-2">Target date {formatDate(o.deadline)}</span> : null}</>} action={
        <NativeSelect aria-label={`Status of ${o.name}`} className="h-8 w-44 text-[13px]" value={o.status}
          onChange={async (e) => { const st = e.target.value as OpportunityStatus; await saveOpportunity({ ...o, status: st }); toast.success(`Marked as ${STATUS_LABEL[st].toLowerCase()}`) }}>
          {OPPORTUNITY_STATUSES.map((st) => <option key={st} value={st}>{STATUS_LABEL[st]}</option>)}
        </NativeSelect>
      } />
      <CardBody className="grid gap-4 text-sm">
        {pct !== null ? (
          <div>
            <div className="flex justify-between text-xs text-muted"><span>{tasks.filter((t) => t.done).length} of {tasks.length} tasks done</span><span className="num">{pct}%</span></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${o.name} progress`}>
              <div className="h-full bg-accent transition-[width]" style={{ width: `${pct}%` }} />
            </div>
            {next ? <p className="mt-2"><span className="font-medium">Next: </span>{next.text}</p> : <p className="mt-2 text-positive">All tasks done.</p>}
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md bg-surface-2/60 px-3 py-2 sm:grid-cols-4">
          <div><p className="text-xs text-muted">Actual earnings</p><Amount cents={r.revenue} className="font-medium" />{o.estimatedMonthlyCents !== undefined ? <p className="text-xs text-muted">Est. {formatMoney(o.estimatedMonthlyCents)}/month</p> : null}</div>
          <div><p className="text-xs text-muted">Actual costs</p><Amount cents={r.costs} className="font-medium" />{o.estimatedCostCents !== undefined ? <p className="text-xs text-muted">Est. {formatMoney(o.estimatedCostCents)}</p> : null}</div>
          <div><p className="text-xs text-muted">Actual profit</p><Amount cents={r.profit} tone="auto" className="font-medium" /></div>
          <div>
            <label className="text-xs text-muted" htmlFor={`hrs-${o.id}`}>Hours invested</label>
            <Input id={`hrs-${o.id}`} type="number" min={0} step="0.5" className="h-7 w-24 num" defaultValue={o.hoursInvested ?? 0} key={o.hoursInvested ?? 0}
              onBlur={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= 0 && v !== (o.hoursInvested ?? 0)) void saveOpportunity({ ...o, hoursInvested: Math.min(v, 100_000) }) }} />
          </div>
        </div>
        {o.hoursInvested && r.profit > 0 ? <p className="-mt-2 text-xs text-muted">About {formatMoney(Math.round(r.profit / o.hoursInvested))} profit per hour invested so far.</p> : null}

        <details>
          <summary className="cursor-pointer text-[13px] text-accent"><ListChecks className="mr-1 inline size-4" />Checklist{linked.length ? `, notes and ${linked.length} money entr${linked.length === 1 ? 'y' : 'ies'}` : ' and notes'}</summary>
          <div className="mt-3 grid gap-4">
            {!tasks.length && c ? <Button size="sm" variant="outline" className="justify-self-start" onClick={() => void saveTasks(o, tasksFromGuide(c))}>Add the guide's checklist</Button> : null}
            {groups.map((g) => (
              <div key={g}>
                <p className="text-xs font-medium text-muted">{stageName(g === -1 ? undefined : g)}</p>
                <ul className="mt-1 grid gap-1.5">
                  {tasks.filter((t) => (t.stage ?? -1) === g).map((t) => (
                    <li key={t.id} className="flex flex-wrap items-start gap-2">
                      <input type="checkbox" className="mt-1" aria-label={`Done: ${t.text}`} checked={t.done} onChange={(e) => void setTask(t.id, { done: e.target.checked })} />
                      <span className={`min-w-0 flex-1 ${t.done ? 'text-muted line-through' : ''}`}>{t.text}</span>
                      <input type="date" aria-label={`Due date for ${t.text}`} className="h-7 rounded border border-border-strong bg-surface px-1 text-xs" value={t.dueDate ?? ''}
                        onChange={(e) => void setTask(t.id, { dueDate: e.target.value || undefined })} />
                      <Button size="icon-sm" variant="ghost" className="size-7" aria-label={`Delete task ${t.text}`} onClick={() => void saveTasks(o, tasks.filter((x) => x.id !== t.id))}><Trash2 /></Button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (newTask.trim()) { void saveTasks(o, [...tasks, { id: newId(), text: newTask.trim(), done: false }]); setNewTask('') } }}>
              <Input aria-label="New task" placeholder="Add a task" maxLength={300} value={newTask} onChange={(e) => setNewTask(e.target.value)} />
              <Button type="submit" variant="outline" disabled={!newTask.trim()}><Plus />Add</Button>
            </form>
            {o.notes ? <div><p className="text-xs font-medium text-muted">Notes</p><p className="mt-1 whitespace-pre-wrap">{o.notes}</p></div> : null}
            {linked.length ? <div className="border-t border-border"><EntryList entries={linked} onEdit={onEditEntry} emptyText="" /></div> : null}
          </div>
        </details>

        <div className="flex flex-wrap gap-2 border-t border-border pt-3">
          <Button size="sm" onClick={() => onRecord('income')}><Plus />Record income</Button>
          <Button size="sm" variant="outline" onClick={() => onRecord('expense')}><Plus />Record cost</Button>
          {c ? <Button size="sm" variant="ghost" onClick={() => onOpenGuide(c.key)}><BookOpen />Guide</Button> : null}
          <span className="flex-1" />
          <Button size="icon-sm" variant="ghost" aria-label={`Edit ${o.name}`} onClick={onEdit}><Pencil /></Button>
          <Button size="icon-sm" variant="ghost" aria-label={`Delete ${o.name}`} onClick={onDelete}><Trash2 /></Button>
        </div>
      </CardBody>
    </Card>
  )
}

function OpportunityForm({ open, opportunity, onOpenChange }: { open: boolean; opportunity?: Opportunity; onOpenChange: (o: boolean) => void }) {
  const blank = { name: '', description: '', notes: '', est: null as Cents | null, cost: null as Cents | null, deadline: '', startupCost: '', timeCommitment: '', earningModel: '', firstStep: '' }
  const [f, setF] = useState(blank)
  const [k, setK] = useState<unknown>(null)
  const cur = open ? opportunity ?? 'new' : null
  if (cur !== k) {
    setK(cur)
    const o = opportunity
    setF(o ? { name: o.name, description: o.description, notes: o.notes ?? '', est: o.estimatedMonthlyCents ?? null, cost: o.estimatedCostCents ?? null, deadline: o.deadline ?? '', startupCost: o.startupCost, timeCommitment: o.timeCommitment, earningModel: o.earningModel, firstStep: o.firstSteps[0] ?? '' } : blank)
  }
  const set = (key: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [key]: e.target.value }))
  const fromCat = !!catalogItem(opportunity?.catalogKey)
  const submit = async () => {
    if (!f.name.trim()) return
    const firstStep = f.firstStep.trim()
    await saveOpportunity({
      ...(opportunity ?? { status: 'not-started' as const, skills: [], difficulty: 'Intermediate' as const, tasks: firstStep ? [{ id: newId(), text: firstStep, done: false }] : [] }),
      name: f.name.trim(), description: f.description.trim(), notes: f.notes.trim() || undefined,
      estimatedMonthlyCents: f.est ?? undefined, estimatedCostCents: f.cost ?? undefined, deadline: f.deadline || undefined,
      startupCost: f.startupCost.trim(), timeCommitment: f.timeCommitment.trim(), earningModel: f.earningModel.trim(),
      firstSteps: firstStep ? [firstStep, ...(opportunity?.firstSteps.slice(1) ?? [])] : [],
    })
    toast.success(opportunity ? 'Project updated' : 'Project added')
    onOpenChange(false)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange} size="lg" title={opportunity ? `Edit ${opportunity.name}` : 'Add your own idea'}
      footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button disabled={!f.name.trim()} onClick={submit}>{opportunity ? 'Save changes' : 'Add project'}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="o-name" className="sm:col-span-2"><Input id="o-name" value={f.name} maxLength={100} onChange={set('name')} /></Field>
        <Field label="Description" htmlFor="o-desc" className="sm:col-span-2"><Textarea id="o-desc" rows={2} value={f.description} maxLength={2000} onChange={set('description')} /></Field>
        {!fromCat ? <>
          <Field label="Pricing" htmlFor="o-model"><Input id="o-model" value={f.earningModel} maxLength={300} placeholder="e.g. R5 000 per project" onChange={set('earningModel')} /></Field>
          <Field label="Start-up cost" htmlFor="o-cost"><Input id="o-cost" value={f.startupCost} maxLength={200} onChange={set('startupCost')} /></Field>
          <Field label="Time commitment" htmlFor="o-time"><Input id="o-time" value={f.timeCommitment} maxLength={200} onChange={set('timeCommitment')} /></Field>
          <Field label="First step" htmlFor="o-step"><Input id="o-step" value={f.firstStep} maxLength={300} onChange={set('firstStep')} /></Field>
        </> : null}
        <Field label="Estimated monthly earnings" htmlFor="o-est" hint="Your estimate, shown next to actual results."><MoneyInput id="o-est" value={f.est} allowZero onChange={(v) => setF((p) => ({ ...p, est: v }))} /></Field>
        <Field label="Estimated total costs" htmlFor="o-ecost" hint="Used to warn you if spending runs over with no income."><MoneyInput id="o-ecost" value={f.cost} allowZero onChange={(v) => setF((p) => ({ ...p, cost: v }))} /></Field>
        <Field label="Target date" htmlFor="o-deadline"><Input id="o-deadline" type="date" value={f.deadline} onChange={set('deadline')} /></Field>
        <Field label="Notes" htmlFor="o-notes" className="sm:col-span-2"><Textarea id="o-notes" rows={4} value={f.notes} maxLength={5000} onChange={set('notes')} /></Field>
      </div>
    </Dialog>
  )
}
