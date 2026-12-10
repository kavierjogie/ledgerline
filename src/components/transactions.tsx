import * as React from 'react'
import { toast } from 'sonner'
import { CalendarClock, Pause, Pencil, Play, Plus, Receipt, Repeat, Search, SkipForward, Trash2 } from 'lucide-react'
import { Badge, Button, Field, Input, NativeSelect, Segmented, Switch, Textarea } from './ui'
import { ConfirmDialog, Dialog } from './ui/dialog'
import { Amount, CategoryDot, EmptyState, MoneyInput } from './common'
import { PAYMENT_METHODS, type PaymentMethod, type RecurringRule, type Transaction, type TxKind } from '@/db/schema'
import { deleteRule, deleteTransaction, postRecurring, saveTransaction, skipRecurring, updateRule } from '@/db/repo'
import { useCategories, useOpportunities, type CategoryLookup } from '@/hooks/data'
import { addDaysISO, formatDate, isValidISODate, today } from '@/lib/dates'
import { FREQUENCIES, FREQUENCY_LABEL, monthlyEquivalent, type Frequency } from '@/lib/recurring'
import { formatMoney, type Cents } from '@/lib/money'
import { cn } from '@/lib/utils'

// ── Form ────────────────────────────────────────────────────────────────────────────────────

interface FormState {
  kind: TxKind
  name: string
  amount: Cents | null
  categoryId: string
  date: string
  description: string
  paymentMethod: PaymentMethod
  essential: boolean
  recurring: boolean
  frequency: Frequency
  opportunityId: string
  transferFrom: string
  transferTo: string
}

function initialState(kind: TxKind, tx?: Transaction, defaults?: Partial<FormState>): FormState {
  return {
    kind: tx?.kind ?? kind,
    name: tx?.name ?? '',
    amount: tx?.amountCents ?? null,
    categoryId: tx?.categoryId ?? '',
    date: tx?.date ?? today(),
    description: tx?.description ?? '',
    paymentMethod: tx?.paymentMethod ?? 'Debit card',
    essential: tx?.essential ?? true,
    recurring: false,
    frequency: 'monthly',
    opportunityId: tx?.opportunityId ?? '',
    transferFrom: tx?.transferFrom ?? '',
    transferTo: tx?.transferTo ?? '',
    ...defaults,
  }
}

export function TransactionDialog({ open, onOpenChange, kind = 'expense', transaction, lockKind, defaults }: {
  open: boolean
  onOpenChange: (o: boolean) => void
  kind?: TxKind
  transaction?: Transaction
  lockKind?: boolean
  defaults?: Partial<FormState>
}) {
  const cats = useCategories()
  const opportunities = useOpportunities()
  const [s, setS] = React.useState(() => initialState(kind, transaction, defaults))
  const [tried, setTried] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  React.useEffect(() => {
    if (open) { setS(initialState(kind, transaction, defaults)); setTried(false) }
  }, [open, kind, transaction]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setS((p) => ({ ...p, [k]: v }))
  const options = (s.kind === 'income' ? cats.income : cats.expense).filter((c) => !c.archived || c.id === s.categoryId)

  const errors: Partial<Record<keyof FormState, string>> = {}
  if (!s.name.trim()) errors.name = 'Give it a name'
  if (s.amount === null || s.amount <= 0) errors.amount = 'Enter an amount above zero'
  if (s.kind !== 'transfer' && !s.categoryId) errors.categoryId = 'Choose a category'
  if (!isValidISODate(s.date)) errors.date = 'Choose a valid date'
  const valid = Object.keys(errors).length === 0

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setTried(true)
    if (!valid || saving) return
    setSaving(true)
    try {
      const isExpense = s.kind === 'expense'
      await saveTransaction(
        {
          id: transaction?.id,
          kind: s.kind,
          name: s.name.trim(),
          amountCents: s.amount!,
          categoryId: s.kind === 'transfer' ? '' : s.categoryId,
          date: s.date,
          description: s.description.trim() || undefined,
          paymentMethod: isExpense ? s.paymentMethod : undefined,
          essential: isExpense ? s.essential : undefined,
          recurringId: transaction?.recurringId,
          opportunityId: s.kind !== 'transfer' && s.opportunityId ? s.opportunityId : undefined,
          transferFrom: s.kind === 'transfer' ? s.transferFrom.trim() || undefined : undefined,
          transferTo: s.kind === 'transfer' ? s.transferTo.trim() || undefined : undefined,
        },
        !transaction && s.recurring && s.kind !== 'transfer' ? s.frequency : undefined,
      )
      toast.success(transaction ? 'Transaction updated' : s.recurring ? 'Transaction saved and recurring schedule created' : 'Transaction saved')
      onOpenChange(false)
    } catch (err) {
      toast.error(`Couldn't save: ${(err as Error).message}`)
    } finally {
      setSaving(false)
    }
  }

  const label = s.kind === 'income' ? 'income' : s.kind === 'expense' ? 'expense' : 'transfer'
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={transaction ? `Edit ${label}` : `Add ${label}`}
      description={s.kind === 'transfer' ? 'Money moved between your own accounts. Transfers never count as income or spending.' : undefined}
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form="tx-form" disabled={saving}>{transaction ? 'Save changes' : `Save ${label}`}</Button>
        </>
      }
    >
      <form id="tx-form" onSubmit={submit} className="grid gap-4" noValidate>
        {!lockKind && !transaction ? (
          <Segmented<TxKind>
            label="Transaction type"
            value={s.kind}
            onChange={(k) => setS((p) => ({ ...p, kind: k, categoryId: '' }))}
            options={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }, { value: 'transfer', label: 'Transfer' }]}
          />
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="tx-name" error={tried ? errors.name : undefined} className="sm:col-span-2">
            <Input id="tx-name" value={s.name} maxLength={120} placeholder={s.kind === 'income' ? 'e.g. Salary' : s.kind === 'expense' ? 'e.g. Checkers' : 'e.g. To savings account'} onChange={(e) => set('name', e.target.value)} aria-invalid={tried && !!errors.name} autoFocus />
          </Field>
          <Field label="Amount" htmlFor="tx-amount" error={tried ? errors.amount : undefined}>
            <MoneyInput id="tx-amount" value={s.amount} onChange={(v) => set('amount', v)} invalid={tried && !!errors.amount} />
          </Field>
          <Field label="Date" htmlFor="tx-date" error={tried ? errors.date : undefined} hint={isValidISODate(s.date) ? formatDate(s.date) : undefined}>
            <Input id="tx-date" type="date" value={s.date} onChange={(e) => set('date', e.target.value)} />
          </Field>
          {s.kind !== 'transfer' ? (
            <Field label="Category" htmlFor="tx-cat" error={tried ? errors.categoryId : undefined}>
              <NativeSelect
                id="tx-cat"
                value={s.categoryId}
                aria-invalid={tried && !!errors.categoryId}
                onChange={(e) => {
                  const c = cats.byId.get(e.target.value)
                  setS((p) => ({ ...p, categoryId: e.target.value, essential: c?.essentialDefault ?? p.essential }))
                }}
              >
                <option value="">Choose…</option>
                {options.map((c) => <option key={c.id} value={c.id}>{c.name}{c.archived ? ' (archived)' : ''}</option>)}
              </NativeSelect>
            </Field>
          ) : (
            <>
              <Field label="From account" htmlFor="tx-from"><Input id="tx-from" value={s.transferFrom} maxLength={80} placeholder="e.g. Cheque account" onChange={(e) => set('transferFrom', e.target.value)} /></Field>
              <Field label="To account" htmlFor="tx-to"><Input id="tx-to" value={s.transferTo} maxLength={80} placeholder="e.g. Savings pocket" onChange={(e) => set('transferTo', e.target.value)} /></Field>
            </>
          )}
          {s.kind === 'expense' ? (
            <Field label="Payment method" htmlFor="tx-pay">
              <NativeSelect id="tx-pay" value={s.paymentMethod} onChange={(e) => set('paymentMethod', e.target.value as PaymentMethod)}>
                {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
              </NativeSelect>
            </Field>
          ) : null}
        </div>

        {s.kind === 'expense' ? (
          <label className="flex items-center justify-between gap-4 rounded-md border border-border px-3 py-2.5">
            <span>
              <span className="block text-sm font-medium">Essential</span>
              <span className="block text-xs text-muted">Needs (rent, groceries, transport) versus wants (eating out, shopping).</span>
            </span>
            <Switch checked={s.essential} onCheckedChange={(v) => set('essential', v)} aria-label="Essential expense" />
          </label>
        ) : null}

        {!transaction && s.kind !== 'transfer' ? (
          <div className="rounded-md border border-border px-3 py-2.5">
            <label className="flex items-center justify-between gap-4">
              <span>
                <span className="block text-sm font-medium">Recurring</span>
                <span className="block text-xs text-muted">Creates a schedule. Each future occurrence waits for you to confirm it, so nothing is recorded automatically.</span>
              </span>
              <Switch checked={s.recurring} onCheckedChange={(v) => set('recurring', v)} aria-label="Recurring" />
            </label>
            {s.recurring ? (
              <div className="mt-3">
                <Field label="Frequency" htmlFor="tx-freq">
                  <NativeSelect id="tx-freq" value={s.frequency} onChange={(e) => set('frequency', e.target.value as Frequency)}>
                    {FREQUENCIES.map((f) => <option key={f} value={f}>{FREQUENCY_LABEL[f]}</option>)}
                  </NativeSelect>
                </Field>
              </div>
            ) : null}
          </div>
        ) : null}

        {s.kind !== 'transfer' && opportunities.length > 0 ? (
          <Field label="Linked income opportunity" htmlFor="tx-opp" hint="Link side-hustle income or costs to track actual profit.">
            <NativeSelect id="tx-opp" value={s.opportunityId} onChange={(e) => set('opportunityId', e.target.value)}>
              <option value="">None</option>
              {opportunities.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </NativeSelect>
          </Field>
        ) : null}

        <Field label="Description (optional)" htmlFor="tx-desc">
          <Textarea id="tx-desc" value={s.description} maxLength={1000} rows={2} onChange={(e) => set('description', e.target.value)} />
        </Field>
      </form>
    </Dialog>
  )
}

/** Hook that renders one add/edit dialog and exposes openers. */
export function useTransactionDialog(defaultKind: TxKind = 'expense', lockKind = false) {
  const [state, setState] = React.useState<{ open: boolean; tx?: Transaction; kind: TxKind; defaults?: Partial<FormState> }>({ open: false, kind: defaultKind })
  const dialog = (
    <TransactionDialog
      open={state.open}
      onOpenChange={(open) => setState((p) => ({ ...p, open }))}
      kind={state.kind}
      transaction={state.tx}
      lockKind={lockKind}
      defaults={state.defaults}
    />
  )
  return {
    dialog,
    add: (kind: TxKind = defaultKind, defaults?: Partial<FormState>) => setState({ open: true, kind, tx: undefined, defaults }),
    edit: (tx: Transaction) => setState({ open: true, kind: tx.kind, tx }),
  }
}

// ── Table ───────────────────────────────────────────────────────────────────────────────────

const PAGE = 50

export function TransactionTable({ transactions, onEdit, fixedKind, emptyAction }: {
  transactions: readonly Transaction[]
  onEdit: (t: Transaction) => void
  fixedKind?: TxKind
  emptyAction?: React.ReactNode
}) {
  const cats = useCategories()
  const [q, setQ] = React.useState('')
  const [kind, setKind] = React.useState<'' | TxKind>('')
  const [cat, setCat] = React.useState('')
  const [from, setFrom] = React.useState('')
  const [to, setTo] = React.useState('')
  const [ess, setEss] = React.useState<'' | 'yes' | 'no'>('')
  const [limit, setLimit] = React.useState(PAGE)
  const [toDelete, setToDelete] = React.useState<Transaction | null>(null)

  const effKind = fixedKind ?? kind
  const filtered = React.useMemo(() => {
    const needle = q.trim().toLowerCase()
    return transactions.filter((t) =>
      (!effKind || t.kind === effKind)
      && (!cat || t.categoryId === cat)
      && (!from || t.date >= from)
      && (!to || t.date <= to)
      && (!ess || (t.kind === 'expense' && (ess === 'yes') === !!t.essential))
      && (!needle || `${t.name} ${t.description ?? ''} ${cats.name(t.categoryId)}`.toLowerCase().includes(needle)))
  }, [transactions, effKind, cat, from, to, ess, q, cats])

  const shown = filtered.slice(0, limit)
  const hasFilters = !!(q || kind || cat || from || to || ess)
  const catOptions = effKind === 'income' ? cats.income : effKind === 'expense' ? cats.expense : cats.all
  const filteredTotal = filtered.reduce((a, t) => a + (t.kind === 'income' ? t.amountCents : t.kind === 'expense' ? -t.amountCents : 0), 0)

  if (transactions.length === 0) {
    return (
      <EmptyState icon={Receipt} title={fixedKind === 'income' ? 'No income recorded yet' : fixedKind === 'expense' ? 'No expenses recorded yet' : 'No transactions yet'} action={emptyAction}>
        Everything on the dashboard, in reports and in insights is calculated from what you record here.
      </EmptyState>
    )
  }

  return (
    <div>
      <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
        <div className="relative lg:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input aria-label="Search transactions" placeholder="Search name, note or category" className="pl-8" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE) }} />
        </div>
        {!fixedKind ? (
          <NativeSelect aria-label="Filter by type" className="lg:w-36" value={kind} onChange={(e) => { setKind(e.target.value as TxKind | ''); setCat('') }}>
            <option value="">All types</option><option value="income">Income</option><option value="expense">Expenses</option><option value="transfer">Transfers</option>
          </NativeSelect>
        ) : null}
        <NativeSelect aria-label="Filter by category" className="lg:w-48" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">All categories</option>
          {catOptions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
        {effKind !== 'income' && effKind !== 'transfer' ? (
          <NativeSelect aria-label="Filter essential" className="lg:w-40" value={ess} onChange={(e) => setEss(e.target.value as '' | 'yes' | 'no')}>
            <option value="">Needs and wants</option><option value="yes">Essential only</option><option value="no">Non-essential only</option>
          </NativeSelect>
        ) : null}
        <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-1">
          <Input aria-label="From date" type="date" className="lg:w-40" value={from} onChange={(e) => setFrom(e.target.value)} />
          <span className="text-muted text-sm">to</span>
          <Input aria-label="To date" type="date" className="lg:w-40" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        {hasFilters ? <Button variant="link" size="sm" onClick={() => { setQ(''); setKind(''); setCat(''); setFrom(''); setTo(''); setEss('') }}>Clear filters</Button> : null}
      </div>

      <p className="mb-2 text-xs text-muted">
        {filtered.length} of {transactions.length} transactions
        {hasFilters && effKind !== 'transfer' ? <> · net <Amount cents={filteredTotal} tone="auto" /></> : null}
      </p>

      {filtered.length === 0 ? (
        <p className="rounded-md border border-dashed border-border-strong py-8 text-center text-sm text-muted">No transactions match these filters.</p>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-surface">
          <table className="w-full text-sm">
            <thead className="hidden border-b border-border bg-surface-2/50 text-left text-xs text-muted md:table-header-group">
              <tr>
                <th className="px-4 py-2 font-medium">Date</th>
                <th className="px-4 py-2 font-medium">Name</th>
                <th className="px-4 py-2 font-medium">Category</th>
                <th className="px-4 py-2 font-medium">Details</th>
                <th className="px-4 py-2 text-right font-medium">Amount</th>
                <th className="w-20 px-2 py-2"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((t) => (
                <tr key={t.id} className="grid grid-cols-[1fr_auto] gap-x-3 border-b border-border px-4 py-3 last:border-0 md:table-row md:p-0">
                  <td className="order-3 text-xs text-muted md:px-4 md:py-2.5 md:text-sm md:text-foreground num">{formatDate(t.date)}</td>
                  <td className="order-1 min-w-0 font-medium md:px-4 md:py-2.5">
                    <span className="block truncate">{t.name}</span>
                    {t.description ? <span className="block truncate text-xs font-normal text-muted">{t.description}</span> : null}
                  </td>
                  <td className="order-4 text-xs md:px-4 md:py-2.5 md:text-sm">
                    {t.kind === 'transfer' ? (
                      <span className="text-muted">{[t.transferFrom, t.transferTo].filter(Boolean).join(' → ') || 'Transfer'}</span>
                    ) : (
                      <span className="inline-flex items-center gap-2"><CategoryDot color={cats.color(t.categoryId)} />{cats.name(t.categoryId)}</span>
                    )}
                  </td>
                  <td className="order-5 col-span-2 flex flex-wrap gap-1 md:table-cell md:px-4 md:py-2.5">
                    <span className="flex flex-wrap gap-1">
                      {t.kind === 'transfer' ? <Badge>Transfer</Badge> : null}
                      {t.kind === 'expense' ? <Badge tone={t.essential ? 'neutral' : 'warning'}>{t.essential ? 'Essential' : 'Non-essential'}</Badge> : null}
                      {t.recurringId ? <Badge><Repeat className="size-3" />Recurring</Badge> : null}
                      {t.paymentMethod ? <Badge className="hidden xl:inline-flex">{t.paymentMethod}</Badge> : null}
                    </span>
                  </td>
                  <td className="order-2 text-right font-medium md:px-4 md:py-2.5">
                    {t.kind === 'transfer' ? <Amount cents={t.amountCents} className="text-muted" /> : <Amount cents={t.amountCents} tone={t.kind === 'income' ? 'income' : 'expense'} />}
                  </td>
                  <td className="order-6 col-span-2 flex justify-end gap-1 md:table-cell md:px-2 md:py-1.5">
                    <span className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${t.name}`} onClick={() => onEdit(t)}><Pencil /></Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Delete ${t.name}`} onClick={() => setToDelete(t)}><Trash2 /></Button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {filtered.length > limit ? (
        <div className="mt-3 text-center"><Button variant="outline" onClick={() => setLimit((l) => l + PAGE)}>Show {Math.min(PAGE, filtered.length - limit)} more</Button></div>
      ) : null}

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Delete this transaction?"
        description={toDelete ? <>“{toDelete.name}” for {formatMoney(toDelete.amountCents)} on {formatDate(toDelete.date)} will be removed. This can't be undone unless you restore a backup.</> : null}
        confirmLabel="Delete transaction"
        onConfirm={async () => { if (toDelete) { await deleteTransaction(toDelete.id); toast.success('Transaction deleted') } setToDelete(null) }}
      />
    </div>
  )
}

// ── Recurring ───────────────────────────────────────────────────────────────────────────────

/** Recurring items due on or before `horizon` days from today (overdue first). */
export function dueRules(rules: readonly RecurringRule[], horizonDays: number) {
  const limit = addDaysISO(today(), horizonDays)
  return rules.filter((r) => r.active && r.nextDueDate <= limit).sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))
}

export function UpcomingList({ rules, cats, compact }: { rules: readonly RecurringRule[]; cats: CategoryLookup; compact?: boolean }) {
  const t = today()
  if (rules.length === 0) return <p className="py-6 text-center text-sm text-muted">Nothing due in the next 30 days.</p>
  return (
    <ul className="divide-y divide-border">
      {rules.map((r) => {
        const overdue = r.nextDueDate < t
        return (
          <li key={r.id} className="flex items-center gap-3 py-2.5">
            <CategoryDot color={cats.color(r.categoryId)} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{r.name}</p>
              <p className={cn('text-xs num', overdue ? 'text-negative' : 'text-muted')}>{overdue ? 'Overdue · ' : 'Due '}{formatDate(r.nextDueDate)}</p>
            </div>
            <Amount cents={r.amountCents} tone={r.kind === 'income' ? 'income' : 'expense'} className="text-sm" />
            {!compact ? null : (
              <Button size="sm" variant="outline" onClick={async () => { await postRecurring(r.id); toast.success(`Recorded ${r.name}`) }}>Record</Button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export function RecurringManager({ rules }: { rules: readonly RecurringRule[] }) {
  const cats = useCategories()
  const [editing, setEditing] = React.useState<RecurringRule | null>(null)
  const [amount, setAmount] = React.useState<Cents | null>(null)
  const [postAmount, setPostAmount] = React.useState<{ rule: RecurringRule; amount: Cents | null; date: string } | null>(null)
  const [toDelete, setToDelete] = React.useState<RecurringRule | null>(null)

  if (rules.length === 0) {
    return (
      <EmptyState icon={CalendarClock} title="No recurring items">
        Turn on “Recurring” when adding a salary, rent, debit order or subscription. You'll see it here and on the dashboard when it's due.
      </EmptyState>
    )
  }
  const monthlyOut = rules.filter((r) => r.active && r.kind === 'expense').reduce((a, r) => a + monthlyEquivalent(r.amountCents, r.frequency), 0)
  const monthlyIn = rules.filter((r) => r.active && r.kind === 'income').reduce((a, r) => a + monthlyEquivalent(r.amountCents, r.frequency), 0)
  const t = today()

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
        <p><span className="text-muted">Committed spending: </span><Amount cents={monthlyOut} className="font-medium" /> <span className="text-muted">per month</span></p>
        <p><span className="text-muted">Expected income: </span><Amount cents={monthlyIn} className="font-medium" /> <span className="text-muted">per month</span></p>
      </div>
      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <ul className="divide-y divide-border">
          {rules.map((r) => (
            <li key={r.id} className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3', !r.active && 'opacity-60')}>
              <CategoryDot color={cats.color(r.categoryId)} />
              <div className="min-w-40 flex-1">
                <p className="font-medium">{r.name} {!r.active ? <Badge>Paused</Badge> : null}</p>
                <p className="text-xs text-muted">
                  {cats.name(r.categoryId)} · {FREQUENCY_LABEL[r.frequency]} · ≈ {formatMoney(monthlyEquivalent(r.amountCents, r.frequency))}/month
                </p>
              </div>
              <div className="text-right">
                <Amount cents={r.amountCents} tone={r.kind === 'income' ? 'income' : 'expense'} className="font-medium" />
                <p className={cn('text-xs num', r.active && r.nextDueDate < t ? 'text-negative' : 'text-muted')}>{r.active ? `Next ${formatDate(r.nextDueDate)}` : 'Paused'}</p>
              </div>
              <div className="flex gap-1">
                {r.active ? (
                  <>
                    <Button size="sm" variant="outline" onClick={() => setPostAmount({ rule: r, amount: r.amountCents, date: r.nextDueDate > t ? t : r.nextDueDate })}>Record due</Button>
                    <Button size="icon-sm" variant="ghost" aria-label={`Skip next ${r.name}`} title="Skip this occurrence" onClick={async () => { await skipRecurring(r.id); toast.success('Skipped to the next occurrence') }}><SkipForward /></Button>
                  </>
                ) : null}
                <Button size="icon-sm" variant="ghost" aria-label={r.active ? `Pause ${r.name}` : `Resume ${r.name}`} onClick={() => updateRule(r.id, { active: !r.active })}>{r.active ? <Pause /> : <Play />}</Button>
                <Button size="icon-sm" variant="ghost" aria-label={`Edit amount for ${r.name}`} onClick={() => { setEditing(r); setAmount(r.amountCents) }}><Pencil /></Button>
                <Button size="icon-sm" variant="ghost" aria-label={`Delete ${r.name}`} onClick={() => setToDelete(r)}><Trash2 /></Button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <Dialog open={!!postAmount} onOpenChange={(o) => !o && setPostAmount(null)} title={`Record ${postAmount?.rule.name ?? ''}`} description={postAmount ? `Due ${formatDate(postAmount.rule.nextDueDate)}. Adjust the amount or date if this occurrence was different.` : undefined} size="sm"
        footer={<><Button variant="outline" onClick={() => setPostAmount(null)}>Cancel</Button><Button disabled={!postAmount?.amount || !isValidISODate(postAmount.date)} onClick={async () => { if (postAmount?.amount) { await postRecurring(postAmount.rule.id, postAmount.amount, postAmount.date); toast.success(`Recorded ${postAmount.rule.name}`); setPostAmount(null) } }}>Record transaction</Button></>}>
        <div className="grid gap-4">
          <Field label="Amount" htmlFor="post-amt"><MoneyInput id="post-amt" value={postAmount?.amount ?? null} onChange={(v) => setPostAmount((p) => (p ? { ...p, amount: v } : p))} /></Field>
          <Field label="Date paid or received" htmlFor="post-date" hint={postAmount && isValidISODate(postAmount.date) ? formatDate(postAmount.date) : undefined}><Input id="post-date" type="date" value={postAmount?.date ?? ''} onChange={(e) => setPostAmount((p) => (p ? { ...p, date: e.target.value } : p))} /></Field>
        </div>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title="Change recurring amount" description="Applies to future occurrences. Transactions already recorded keep their amounts." size="sm"
        footer={<><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button disabled={!amount} onClick={async () => { if (editing && amount) { await updateRule(editing.id, { amountCents: amount }); toast.success('Recurring amount updated'); setEditing(null) } }}>Save amount</Button></>}>
        <Field label="Amount" htmlFor="rule-amt"><MoneyInput id="rule-amt" value={amount} onChange={setAmount} /></Field>
      </Dialog>

      <ConfirmDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)} title="Delete this recurring schedule?"
        description="Future occurrences stop. Transactions already recorded from it are kept."
        confirmLabel="Delete schedule" onConfirm={async () => { if (toDelete) { await deleteRule(toDelete.id); toast.success('Schedule deleted') } setToDelete(null) }} />
    </div>
  )
}

export function AddButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <Button onClick={onClick}><Plus />{children}</Button>
}
