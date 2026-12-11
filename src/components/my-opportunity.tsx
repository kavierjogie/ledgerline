import { useState } from 'react'
import { toast } from 'sonner'
import { ArrowRight, BookOpen, CircleDollarSign, Pencil, Plus, Trash2 } from 'lucide-react'
import { Amount, MoneyInput } from './common'
import { Badge, Button, Card, CardBody, CardHeader, Field, Input, NativeSelect, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } from './ui'
import { EntryList, type useEntryDialog } from './recurring'
import { FirstCustomerSteps, Templates } from './opportunity-guide'
import { receiveOutstanding, saveOpportunity } from '@/db/repo'
import { newId } from '@/db/db'
import { OPPORTUNITY_STATUSES, PROSPECT_STAGES, type Opportunity, type OpportunityStatus, type OpportunityTask, type Prospect, type ProspectStage, type Transaction } from '@/db/schema'
import { STATUS_LABEL, catalogItem, categoryOf, isActive, opportunityFinance, opportunityNextStep, playbookOf, progress } from '@/lib/opportunities'
import { PROSPECT_STAGE_LABEL, acquisitionStep, pipeline, validationCounts } from '@/lib/acquisition'
import { JourneySteps } from './journey'
import { journeyStage } from '@/lib/journey'
import { useFoundEvidence } from '@/lib/profile'
import { formatDate, isValidISODate, today } from '@/lib/dates'
import { formatMoney, type Cents } from '@/lib/money'
import { cn } from '@/lib/utils'

const STATUS_TONE: Record<OpportunityStatus, 'neutral' | 'warning' | 'positive'> = {
  'not-started': 'neutral', researching: 'neutral', preparing: 'warning', 'finding-customers': 'warning', 'in-progress': 'warning',
  earning: 'positive', paused: 'neutral', completed: 'positive', abandoned: 'neutral',
}

const save = (o: Opportunity, patch: Partial<Opportunity>) => saveOpportunity({ ...o, ...patch })

/** One opportunity you are pursuing: summary, money, then a workspace with tasks, leads, payments and notes. */
export function ActiveOpportunityCard({ o, txs, entries, defaultOpen, onEdit, onDelete, onOpenGuide }: {
  o: Opportunity
  txs: readonly Transaction[]
  entries: ReturnType<typeof useEntryDialog>
  defaultOpen: boolean
  onEdit: () => void
  onDelete: () => void
  onOpenGuide: (key: string) => void
}) {
  const t = today()
  const [open, setOpen] = useState(defaultOpen)
  const f = opportunityFinance(o, txs, t)
  const c = catalogItem(o.catalogKey)
  const tasks = o.tasks ?? []
  const pct = progress(tasks)
  const next = opportunityNextStep(o, txs, t)
  const linked = txs.filter((x) => x.opportunityId === o.id)
  const startupEst = o.estimatedCostCents ?? c?.startupCostCents
  const evidence = useFoundEvidence().get(o.catalogKey ?? '')?.length ?? 0
  const stage = journeyStage({ tracked: true, evidence, prospects: o.prospects, revenueCents: f.revenue, repeatCustomers: f.repeatCustomers })

  return (
    <Card className={cn(!isActive(o.status) && 'opacity-85')}>
      <CardHeader
        title={o.name}
        description={<span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Badge tone={STATUS_TONE[o.status]}>{STATUS_LABEL[o.status]}</Badge>
          <span>{categoryOf(o)}</span>
          {o.startedOn ? <span>· started {formatDate(o.startedOn)}</span> : null}
          {o.deadline ? <span>· target date {formatDate(o.deadline)}</span> : null}
        </span>}
        action={
          <NativeSelect aria-label={`Status of ${o.name}`} className="h-8 w-44 text-[13px]" value={o.status}
            onChange={async (e) => { const st = e.target.value as OpportunityStatus; await save(o, { status: st }); toast.success(`Marked as ${STATUS_LABEL[st].toLowerCase()}`) }}>
            {OPPORTUNITY_STATUSES.map((st) => <option key={st} value={st}>{STATUS_LABEL[st]}</option>)}
          </NativeSelect>
        } />
      <CardBody className="grid gap-4 text-sm">
        {o.description ? <p className="text-muted">{o.description}</p> : null}
        {isActive(o.status) ? <JourneySteps stage={stage} compact /> : null}

        {isActive(o.status) ? (
          <p className="flex items-start gap-2 rounded-md border border-accent/40 bg-accent-soft/40 px-3 py-2">
            <ArrowRight className="mt-0.5 size-4 shrink-0 text-accent" />
            <span><span className="font-medium">Next: {next.title}</span><span className="block text-xs text-muted">{next.detail}</span></span>
          </p>
        ) : null}

        {pct !== null ? (
          <div>
            <div className="flex justify-between text-xs text-muted"><span>{tasks.filter((x) => x.done).length} of {tasks.length} tasks done</span><span className="num">{pct}%</span></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${o.name} progress`}>
              <div className="h-full bg-accent transition-[width]" style={{ width: `${pct}%` }} />
            </div>
          </div>
        ) : null}

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-md bg-surface-2/60 px-3 py-2 sm:grid-cols-4">
          <Metric label="Income received" sub={o.estimatedMonthlyCents !== undefined ? `Est. ${formatMoney(o.estimatedMonthlyCents)}/month` : undefined}><Amount cents={f.revenue} /></Metric>
          <Metric label="Outstanding" sub={f.overdue.length ? `${f.overdue.length} overdue` : 'Not counted until received'}><Amount cents={f.outstanding} /></Metric>
          <Metric label="Expenses" sub={`Start-up ${formatMoney(f.startupCosts)}${startupEst !== undefined ? ` (est. ${formatMoney(startupEst)})` : ''}`}><Amount cents={f.costs} /></Metric>
          <Metric label="Net profit" sub="Before tax"><Amount cents={f.profit} tone="auto" /></Metric>
          <Metric label="Customers" sub={f.repeatCustomers ? `${f.repeatCustomers} paid more than once` : f.unnamedPayments ? `${f.unnamedPayments} payment${f.unnamedPayments === 1 ? '' : 's'} without a name` : undefined}><span className="num">{f.customers}</span></Metric>
          <Metric label="Average per customer">{f.avgPerCustomer === null ? '—' : <Amount cents={f.avgPerCustomer} />}</Metric>
          <div>
            <label className="text-xs text-muted" htmlFor={`hrs-${o.id}`}>Time invested (hours)</label>
            <Input id={`hrs-${o.id}`} type="number" min={0} step="0.5" className="h-7 w-24 num" defaultValue={o.hoursInvested ?? 0} key={o.hoursInvested ?? 0}
              onBlur={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= 0 && v !== (o.hoursInvested ?? 0)) void save(o, { hoursInvested: Math.min(v, 100_000) }) }} />
            {f.profitPerHour !== null ? <p className="text-xs text-muted">{formatMoney(f.profitPerHour)} profit/hour</p> : null}
          </div>
          <Metric label="Target income" sub={o.targetIncomeCents ? `${Math.min(100, Math.floor((f.revenue / o.targetIncomeCents) * 100))}% received` : 'Set one with the edit button'}>
            {o.targetIncomeCents ? <Amount cents={o.targetIncomeCents} /> : '—'}
          </Metric>
        </dl>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => entries.add('income', o.id)}><Plus />Record income</Button>
          <Button size="sm" variant="outline" onClick={() => entries.add('expense', o.id)}><Plus />Record expense</Button>
          {c ? <Button size="sm" variant="ghost" onClick={() => onOpenGuide(c.key)}><BookOpen />Guide</Button> : null}
          <Button size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpen((v) => !v)}>{open ? 'Hide workspace' : 'Open workspace'}</Button>
          <span className="flex-1" />
          <Button size="icon-sm" variant="ghost" aria-label={`Edit ${o.name}`} onClick={onEdit}><Pencil /></Button>
          <Button size="icon-sm" variant="ghost" aria-label={`Delete ${o.name}`} onClick={onDelete}><Trash2 /></Button>
        </div>

        {open ? (
          <Tabs defaultValue="tasks" className="border-t border-border pt-1">
            <TabsList>
              <TabsTrigger value="tasks">Tasks</TabsTrigger>
              <TabsTrigger value="customers">Validate & first customers ({pipeline(o.prospects).open} open)</TabsTrigger>
              <TabsTrigger value="money">Payments ({linked.length + (o.outstanding?.length ?? 0)})</TabsTrigger>
              <TabsTrigger value="notes">Notes</TabsTrigger>
            </TabsList>
            <TabsContent value="tasks"><TaskList o={o} /></TabsContent>
            <TabsContent value="customers"><Customers o={o} /></TabsContent>
            <TabsContent value="money"><Payments o={o} linked={linked} entries={entries} /></TabsContent>
            <TabsContent value="notes">
              <Textarea aria-label={`Notes for ${o.name}`} rows={6} maxLength={5000} defaultValue={o.notes ?? ''} key={o.notes ?? ''} placeholder="Anything worth remembering: what customers said, prices you quoted, ideas to try."
                onBlur={(e) => { const v = e.target.value.trim(); if (v !== (o.notes ?? '')) void save(o, { notes: v || undefined }).then(() => toast.success('Notes saved')) }} />
              <p className="mt-1 text-xs text-muted">Saved when you click away.</p>
            </TabsContent>
          </Tabs>
        ) : null}
      </CardBody>
    </Card>
  )
}

function Metric({ label, sub, children }: { label: string; sub?: string; children: React.ReactNode }) {
  return <div><dt className="text-xs text-muted">{label}</dt><dd className="font-medium">{children}</dd>{sub ? <p className="text-xs text-muted">{sub}</p> : null}</div>
}

// ── Tasks ───────────────────────────────────────────────────────────────────────────────────

function TaskList({ o }: { o: Opportunity }) {
  const tasks = o.tasks ?? []
  const c = catalogItem(o.catalogKey)
  const [text, setText] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const setTasks = (next: OpportunityTask[]) => save(o, { tasks: next })
  const setTask = (id: string, patch: Partial<OpportunityTask>) => setTasks(tasks.map((x) => (x.id === id ? { ...x, ...patch } : x)))
  const stageName = (i?: number) => (i === undefined ? 'Your own tasks' : c?.stages[i] ? `Stage ${i + 1}: ${c.stages[i]!.title}` : `Stage ${i + 1}`)
  const groups = [...new Set(tasks.map((x) => x.stage ?? -1))].sort((a, b) => (a === -1 ? 1 : b === -1 ? -1 : a - b))
  const t = today()
  return (
    <div className="grid gap-4 text-sm">
      {!tasks.length && c ? <Button size="sm" variant="outline" className="justify-self-start" onClick={() => void setTasks(c.stages.flatMap((st, stage) => st.tasks.map((x) => ({ id: newId(), text: x, stage, done: false }))))}>Add the guide’s checklist</Button> : null}
      {groups.map((g) => (
        <div key={g}>
          <p className="text-xs font-medium text-muted">{stageName(g === -1 ? undefined : g)}</p>
          <ul className="mt-1 grid gap-1.5">
            {tasks.filter((x) => (x.stage ?? -1) === g).map((x) => (
              <li key={x.id}>
                <div className="flex flex-wrap items-start gap-2">
                  <input type="checkbox" className="mt-1" aria-label={`Done: ${x.text}`} checked={x.done} onChange={(e) => void setTask(x.id, { done: e.target.checked })} />
                  <button type="button" className={cn('min-w-0 flex-1 cursor-pointer text-left', x.done && 'text-muted line-through')} aria-expanded={openId === x.id} onClick={() => setOpenId(openId === x.id ? null : x.id)}>
                    {x.text}{x.detail ? <span className="ml-1 text-xs text-muted">· details</span> : null}
                    {x.dueDate && !x.done && x.dueDate < t ? <Badge tone="negative" className="ml-1">Overdue</Badge> : null}
                  </button>
                  <input type="date" aria-label={`Deadline for ${x.text}`} className="h-7 rounded border border-border-strong bg-surface px-1 text-xs" value={x.dueDate ?? ''}
                    onChange={(e) => void setTask(x.id, { dueDate: e.target.value && isValidISODate(e.target.value) ? e.target.value : undefined })} />
                  <Button size="icon-sm" variant="ghost" className="size-7" aria-label={`Delete task ${x.text}`} onClick={() => void setTasks(tasks.filter((y) => y.id !== x.id))}><Trash2 /></Button>
                </div>
                {openId === x.id ? (
                  <Textarea className="mt-1 ml-6 w-[calc(100%-1.5rem)]" rows={2} maxLength={1000} aria-label={`Details for ${x.text}`} placeholder="Details, links or what “done” means for this task" defaultValue={x.detail ?? ''}
                    onBlur={(e) => { const v = e.target.value.trim(); if (v !== (x.detail ?? '')) void setTask(x.id, { detail: v || undefined }) }} />
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ))}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { void setTasks([...tasks, { id: newId(), text: text.trim(), done: false }]); setText('') } }}>
        <Input aria-label="New task" placeholder="Add a task" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />
        <Button type="submit" variant="outline" disabled={!text.trim()}><Plus />Add</Button>
      </form>
    </div>
  )
}

// ── First customers: the playbook plus your own leads ───────────────────────────────────────

function Customers({ o }: { o: Opportunity }) {
  const prospects = o.prospects ?? []
  const pb = playbookOf(o)
  const c = catalogItem(o.catalogKey)
  const [name, setName] = useState('')
  const setProspects = (next: Prospect[]) => save(o, { prospects: next })
  const update = (id: string, patch: Partial<Prospect>) => setProspects(prospects.map((p) => (p.id === id ? { ...p, ...patch, updatedOn: today() } : p)))
  const step = acquisitionStep(prospects)
  const v = validationCounts(prospects)
  return (
    <div className="grid gap-5 text-sm">
      <div>
        <p className="font-medium">Validation tracker</p>
        <p className="text-xs text-muted">Potential customers you have found yourself, who you contacted and how they responded. Ledgerline doesn’t suggest or verify leads: record only real ones, and only their public business details. Aim for about 10 to start: a target, not proof of demand.</p>
        <dl className="mt-2 grid grid-cols-3 gap-2 rounded-md bg-surface-2/60 px-3 py-2 text-center sm:grid-cols-6">
          {([['Leads', v.leads], ['Contacted', v.contacted], ['Responded', v.responded], ['Interested', v.interested], ['Asked for a quote', v.quoteRequested], ['Paying', v.paying]] as const).map(([l, n]) => (
            <div key={l}><dt className="text-xs text-muted">{l}</dt><dd className="font-semibold num">{n}</dd></div>
          ))}
        </dl>
        <p className="mt-1 text-xs text-muted">Interest is not a sale: only a request for a quotation shows willingness to pay, and only a payment confirms it.</p>
        <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); const n = name.trim(); if (n) { void setProspects([...prospects, { id: newId(), name: n, stage: 'identified', updatedOn: today() }]); setName('') } }}>
          <Input aria-label="Lead name" placeholder="Name of a business or person you found yourself" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" variant="outline" disabled={!name.trim()}><Plus />Add lead</Button>
        </form>
        {prospects.length ? (
          <ul className="mt-3 divide-y divide-border rounded-md border border-border">
            {prospects.map((p) => (
              <li key={p.id} className="grid gap-2 px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 font-medium">{p.name}</span>
                  <span className="text-xs text-muted">updated {formatDate(p.updatedOn)}</span>
                  <NativeSelect aria-label={`Stage for ${p.name}`} className="h-7 w-36 text-xs" value={p.stage} onChange={(e) => void update(p.id, { stage: e.target.value as ProspectStage })}>
                    {PROSPECT_STAGES.map((s) => <option key={s} value={s}>{PROSPECT_STAGE_LABEL[s]}</option>)}
                  </NativeSelect>
                  <Button size="icon-sm" variant="ghost" className="size-7" aria-label={`Remove lead ${p.name}`} onClick={() => void setProspects(prospects.filter((x) => x.id !== p.id))}><Trash2 /></Button>
                </div>
                <div className="grid gap-2 sm:grid-cols-[1fr_10rem]">
                  <Input aria-label={`Contact details or source for ${p.name}`} placeholder="Contact or source: their published email, directory listing, referral" maxLength={200} defaultValue={p.source ?? ''} key={`s-${p.source ?? ''}`}
                    onBlur={(e) => { const x = e.target.value.trim(); if (x !== (p.source ?? '')) void update(p.id, { source: x || undefined }) }} />
                  <Input type="date" aria-label={`Date contacted ${p.name}`} title="Date contacted" value={p.contactedOn ?? ''}
                    onChange={(e) => void update(p.id, { contactedOn: e.target.value && isValidISODate(e.target.value) ? e.target.value : undefined, ...(e.target.value && ['identified', 'researched'].includes(p.stage) ? { stage: 'contacted' as const } : {}) })} />
                </div>
                <Input aria-label={`Response from ${p.name}`} placeholder="Response received, in your words (or leave empty if none yet)" maxLength={500} defaultValue={p.response ?? ''} key={`r-${p.response ?? ''}`}
                  onBlur={(e) => { const x = e.target.value.trim(); if (x !== (p.response ?? '')) void update(p.id, { response: x || undefined }) }} />
                <Textarea rows={2} maxLength={2000} aria-label={`Research notes for ${p.name}`} placeholder="Research notes: their problem, how you could help, who decides, what was said" defaultValue={p.notes ?? ''}
                  onBlur={(e) => { const v = e.target.value.trim(); if (v !== (p.notes ?? '')) void update(p.id, { notes: v || undefined }) }} />
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 rounded-md border border-dashed border-border-strong px-3 py-4 text-center text-muted">No leads yet. Step 1 below explains how to find your first ones.</p>}
      </div>

      <div>
        <p className="font-medium">First-customer plan <span className="font-normal text-muted">· {pb.label.toLowerCase()}</span></p>
        <p className="mb-2 text-xs text-muted">{step === 5 ? 'You have a paying customer. Record the payment, then repeat the steps for the next one.' : 'Where you are comes from your furthest lead.'}</p>
        <FirstCustomerSteps playbook={pb} current={step} />
      </div>
      <Templates playbook={pb} firstMessage={c?.outreach.message ?? pb.followUp} firstContext={c?.outreach.context ?? 'Adapt this to your opportunity.'} />
    </div>
  )
}

// ── Payments: received, outstanding and expenses ───────────────────────────────────────────

function Payments({ o, linked, entries }: { o: Opportunity; linked: readonly Transaction[]; entries: ReturnType<typeof useEntryDialog> }) {
  const outstanding = o.outstanding ?? []
  const [f, setF] = useState({ customer: '', amount: null as Cents | null, due: '', note: '' })
  const [tried, setTried] = useState(false)
  const t = today()
  const errors = { customer: !f.customer.trim() ? 'Who owes it?' : undefined, amount: !f.amount ? 'Enter an amount above zero' : undefined, due: f.due && !isValidISODate(f.due) ? 'Choose a valid date' : undefined }
  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (errors.customer || errors.amount || errors.due) return
    await save(o, { outstanding: [...outstanding, { id: newId(), customer: f.customer.trim(), amountCents: f.amount!, dueDate: f.due || undefined, note: f.note.trim() || undefined }] })
    setF({ customer: '', amount: null, due: '', note: '' })
    setTried(false)
    toast.success('Outstanding payment added. It counts once you mark it as received.')
  }
  return (
    <div className="grid gap-5 text-sm">
      <div>
        <p className="font-medium">Outstanding payments</p>
        <p className="text-xs text-muted">Money a customer has agreed to pay but you haven’t received. Not counted in income, milestones or profit until you mark it as received.</p>
        {outstanding.length ? (
          <ul className="mt-2 divide-y divide-border rounded-md border border-border">
            {outstanding.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <span className="min-w-0 flex-1"><span className="font-medium">{x.customer}</span>{x.note ? <span className="text-muted"> · {x.note}</span> : null}
                  {x.dueDate ? <span className={cn('block text-xs', x.dueDate < t ? 'text-negative' : 'text-muted')}>Due {formatDate(x.dueDate)}{x.dueDate < t ? ' (overdue)' : ''}</span> : null}</span>
                <Amount cents={x.amountCents} />
                <Button size="sm" onClick={async () => { await receiveOutstanding(o.id, x.id, t); toast.success(`${formatMoney(x.amountCents)} from ${x.customer} recorded as received today`) }}><CircleDollarSign />Mark received</Button>
                <Button size="icon-sm" variant="ghost" aria-label={`Remove outstanding payment from ${x.customer}`} onClick={() => void save(o, { outstanding: outstanding.filter((y) => y.id !== x.id) })}><Trash2 /></Button>
              </li>
            ))}
          </ul>
        ) : null}
        <form onSubmit={add} noValidate className="mt-2 grid gap-2 sm:grid-cols-[1fr_9rem_9rem_auto] sm:items-start">
          <Field label="Customer" htmlFor={`os-c-${o.id}`} error={tried ? errors.customer : undefined}><Input id={`os-c-${o.id}`} maxLength={120} value={f.customer} onChange={(e) => setF((p) => ({ ...p, customer: e.target.value }))} /></Field>
          <Field label="Amount" htmlFor={`os-a-${o.id}`} error={tried ? errors.amount : undefined}><MoneyInput id={`os-a-${o.id}`} value={f.amount} onChange={(v) => setF((p) => ({ ...p, amount: v }))} /></Field>
          <Field label="Due (optional)" htmlFor={`os-d-${o.id}`} error={tried ? errors.due : undefined}><Input id={`os-d-${o.id}`} type="date" value={f.due} onChange={(e) => setF((p) => ({ ...p, due: e.target.value }))} /></Field>
          <Button type="submit" variant="outline" className="sm:mt-6"><Plus />Add</Button>
          <Field label="What for (optional)" htmlFor={`os-n-${o.id}`} className="sm:col-span-4"><Input id={`os-n-${o.id}`} maxLength={300} value={f.note} placeholder="e.g. Balance on website launch" onChange={(e) => setF((p) => ({ ...p, note: e.target.value }))} /></Field>
        </form>
      </div>
      <div>
        <p className="font-medium">Received income and expenses</p>
        <EntryList entries={linked} onEdit={entries.edit} emptyText="Nothing recorded yet. Record income when a payment actually arrives." />
        <p className="mt-2 text-xs text-muted">Income here is the same entry you see under Income → Additional income: it is counted once, everywhere.</p>
      </div>
    </div>
  )
}
