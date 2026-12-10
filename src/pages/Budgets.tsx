import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { ChevronLeft, ChevronRight, Pencil, Plus } from 'lucide-react'
import { Amount, CategoryDot, MoneyInput, PageHeader, Row } from '@/components/common'
import { Badge, Button, Card, CardBody, CardHeader, Field, Progress } from '@/components/ui'
import { Dialog } from '@/components/ui/dialog'
import { useBudgets, useCategories, useGoalContributions, useGoals, useTransactions } from '@/hooks/data'
import { budgetLines, byCategory, goalProgress, savingsCapacity, totals } from '@/lib/calc'
import { formatMonth, periodContaining, shiftPeriod, today } from '@/lib/dates'
import { formatMoney, formatPct, type Cents } from '@/lib/money'
import { setBudget } from '@/db/repo'
import { OVERALL_BUDGET } from '@/db/schema'
import { cn } from '@/lib/utils'

export default function Budgets() {
  const [month, setMonth] = useState(() => periodContaining(today(), 'month'))
  const txs = useTransactions()
  const budgets = useBudgets()
  const cats = useCategories()
  const goals = useGoals()
  const contribs = useGoalContributions()
  const [editing, setEditing] = useState<{ categoryId: string; amount: Cents | null } | null>(null)

  const lines = useMemo(() => new Map(budgetLines(budgets, txs, month).map((l) => [l.categoryId, l])), [budgets, txs, month])
  const spent = useMemo(() => byCategory(txs, 'expense', month.start, month.end), [txs, month])
  const t = useMemo(() => totals(txs, month.start, month.end), [txs, month])
  const capacity = useMemo(() => savingsCapacity(txs, today()), [txs])
  const overall = lines.get(OVERALL_BUDGET)
  const catBudgets = budgets.filter((b) => b.categoryId !== OVERALL_BUDGET)
  const plannedTotal = catBudgets.reduce((a, b) => a + b.amountCents, 0)
  const unbudgeted = [...spent].filter(([id]) => !lines.has(id)).reduce((a, [, c]) => a + c, 0)
  const goalNeeds = goals.filter((g) => !g.archived).map((g) => goalProgress(g, contribs, today()).requiredMonthly ?? 0).reduce((a, b) => a + b, 0)
  const unbudgetedCats = cats.expense.filter((c) => !c.archived && !lines.has(c.id))

  const save = async () => {
    if (!editing) return
    await setBudget(editing.categoryId, editing.amount)
    toast.success(editing.amount === null ? 'Budget removed' : 'Budget saved')
    setEditing(null)
  }

  return (
    <>
      <PageHeader
        title="Budgets"
        description="Monthly spending limits compared with what you actually spent. Limits apply to every month until you change them."
        actions={
          <div className="flex items-center rounded-md border border-border-strong bg-surface">
            <Button variant="ghost" size="icon-sm" aria-label="Previous month" onClick={() => setMonth((m) => shiftPeriod(m, -1))}><ChevronLeft /></Button>
            <span className="min-w-32 text-center text-[13px] font-medium">{formatMonth(month.start)}</span>
            <Button variant="ghost" size="icon-sm" aria-label="Next month" onClick={() => setMonth((m) => shiftPeriod(m, 1))}><ChevronRight /></Button>
          </div>
        }
      />

      <div className="mb-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader title="Overall monthly budget" action={<Button size="sm" variant="outline" onClick={() => setEditing({ categoryId: OVERALL_BUDGET, amount: overall?.budget ?? null })}>{overall ? <><Pencil />Edit</> : <><Plus />Set budget</>}</Button>} />
          <CardBody>
            {overall ? (
              <>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className={cn('text-3xl font-semibold tracking-tight num', overall.over && 'text-negative')}>{formatMoney(Math.abs(overall.remaining))}</p>
                    <p className="text-sm text-muted">{overall.over ? 'over budget' : 'left to spend'} in {formatMonth(month.start)}</p>
                  </div>
                  <p className="text-sm text-muted num">{formatMoney(overall.spent)} of {formatMoney(overall.budget)}</p>
                </div>
                <Progress className="mt-4" value={overall.usedPct ?? 0} tone={overall.over ? 'negative' : (overall.usedPct ?? 0) > 85 ? 'warning' : 'accent'} label="Overall budget used" />
              </>
            ) : (
              <p className="text-sm text-muted">Set a total you'd like to stay under each month. You spent <Amount cents={t.expenses} className="font-medium text-foreground" /> in {formatMonth(month.start)}.</p>
            )}
            <div className="mt-5 grid gap-x-8 border-t border-border pt-3 sm:grid-cols-2">
              <Row label="Planned (category budgets)"><Amount cents={plannedTotal} /></Row>
              <Row label="Actual spending"><Amount cents={t.expenses} /></Row>
              <Row label="Spent in unbudgeted categories"><Amount cents={unbudgeted} /></Row>
              <Row label="Income this month"><Amount cents={t.income} /></Row>
            </div>
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="What you can realistically save" description={capacity ? `Based on ${capacity.months.map((m) => formatMonth(m.start, true)).join(', ')}` : undefined} />
          <CardBody>
            {!capacity ? (
              <p className="text-sm text-muted">This needs at least one complete month of income and expenses. Keep recording and it will appear after month-end.</p>
            ) : (
              <>
                <Row label="Average income"><Amount cents={capacity.avgIncome} /></Row>
                <Row label="Average expenses"><Amount cents={capacity.avgExpenses} /></Row>
                <Row label="Average surplus" className="font-medium"><Amount cents={capacity.avgSurplus} tone="auto" /></Row>
                <Row label="Weakest month's surplus"><Amount cents={capacity.minSurplus} tone="auto" /></Row>
                <p className="mt-3 rounded-md bg-surface-2 p-3 text-sm">
                  {capacity.avgSurplus <= 0
                    ? <>You've spent more than you earned on average. Reducing spending comes before a savings target. See <a className="text-accent underline" href="#/insights">insights</a> for where to start.</>
                    : capacity.minSurplus > 0
                      ? <>A savings amount of about <strong className="num">{formatMoney(capacity.minSurplus)}</strong> a month held even in your weakest recent month. Up to <strong className="num">{formatMoney(capacity.avgSurplus)}</strong> matches your average.</>
                      : <>Your average surplus is <strong className="num">{formatMoney(capacity.avgSurplus)}</strong>, but at least one month ran negative. Start with a smaller fixed amount and keep a buffer.</>}
                  {goalNeeds > 0 ? <> Your goals need <strong className="num">{formatMoney(goalNeeds)}</strong> a month to stay on schedule{capacity.avgSurplus > 0 && goalNeeds > capacity.avgSurplus ? ', more than your average surplus.' : '.'}</> : null}
                </p>
              </>
            )}
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Category budgets" description={`${formatMonth(month.start)} · ${catBudgets.length} set`} />
        <CardBody>
          {catBudgets.length === 0 ? <p className="mb-4 text-sm text-muted">No category budgets yet. Add limits for the categories you want to watch most closely.</p> : (
            <ul className="mb-6 grid gap-4 md:grid-cols-2">
              {catBudgets.map((b) => {
                const l = lines.get(b.categoryId)!
                return (
                  <li key={b.id} className="rounded-md border border-border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-sm font-medium"><CategoryDot color={cats.color(b.categoryId)} />{cats.name(b.categoryId)}</span>
                      <span className="flex items-center gap-1">
                        {l.over ? <Badge tone="negative">Over by {formatMoney(-l.remaining)}</Badge> : (l.usedPct ?? 0) >= 85 ? <Badge tone="warning">{formatPct(l.usedPct, 0)} used</Badge> : null}
                        <Button size="icon-sm" variant="ghost" aria-label={`Edit ${cats.name(b.categoryId)} budget`} onClick={() => setEditing({ categoryId: b.categoryId, amount: b.amountCents })}><Pencil /></Button>
                      </span>
                    </div>
                    <Progress className="mt-2" value={l.usedPct ?? 0} tone={l.over ? 'negative' : (l.usedPct ?? 0) >= 85 ? 'warning' : 'accent'} label={`${cats.name(b.categoryId)} budget used`} />
                    <p className="mt-2 flex justify-between text-xs text-muted num">
                      <span>{formatMoney(l.spent)} spent of {formatMoney(l.budget)}</span>
                      <span className={l.over ? 'text-negative' : ''}>{l.over ? `${formatMoney(-l.remaining)} over` : `${formatMoney(l.remaining)} left`}</span>
                    </p>
                  </li>
                )
              })}
            </ul>
          )}
          {unbudgetedCats.length ? (
            <>
              <p className="mb-2 text-[13px] font-medium">Add a budget</p>
              <div className="flex flex-wrap gap-2">
                {unbudgetedCats.map((c) => (
                  <Button key={c.id} size="sm" variant="outline" onClick={() => setEditing({ categoryId: c.id, amount: null })}>
                    <CategoryDot color={c.color} />{c.name}{spent.get(c.id) ? <span className="text-muted num">· {formatMoney(spent.get(c.id)!)} spent</span> : null}
                  </Button>
                ))}
              </div>
            </>
          ) : null}
        </CardBody>
      </Card>

      <Dialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        size="sm"
        title={editing?.categoryId === OVERALL_BUDGET ? 'Overall monthly budget' : `Budget for ${editing ? cats.name(editing.categoryId) : ''}`}
        description="Applies to every month. Leave empty and save to remove it."
        footer={<><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={save}>Save budget</Button></>}
      >
        <Field label="Monthly limit" htmlFor="budget-amt" hint={editing && editing.categoryId !== OVERALL_BUDGET && capacity ? `You spent ${formatMoney(spent.get(editing.categoryId) ?? 0)} here in ${formatMonth(month.start)}.` : undefined}>
          <MoneyInput id="budget-amt" value={editing?.amount ?? null} allowZero onChange={(v) => setEditing((e) => (e ? { ...e, amount: v } : e))} />
        </Field>
      </Dialog>
    </>
  )
}
