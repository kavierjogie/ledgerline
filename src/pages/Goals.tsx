import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Archive, ArchiveRestore, Minus, Pencil, PiggyBank, Plus, Trash2 } from 'lucide-react'
import { Amount, EmptyState, MoneyInput, PageHeader, Row } from '@/components/common'
import { Badge, Button, Card, CardBody, Field, Input, Progress, Segmented, Textarea } from '@/components/ui'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { useGoalContributions, useGoals, useTransactions } from '@/hooks/data'
import { goalProgress, savingsCapacity, type GoalProgress } from '@/lib/calc'
import { formatDate, formatMonth, isValidISODate, today } from '@/lib/dates'
import { formatMoney, type Cents } from '@/lib/money'
import { addGoalContribution, deleteGoal, deleteGoalContribution, saveGoal } from '@/db/repo'
import type { Goal } from '@/db/schema'

const STATUS: Record<GoalProgress['status'], { label: string; tone: 'positive' | 'warning' | 'negative' | 'neutral' | 'accent' }> = {
  complete: { label: 'Reached', tone: 'accent' },
  'on-track': { label: 'On track', tone: 'positive' },
  behind: { label: 'Behind pace', tone: 'warning' },
  overdue: { label: 'Past target date', tone: 'negative' },
  'no-deadline': { label: 'No target date', tone: 'neutral' },
}

export default function Goals() {
  const goals = useGoals()
  const contribs = useGoalContributions()
  const txs = useTransactions()
  const capacity = useMemo(() => savingsCapacity(txs, today()), [txs])
  const [form, setForm] = useState<{ open: boolean; goal?: Goal }>({ open: false })
  const [contrib, setContrib] = useState<{ goal: Goal; direction: 'in' | 'out' } | null>(null)
  const [toDelete, setToDelete] = useState<Goal | null>(null)
  const [showArchived, setShowArchived] = useState(false)

  const active = goals.filter((g) => !g.archived)
  const archived = goals.filter((g) => g.archived)
  const list = showArchived ? archived : active
  const totalSaved = active.reduce((a, g) => a + goalProgress(g, contribs, today()).saved, 0)
  const totalTarget = active.reduce((a, g) => a + g.targetCents, 0)

  return (
    <>
      <PageHeader
        title="Savings goals"
        description="Money you set aside for specific things. Contributions are allocations of what you've saved, so they're never counted as spending."
        actions={<Button onClick={() => setForm({ open: true })}><Plus />New goal</Button>}
      />

      {active.length > 0 ? (
        <p className="mb-4 text-sm text-muted">
          <Amount cents={totalSaved} className="font-medium text-foreground" /> saved towards <Amount cents={totalTarget} /> across {active.length} goal{active.length === 1 ? '' : 's'}.
        </p>
      ) : null}

      {goals.length === 0 ? (
        <EmptyState icon={PiggyBank} title="No savings goals yet" action={<Button onClick={() => setForm({ open: true })}><Plus />Create your first goal</Button>}>
          An emergency fund covering a few months of essential expenses is a common first goal.
        </EmptyState>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {list.map((g) => {
            const p = goalProgress(g, contribs, today())
            const st = STATUS[p.status]
            const history = contribs.filter((c) => c.goalId === g.id)
            return (
              <Card key={g.id}>
                <CardBody className="pt-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-semibold">{g.name}</h2>
                      <p className="text-xs text-muted">{g.targetDate ? `Target ${formatDate(g.targetDate)}` : 'No target date'}</p>
                    </div>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </div>
                  <p className="mt-4 text-2xl font-semibold tracking-tight num">{formatMoney(p.saved)}<span className="ml-2 text-sm font-normal text-muted">of {formatMoney(g.targetCents)}</span></p>
                  <Progress className="mt-2" value={p.progressPct} label={`${g.name} progress`} tone={p.status === 'behind' || p.status === 'overdue' ? 'warning' : 'accent'} />
                  <div className="mt-3 grid gap-x-6 sm:grid-cols-2">
                    <Row label="Still needed"><Amount cents={p.remaining} /></Row>
                    <Row label="Needed per month">{p.requiredMonthly === null ? '—' : <Amount cents={p.requiredMonthly} />}</Row>
                    <Row label="Your pace (3-month avg)"><Amount cents={p.avgMonthly3m} />/mo</Row>
                    <Row label="At this pace">{p.status === 'complete' ? 'Done' : p.projectedDate ? formatMonth(p.projectedDate) : 'No recent contributions'}</Row>
                  </div>
                  <Suggestion p={p} goal={g} surplus={capacity?.avgSurplus ?? null} />
                  {g.notes ? <p className="mt-3 text-sm text-muted">{g.notes}</p> : null}

                  {history.length ? (
                    <details className="mt-3 text-sm">
                      <summary className="cursor-pointer text-[13px] text-accent">Contribution history ({history.length})</summary>
                      <ul className="mt-2 max-h-48 divide-y divide-border overflow-y-auto">
                        {history.map((c) => (
                          <li key={c.id} className="flex items-center gap-3 py-1.5">
                            <span className="w-24 text-xs text-muted num">{formatDate(c.date)}</span>
                            <span className="flex-1 truncate text-xs text-muted">{c.note}</span>
                            <Amount cents={c.amountCents} tone="auto" signed className="text-sm" />
                            <Button size="icon-sm" variant="ghost" aria-label="Delete contribution" onClick={async () => { await deleteGoalContribution(c.id); toast.success('Contribution removed') }}><Trash2 /></Button>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
                    {!g.archived ? <>
                      <Button size="sm" onClick={() => setContrib({ goal: g, direction: 'in' })}><Plus />Add money</Button>
                      <Button size="sm" variant="outline" disabled={p.saved === 0} onClick={() => setContrib({ goal: g, direction: 'out' })}><Minus />Withdraw</Button>
                    </> : null}
                    <span className="flex-1" />
                    <Button size="icon-sm" variant="ghost" aria-label={`Edit ${g.name}`} onClick={() => setForm({ open: true, goal: g })}><Pencil /></Button>
                    <Button size="icon-sm" variant="ghost" aria-label={g.archived ? `Restore ${g.name}` : `Archive ${g.name}`} title={g.archived ? 'Restore' : 'Archive'} onClick={async () => { await saveGoal({ ...g, archived: !g.archived }); toast.success(g.archived ? 'Goal restored' : 'Goal archived') }}>{g.archived ? <ArchiveRestore /> : <Archive />}</Button>
                    <Button size="icon-sm" variant="ghost" aria-label={`Delete ${g.name}`} onClick={() => setToDelete(g)}><Trash2 /></Button>
                  </div>
                </CardBody>
              </Card>
            )
          })}
        </div>
      )}
      {archived.length ? <div className="mt-4"><Button variant="link" onClick={() => setShowArchived((v) => !v)}>{showArchived ? 'Show active goals' : `Show archived goals (${archived.length})`}</Button></div> : null}

      <GoalForm open={form.open} goal={form.goal} onOpenChange={(open) => setForm((f) => ({ ...f, open }))} />
      <ContributionForm state={contrib} onClose={() => setContrib(null)} saved={contrib ? goalProgress(contrib.goal, contribs, today()).saved : 0} />
      <ConfirmDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)} title={`Delete “${toDelete?.name}”?`}
        description="The goal and its contribution history are removed permanently. Archive it instead if you want to keep the history."
        confirmLabel="Delete goal" onConfirm={async () => { if (toDelete) { await deleteGoal(toDelete.id); toast.success('Goal deleted') } setToDelete(null) }} />
    </>
  )
}

function Suggestion({ p, goal, surplus }: { p: GoalProgress; goal: Goal; surplus: Cents | null }) {
  let text: React.ReactNode = null
  if (p.status === 'behind' && p.requiredMonthly !== null) {
    const gap = p.requiredMonthly - p.avgMonthly3m
    text = <>Add about <strong className="num">{formatMoney(gap)}</strong> more per month to reach this by {formatDate(goal.targetDate!)}{p.projectedDate ? <>, or plan for {formatMonth(p.projectedDate)} at your current pace</> : null}.
      {surplus !== null && surplus > 0 && p.requiredMonthly > surplus ? <> The required amount is more than your average monthly surplus of {formatMoney(surplus)}, so a later date may be more realistic.</> : null}</>
  } else if (p.status === 'overdue') {
    text = <>The target date has passed with {formatMoney(p.remaining)} still to go. Set a new date to get a monthly figure again.</>
  } else if (p.status === 'no-deadline' && p.remaining > 0) {
    text = <>Add a target date to see how much you need to set aside each month.</>
  }
  return text ? <p className="mt-3 rounded-md bg-surface-2 p-3 text-[13px]">{text}</p> : null
}

function GoalForm({ open, goal, onOpenChange }: { open: boolean; goal?: Goal; onOpenChange: (o: boolean) => void }) {
  const [name, setName] = useState('')
  const [target, setTarget] = useState<Cents | null>(null)
  const [date, setDate] = useState('')
  const [notes, setNotes] = useState('')
  const [tried, setTried] = useState(false)
  const [lastOpen, setLastOpen] = useState(false)
  if (open !== lastOpen) {
    setLastOpen(open)
    if (open) { setName(goal?.name ?? ''); setTarget(goal?.targetCents ?? null); setDate(goal?.targetDate ?? ''); setNotes(goal?.notes ?? ''); setTried(false) }
  }
  const errors = { name: !name.trim() ? 'Name the goal' : '', target: !target ? 'Enter a target above zero' : '', date: date && !isValidISODate(date) ? 'Invalid date' : '' }
  const valid = !errors.name && !errors.target && !errors.date
  const submit = async () => {
    setTried(true)
    if (!valid) return
    await saveGoal({ id: goal?.id, name: name.trim(), targetCents: target!, targetDate: date || undefined, notes: notes.trim() || undefined, archived: goal?.archived ?? false })
    toast.success(goal ? 'Goal updated' : 'Goal created')
    onOpenChange(false)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={goal ? 'Edit goal' : 'New savings goal'}
      footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button onClick={submit}>{goal ? 'Save changes' : 'Create goal'}</Button></>}>
      <div className="grid gap-4">
        <Field label="Goal name" htmlFor="g-name" error={tried ? errors.name : undefined}><Input id="g-name" value={name} maxLength={80} placeholder="e.g. Emergency fund" onChange={(e) => setName(e.target.value)} autoFocus /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Target amount" htmlFor="g-target" error={tried ? errors.target : undefined}><MoneyInput id="g-target" value={target} onChange={setTarget} /></Field>
          <Field label="Target date (optional)" htmlFor="g-date" error={errors.date || undefined} hint={date && isValidISODate(date) ? formatDate(date) : undefined}><Input id="g-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        </div>
        <Field label="Notes (optional)" htmlFor="g-notes"><Textarea id="g-notes" rows={2} value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} /></Field>
      </div>
    </Dialog>
  )
}

function ContributionForm({ state, onClose, saved }: { state: { goal: Goal; direction: 'in' | 'out' } | null; onClose: () => void; saved: Cents }) {
  const [amount, setAmount] = useState<Cents | null>(null)
  const [date, setDate] = useState(today())
  const [note, setNote] = useState('')
  const [direction, setDirection] = useState<'in' | 'out'>('in')
  const [key, setKey] = useState<string | null>(null)
  const k = state ? `${state.goal.id}:${state.direction}` : null
  if (k !== key) { setKey(k); setAmount(null); setDate(today()); setNote(''); if (state) setDirection(state.direction) }
  const tooMuch = direction === 'out' && amount !== null && amount > saved
  const valid = !!amount && isValidISODate(date) && !tooMuch
  const submit = async () => {
    if (!state || !valid) return
    await addGoalContribution(state.goal.id, direction === 'in' ? amount! : -amount!, date, note.trim() || undefined)
    toast.success(direction === 'in' ? 'Contribution added' : 'Withdrawal recorded')
    onClose()
  }
  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && onClose()} size="sm" title={state?.goal.name ?? ''}
      description="Record money you've moved into (or out of) this goal."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={!valid} onClick={submit}>{direction === 'in' ? 'Add contribution' : 'Record withdrawal'}</Button></>}>
      <div className="grid gap-4">
        <Segmented label="Direction" value={direction} onChange={setDirection} options={[{ value: 'in', label: 'Add money' }, { value: 'out', label: 'Withdraw' }]} />
        <Field label="Amount" htmlFor="c-amt" error={tooMuch ? `You can withdraw up to ${formatMoney(saved)}` : undefined}><MoneyInput id="c-amt" value={amount} onChange={setAmount} invalid={tooMuch} /></Field>
        <Field label="Date" htmlFor="c-date"><Input id="c-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Note (optional)" htmlFor="c-note"><Input id="c-note" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
    </Dialog>
  )
}
