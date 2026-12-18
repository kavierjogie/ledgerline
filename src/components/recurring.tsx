import * as React from 'react'
import { toast } from 'sonner'
import { ArrowDown, ArrowUp, Check, Pause, Pencil, Play, Trash2 } from 'lucide-react'
import { Badge, Button, Field, Input, NativeSelect, Switch, Textarea } from './ui'
import { ConfirmDialog, Dialog } from './ui/dialog'
import { Amount, CategoryDot, MoneyInput } from './common'
import type { RecurringRule, Transaction } from '@/db/schema'
import { confirmOccurrence, deleteRule, deleteTransaction, saveRule, saveTransaction, setRuleActive, unconfirmOccurrence } from '@/db/repo'
import { useCategories, useOpportunities, useTransactions } from '@/hooks/data'
import { nextDate, type Occurrence } from '@/lib/cashflow'
import { formatDate, isValidISODate, today } from '@/lib/dates'
import { formatMoney, formatPct, pct, type Cents } from '@/lib/money'
import { FREQUENCIES, FREQUENCY_LABEL, monthlyEquivalent, type Frequency } from '@/lib/recurring'
import { cn } from '@/lib/utils'

type Kind = RecurringRule['kind']
const noun = (k: Kind) => (k === 'income' ? 'income source' : 'recurring expense')

// ── Add / edit a schedule ───────────────────────────────────────────────────────────────────

interface RuleForm { name: string; amount: Cents | null; frequency: Frequency; date: string; categoryId: string; essential: boolean; description: string; active: boolean }

function RuleDialog({ open, onOpenChange, kind, rule }: { open: boolean; onOpenChange: (o: boolean) => void; kind: Kind; rule?: RecurringRule }) {
  const cats = useCategories()
  const next = rule ? nextDate(rule, today()) : today()
  const init = (): RuleForm => ({
    name: rule?.name ?? '', amount: rule?.amountCents ?? null, frequency: rule?.frequency ?? 'monthly', date: next,
    categoryId: rule?.categoryId ?? '', essential: rule?.essential ?? true, description: rule?.description ?? '', active: rule?.active ?? true,
  })
  const [f, setF] = React.useState(init)
  const [tried, setTried] = React.useState(false)
  React.useEffect(() => { if (open) { setF(init()); setTried(false) } }, [open, rule]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = <K extends keyof RuleForm>(k: K, v: RuleForm[K]) => setF((p) => ({ ...p, [k]: v }))

  const errors: Partial<Record<keyof RuleForm, string>> = {}
  if (!f.name.trim()) errors.name = 'Give it a name'
  if (!f.amount) errors.amount = 'Enter an amount above zero'
  if (!isValidISODate(f.date)) errors.date = 'Choose a valid date'
  if (kind === 'expense' && !f.categoryId) errors.categoryId = 'Choose a category'
  const err = (k: keyof RuleForm) => (tried ? errors[k] : undefined)
  const options = cats.expense.filter((c) => !c.archived || c.id === f.categoryId)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setTried(true)
    if (Object.keys(errors).length) return
    await saveRule({
      ...rule,
      kind, name: f.name.trim(), amountCents: f.amount!, frequency: f.frequency,
      // Re-anchor the schedule only when the date was changed, so month-end schedules keep their day.
      startDate: rule && f.date === next && f.frequency === rule.frequency ? rule.startDate : f.date,
      categoryId: kind === 'expense' ? f.categoryId : rule?.categoryId ?? '',
      essential: kind === 'expense' ? f.essential : undefined,
      description: f.description.trim() || undefined, active: f.active,
    })
    toast.success(rule ? `${f.name.trim()} updated` : `${f.name.trim()} added`)
    onOpenChange(false)
  }

  const monthly = f.amount ? monthlyEquivalent(f.amount, f.frequency) : null
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={rule ? `Edit ${rule.name}` : kind === 'income' ? 'Add income source' : 'Add recurring expense'}
      description={rule && rule.amountCents !== f.amount && f.amount ? `The amount changes from ${formatMoney(rule.amountCents)} to ${formatMoney(f.amount)} on this same record. The previous amount is kept so the change shows up.` : undefined}
      footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" form="rule-form">{rule ? 'Save changes' : `Add ${noun(kind)}`}</Button></>}>
      <form id="rule-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Name" htmlFor="r-name" error={err('name')} className="sm:col-span-2">
          <Input id="r-name" value={f.name} maxLength={120} autoFocus placeholder={kind === 'income' ? 'e.g. Salary' : 'e.g. Fibre'} onChange={(e) => set('name', e.target.value)} aria-invalid={!!err('name')} />
        </Field>
        <Field label="Amount" htmlFor="r-amount" error={err('amount')} hint={monthly !== null && f.frequency !== 'monthly' ? `≈ ${formatMoney(monthly)} a month` : undefined}>
          <MoneyInput id="r-amount" value={f.amount} onChange={(v) => set('amount', v)} invalid={!!err('amount')} />
        </Field>
        <Field label="Frequency" htmlFor="r-freq">
          <NativeSelect id="r-freq" value={f.frequency} onChange={(e) => set('frequency', e.target.value as Frequency)}>
            {FREQUENCIES.map((x) => <option key={x} value={x}>{FREQUENCY_LABEL[x]}</option>)}
          </NativeSelect>
        </Field>
        <Field label={kind === 'income' ? 'Next expected payment date' : 'Next payment date'} htmlFor="r-date" error={err('date')} hint={isValidISODate(f.date) ? `${formatDate(f.date)}, then ${FREQUENCY_LABEL[f.frequency].toLowerCase()}` : undefined}>
          <Input id="r-date" type="date" value={f.date} onChange={(e) => set('date', e.target.value)} aria-invalid={!!err('date')} />
        </Field>
        {kind === 'expense' ? (
          <Field label="Category" htmlFor="r-cat" error={err('categoryId')}>
            <NativeSelect id="r-cat" value={f.categoryId} aria-invalid={!!err('categoryId')} onChange={(e) => {
              const c = cats.byId.get(e.target.value)
              setF((p) => ({ ...p, categoryId: e.target.value, essential: rule ? p.essential : c?.essentialDefault ?? p.essential }))
            }}>
              <option value="">Choose…</option>
              {options.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </NativeSelect>
          </Field>
        ) : <div className="hidden sm:block" />}
        <Field label={kind === 'income' ? 'Description (optional)' : 'Notes (optional)'} htmlFor="r-desc" className="sm:col-span-2">
          <Textarea id="r-desc" rows={2} maxLength={1000} value={f.description} onChange={(e) => set('description', e.target.value)} />
        </Field>
        {kind === 'expense' ? (
          <label className="flex items-center justify-between gap-3 text-sm sm:col-span-2">
            <span>Essential <span className="text-muted">(a need, not something you could cancel)</span></span>
            <Switch checked={f.essential} onCheckedChange={(v) => set('essential', v)} aria-label="Essential" />
          </label>
        ) : null}
        <label className="flex items-center justify-between gap-3 text-sm sm:col-span-2">
          <span>Active <span className="text-muted">(paused items are left out of every calculation)</span></span>
          <Switch checked={f.active} onCheckedChange={(v) => set('active', v)} aria-label="Active" />
        </label>
      </form>
    </Dialog>
  )
}

export function useRuleDialog(kind: Kind) {
  const [state, setState] = React.useState<{ open: boolean; rule?: RecurringRule }>({ open: false })
  return {
    dialog: <RuleDialog open={state.open} onOpenChange={(open) => setState((p) => ({ ...p, open }))} kind={kind} rule={state.rule} />,
    add: () => setState({ open: true }),
    edit: (rule: RecurringRule) => setState({ open: true, rule }),
  }
}

// ── List of schedules ───────────────────────────────────────────────────────────────────────

export function RuleList({ rules, kind, monthlyIncome, highlight, onEdit, emptyText }: {
  rules: readonly RecurringRule[]
  kind: Kind
  /** Expected monthly income, for "% of income". */
  monthlyIncome: Cents
  highlight?: (r: RecurringRule) => boolean
  onEdit: (r: RecurringRule) => void
  emptyText: React.ReactNode
}) {
  const cats = useCategories()
  const txs = useTransactions()
  const [toDelete, setToDelete] = React.useState<RecurringRule | null>(null)
  const t = today()
  if (rules.length === 0) return <div className="px-5 py-8 text-center text-sm text-muted">{emptyText}</div>
  const confirmations = toDelete ? txs.filter((x) => x.recurringId === toDelete.id && x.occurrence).length : 0

  return (
    <>
      <ul className="divide-y divide-border">
        {rules.map((r) => {
          const monthly = monthlyEquivalent(r.amountCents, r.frequency)
          const share = r.active ? pct(monthly, monthlyIncome) : null
          const up = r.previousAmountCents !== undefined && r.amountCents > r.previousAmountCents
          return (
            <li key={r.id} className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3', !r.active && 'opacity-60')}>
              {kind === 'expense' ? <CategoryDot color={cats.color(r.categoryId)} /> : null}
              <div className="min-w-44 flex-1">
                <p className="flex flex-wrap items-center gap-1.5 font-medium">
                  {r.name}
                  {!r.active ? <Badge>Paused</Badge> : null}
                  {highlight?.(r) ? <Badge tone="warning">High cost</Badge> : null}
                  {kind === 'expense' && r.active && !r.essential ? <Badge>Non-essential</Badge> : null}
                </p>
                <p className="text-xs text-muted">
                  {kind === 'expense' ? `${cats.name(r.categoryId)} · ` : ''}{FREQUENCY_LABEL[r.frequency]} · {r.active ? `next ${formatDate(nextDate(r, t))}` : 'paused'}
                  {r.description ? ` · ${r.description}` : ''}
                </p>
                {r.previousAmountCents !== undefined && r.amountChangedOn ? (
                  <p className={cn('mt-0.5 inline-flex items-center gap-1 text-xs', kind === 'expense' ? (up ? 'text-negative' : 'text-positive') : up ? 'text-positive' : 'text-negative')}>
                    {up ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />}
                    Was {formatMoney(r.previousAmountCents)} until {formatDate(r.amountChangedOn)}
                  </p>
                ) : null}
              </div>
              <div className="text-right">
                <Amount cents={r.amountCents} className="font-medium" />
                <p className="text-xs text-muted num">
                  {r.frequency !== 'monthly' ? `≈ ${formatMoney(monthly)}/month` : 'per month'}
                  {share !== null ? ` · ${formatPct(share, 0)} of income` : ''}
                </p>
              </div>
              <div className="flex gap-0.5">
                <Button size="icon-sm" variant="ghost" aria-label={`Edit ${r.name}`} title="Edit" onClick={() => onEdit(r)}><Pencil /></Button>
                <Button size="icon-sm" variant="ghost" aria-label={r.active ? `Pause ${r.name}` : `Resume ${r.name}`} title={r.active ? 'Pause' : 'Resume'}
                  onClick={async () => { await setRuleActive(r.id, !r.active); toast.success(r.active ? `${r.name} paused` : `${r.name} resumed`) }}>{r.active ? <Pause /> : <Play />}</Button>
                <Button size="icon-sm" variant="ghost" aria-label={`Delete ${r.name}`} title="Delete" onClick={() => setToDelete(r)}><Trash2 /></Button>
              </div>
            </li>
          )
        })}
      </ul>
      <ConfirmDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)} title={`Delete ${toDelete?.name ?? ''}?`}
        description={<>It stops counting in every projection.{confirmations ? <> Its <strong>{confirmations}</strong> payment confirmation{confirmations > 1 ? 's' : ''} will also be deleted.</> : null} To stop it temporarily instead, pause it.</>}
        confirmLabel={`Delete ${noun(toDelete?.kind ?? kind)}`}
        onConfirm={async () => { if (toDelete) { await deleteRule(toDelete.id); toast.success(`${toDelete.name} deleted`) } setToDelete(null) }} />
    </>
  )
}

// ── Scheduled payments, expected vs confirmed ───────────────────────────────────────────────

export function OccurrenceList({ items, emptyText }: { items: readonly Occurrence[]; emptyText: string }) {
  const t = today()
  if (items.length === 0) return <p className="py-6 text-center text-sm text-muted">{emptyText}</p>
  return (
    <ul className="divide-y divide-border">
      {items.map(({ rule: r, date, confirmation }) => {
        const income = r.kind === 'income'
        const late = !confirmation && date < t
        return (
          <li key={`${r.id}-${date}`} className="flex items-center gap-3 py-2.5">
            {/* Name and amount on one line, date and status under it: stays readable in a narrow column. */}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="min-w-0 break-words text-sm font-semibold">{r.name}</p>
                <Amount cents={r.amountCents} tone={income ? 'income' : 'expense'} className="text-sm font-semibold" />
              </div>
              <p className={cn('text-xs', confirmation ? 'text-positive' : late ? 'text-warning' : 'text-muted')}>
                <span className="num">{formatDate(date).slice(0, 5)}</span> · {confirmation ? (income ? 'Received' : 'Paid') + ', confirmed' : late ? 'Expected, not confirmed' : 'Expected'}
              </p>
            </div>
            <Button size="icon-sm" variant={confirmation ? 'default' : 'outline'} aria-pressed={!!confirmation}
              aria-label={confirmation ? `Undo confirmation of ${r.name} on ${formatDate(date)}` : `Confirm ${r.name} on ${formatDate(date)} was ${income ? 'received' : 'paid'}`}
              title={confirmation ? 'Confirmed. Click to undo' : income ? 'Mark as received' : 'Mark as paid'}
              onClick={async () => {
                if (confirmation) await unconfirmOccurrence(r.id, date)
                else { await confirmOccurrence(r, date); toast.success(`${r.name} marked as ${income ? 'received' : 'paid'}`) }
              }}>
              <Check />
            </Button>
          </li>
        )
      })}
    </ul>
  )
}

// ── One-off entries: additional income and opportunity costs ────────────────────────────────

interface EntryForm { name: string; amount: Cents | null; date: string; opportunityId: string; description: string; customer: string; startup: boolean }

function EntryDialog({ open, onOpenChange, kind, entry, opportunityId }: { open: boolean; onOpenChange: (o: boolean) => void; kind: 'income' | 'expense'; entry?: Transaction; opportunityId?: string }) {
  const opps = useOpportunities()
  const init = (): EntryForm => ({ name: entry?.name ?? '', amount: entry?.amountCents ?? null, date: entry?.date ?? today(), opportunityId: entry?.opportunityId ?? opportunityId ?? '', description: entry?.description ?? '', customer: entry?.customer ?? '', startup: entry?.startup ?? false })
  const [f, setF] = React.useState(init)
  const [tried, setTried] = React.useState(false)
  React.useEffect(() => { if (open) { setF(init()); setTried(false) } }, [open, entry, opportunityId]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = <K extends keyof EntryForm>(k: K, v: EntryForm[K]) => setF((p) => ({ ...p, [k]: v }))
  const errors = { name: !f.name.trim() ? 'Give it a name' : undefined, amount: !f.amount ? 'Enter an amount above zero' : undefined, date: !isValidISODate(f.date) ? 'Choose a valid date' : undefined }
  const valid = !errors.name && !errors.amount && !errors.date
  const opp = opps.find((o) => o.id === f.opportunityId)
  const oppName = opp?.name

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setTried(true)
    if (!valid) return
    await saveTransaction({
      ...entry, kind, name: f.name.trim(), amountCents: f.amount!, date: f.date, categoryId: entry?.categoryId ?? '',
      opportunityId: f.opportunityId || undefined, description: f.description.trim() || undefined,
      customer: kind === 'income' && f.customer.trim() ? f.customer.trim() : undefined,
      startup: kind === 'expense' && f.startup ? true : undefined,
    })
    toast.success(entry ? 'Entry updated' : kind === 'income' ? 'Income recorded' : 'Cost recorded')
    onOpenChange(false)
  }

  const title = entry ? 'Edit entry' : kind === 'income' ? (opportunityId ? `Record income for ${oppName ?? 'opportunity'}` : 'Record additional income') : `Record a cost for ${oppName ?? 'opportunity'}`
  return (
    <Dialog open={open} onOpenChange={onOpenChange} size="sm" title={title}
      description={kind === 'income' ? 'For occasional payments only. It is not added to your expected monthly income.' : 'A direct cost of this opportunity (hosting, software, fees). Used only to work out its profit.'}
      footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" form="entry-form">{entry ? 'Save changes' : 'Record'}</Button></>}>
      <form id="entry-form" onSubmit={submit} className="grid gap-4" noValidate>
        <Field label={kind === 'income' ? 'What was it for?' : 'What was it?'} htmlFor="e-name" error={tried ? errors.name : undefined}>
          <Input id="e-name" value={f.name} maxLength={120} autoFocus placeholder={kind === 'income' ? 'e.g. Website build for client' : 'e.g. Domain renewal'} onChange={(e) => set('name', e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount" htmlFor="e-amount" error={tried ? errors.amount : undefined}><MoneyInput id="e-amount" value={f.amount} onChange={(v) => set('amount', v)} /></Field>
          <Field label="Date" htmlFor="e-date" error={tried ? errors.date : undefined}><Input id="e-date" type="date" value={f.date} onChange={(e) => set('date', e.target.value)} /></Field>
        </div>
        {kind === 'income' ? (
          <Field label="Income opportunity (optional)" htmlFor="e-opp" hint="Link it to see what an opportunity actually earns.">
            <NativeSelect id="e-opp" value={f.opportunityId} onChange={(e) => set('opportunityId', e.target.value)}>
              <option value="">None</option>
              {opps.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </NativeSelect>
          </Field>
        ) : null}
        {kind === 'income' && f.opportunityId ? (
          <Field label="Customer (optional)" htmlFor="e-cust" hint="Used to count customers and repeat customers. Use the same name each time.">
            <Input id="e-cust" list="e-cust-list" value={f.customer} maxLength={120} onChange={(e) => set('customer', e.target.value)} />
            <datalist id="e-cust-list">{[...new Set([...(opp?.prospects ?? []).map((p) => p.name), ...(opp?.outstanding ?? []).map((x) => x.customer)])].map((n) => <option key={n} value={n} />)}</datalist>
          </Field>
        ) : null}
        {kind === 'expense' ? (
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>Start-up cost <span className="text-muted">(a once-off set-up cost, not a running cost)</span></span>
            <Switch checked={f.startup} onCheckedChange={(v) => set('startup', v)} aria-label="Start-up cost" />
          </label>
        ) : null}
        <Field label="Notes (optional)" htmlFor="e-desc"><Textarea id="e-desc" rows={2} maxLength={1000} value={f.description} onChange={(e) => set('description', e.target.value)} /></Field>
      </form>
    </Dialog>
  )
}

export function useEntryDialog() {
  const [s, setS] = React.useState<{ open: boolean; kind: 'income' | 'expense'; entry?: Transaction; opportunityId?: string }>({ open: false, kind: 'income' })
  return {
    dialog: <EntryDialog open={s.open} onOpenChange={(open) => setS((p) => ({ ...p, open }))} kind={s.kind} entry={s.entry} opportunityId={s.opportunityId} />,
    add: (kind: 'income' | 'expense', opportunityId?: string) => setS({ open: true, kind, opportunityId }),
    edit: (entry: Transaction) => setS({ open: true, kind: entry.kind === 'expense' ? 'expense' : 'income', entry }),
  }
}

export function EntryList({ entries, onEdit, opportunityName, emptyText }: { entries: readonly Transaction[]; onEdit: (t: Transaction) => void; opportunityName?: (id?: string) => string | undefined; emptyText: string }) {
  const [toDelete, setToDelete] = React.useState<Transaction | null>(null)
  if (entries.length === 0) return <p className="py-6 text-center text-sm text-muted">{emptyText}</p>
  return (
    <>
      <ul className="divide-y divide-border">
        {entries.map((e) => {
          const opp = opportunityName?.(e.opportunityId)
          return (
            <li key={e.id} className="flex items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="min-w-0 break-words text-sm font-semibold">{e.name}</p>
                  <Amount cents={e.amountCents} tone={e.kind === 'income' ? 'income' : 'expense'} className="text-sm font-semibold" />
                </div>
                <p className="break-words text-xs text-muted"><span className="num">{formatDate(e.date)}</span>{opp || e.customer || e.description ? ` · ${[opp, e.customer, e.description].filter(Boolean).join(' · ')}` : ''}</p>
              </div>
              <Button size="icon-sm" variant="ghost" aria-label={`Edit ${e.name}`} onClick={() => onEdit(e)}><Pencil /></Button>
              <Button size="icon-sm" variant="ghost" aria-label={`Delete ${e.name}`} onClick={() => setToDelete(e)}><Trash2 /></Button>
            </li>
          )
        })}
      </ul>
      <ConfirmDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)} title={`Delete “${toDelete?.name ?? ''}”?`}
        description={toDelete ? `${formatMoney(toDelete.amountCents)} on ${formatDate(toDelete.date)}. This can't be undone.` : ''} confirmLabel="Delete entry"
        onConfirm={async () => { if (toDelete) { await deleteTransaction(toDelete.id); toast.success('Entry deleted') } setToDelete(null) }} />
    </>
  )
}
