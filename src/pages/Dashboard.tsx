import { useMemo } from 'react'
import { ArrowLeftRight, FlaskConical, Lock, PiggyBank, Plus } from 'lucide-react'
import { Amount, PageHeader, PeriodControl, Stat, CategoryDot } from '@/components/common'
import { Button, Card, CardBody, CardHeader, Progress } from '@/components/ui'
import { BarList, IncomeExpenseChart, SavingsTrendChart } from '@/components/charts'
import { dueRules, UpcomingList, useTransactionDialog } from '@/components/transactions'
import {
  useBalanceItems, useBalanceValuations, useBudgets, useCategories, useGoalContributions, useGoals,
  useInvestmentFlows, useInvestments, useInvestmentValuations, useRecurring, useTransactions,
} from '@/hooks/data'
import { byCategory, goalProgress, monthlySeries, netWorthAt, portfolioSummary, totals } from '@/lib/calc'
import { formatDate, lastMonths, periodMonths, today } from '@/lib/dates'
import { formatMoney, formatPct } from '@/lib/money'
import { useUI } from '@/lib/store'
import { OVERALL_BUDGET } from '@/db/schema'
import { setDemoMode } from '@/db/db'

export default function Dashboard() {
  const period = useUI((s) => s.period)
  const txs = useTransactions()
  const cats = useCategories()
  const rules = useRecurring()
  const budgets = useBudgets()
  const goals = useGoals()
  const contribs = useGoalContributions()
  const investments = useInvestments()
  const flows = useInvestmentFlows()
  const valuations = useInvestmentValuations()
  const items = useBalanceItems()
  const balVals = useBalanceValuations()
  const txDialog = useTransactionDialog('expense')

  const t = useMemo(() => totals(txs, period.start, period.end), [txs, period])
  const series = useMemo(() => monthlySeries(txs, lastMonths(period.end, period.type === 'year' ? 12 : 6)), [txs, period])
  const spendByCat = useMemo(() => byCategory(txs, 'expense', period.start, period.end), [txs, period])
  const invIds = useMemo(() => investments.filter((i) => !i.archived).map((i) => i.id), [investments])
  const portfolio = useMemo(() => portfolioSummary(invIds, flows, valuations), [invIds, flows, valuations])
  const worth = useMemo(() => netWorthAt(today(), items, balVals, invIds, valuations), [items, balVals, invIds, valuations])
  const due = useMemo(() => dueRules(rules, 30), [rules])

  const overall = budgets.find((b) => b.categoryId === OVERALL_BUDGET)
  const monthlyBudget = overall?.amountCents ?? (budgets.length ? budgets.reduce((a, b) => a + b.amountCents, 0) : null)
  const periodBudget = monthlyBudget === null ? null : monthlyBudget * periodMonths(period)

  const inProgress = period.start <= today() && today() <= period.end
  const activeGoals = goals.filter((g) => !g.archived)
  const isEmpty = txs.length === 0 && goals.length === 0 && investments.length === 0

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`Your finances for ${period.label}, calculated from the records you've entered.`}
        actions={<><PeriodControl /><Button onClick={() => txDialog.add()}><Plus />Add transaction</Button></>}
      />
      {txDialog.dialog}

      {isEmpty ? <Welcome onAdd={() => txDialog.add('income')} /> : null}

      {/* The one bold element: where this period's income went */}
      <Card className="mb-6 overflow-hidden">
        <div className="grid gap-6 p-5 md:grid-cols-[minmax(0,280px)_1fr] md:p-6">
          <div>
            <p className="text-sm text-muted">Net savings</p>
            <p className={`mt-1 text-4xl font-semibold tracking-tight num md:text-5xl ${t.net < 0 ? 'text-negative' : ''}`}>{formatMoney(t.net).replace('-', '−')}</p>
            <p className="mt-2 text-sm text-muted">
              {t.income > 0 ? <>Savings rate <span className="font-medium text-foreground num">{formatPct(t.savingsRate)}</span> of <Amount cents={t.income} /> income</> : t.count ? 'No income recorded in this period yet.' : 'Nothing recorded for this period yet.'}
              {inProgress && t.count ? <span className="block text-xs">{period.label} is still in progress.</span> : null}
            </p>
          </div>
          <IncomeSplit income={t.income} essential={t.essential} nonEssential={t.nonEssential} />
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-5 border-t border-border px-5 py-4 md:px-6 lg:grid-cols-5">
          <Stat label="Income" value={<Amount cents={t.income} />} />
          <Stat label="Expenses" value={<Amount cents={t.expenses} />} />
          <Stat
            label="Budget remaining"
            value={periodBudget === null ? '—' : <Amount cents={periodBudget - t.expenses} tone={periodBudget - t.expenses < 0 ? 'auto' : 'none'} />}
            sub={periodBudget === null ? <a className="underline" href="#/budgets">Set a budget</a> : `of ${formatMoney(periodBudget)}${period.type !== 'month' ? ` (${periodMonths(period)} months)` : ''}`}
          />
          <Stat
            label="Investments"
            value={<Amount cents={portfolio.currentValue} />}
            sub={invIds.length ? <>{formatMoney(portfolio.netContributions)} net contributed · {formatPct(portfolio.returnPct)}</> : <a className="underline" href="#/investments">Track investments</a>}
          />
          <Stat
            label="Net worth"
            value={<Amount cents={worth.netWorth} tone={worth.netWorth < 0 ? 'auto' : 'none'} />}
            sub={items.length || invIds.length ? 'Assets + investments − debts' : <a className="underline" href="#/investments?tab=networth">Add assets and debts</a>}
          />
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Income and expenses" description={`Monthly, last ${series.length} months`} />
          <CardBody>{series.some((r) => r.count) ? <IncomeExpenseChart rows={series} /> : <NoChartData />}</CardBody>
        </Card>
        <Card>
          <CardHeader title="Spending by category" description={period.label} action={<a className="text-[13px] text-accent underline-offset-4 hover:underline" href="#/expenses">Details</a>} />
          <CardBody>
            <BarList max={6} items={[...spendByCat].map(([id, cents]) => ({ key: id, name: cats.name(id), cents, color: cats.color(id) }))} emptyText="No expenses in this period." />
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Net savings trend" description="Income minus expenses each month" />
          <CardBody>{series.some((r) => r.count) ? <SavingsTrendChart rows={series} /> : <NoChartData />}</CardBody>
        </Card>
        <Card>
          <CardHeader title="Upcoming recurring" description="Due in the next 30 days" action={<a className="text-[13px] text-accent underline-offset-4 hover:underline" href="#/transactions?tab=recurring">Manage</a>} />
          <CardBody className="pt-1"><UpcomingList rules={due.slice(0, 6)} cats={cats} compact /></CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Recent transactions" action={<a className="text-[13px] text-accent underline-offset-4 hover:underline" href="#/transactions">View all</a>} />
          <CardBody className="pt-1">
            {txs.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">No transactions yet.</p>
            ) : (
              <ul className="divide-y divide-border">
                {txs.slice(0, 7).map((x) => (
                  <li key={x.id} className="flex items-center gap-3 py-2.5">
                    {x.kind === 'transfer' ? <ArrowLeftRight className="size-3.5 text-muted" /> : <CategoryDot color={cats.color(x.categoryId)} />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{x.name}</p>
                      <p className="text-xs text-muted">{cats.name(x.categoryId)} · {formatDate(x.date)}</p>
                    </div>
                    {x.kind === 'transfer' ? <Amount cents={x.amountCents} className="text-sm text-muted" /> : <Amount cents={x.amountCents} tone={x.kind === 'income' ? 'income' : 'expense'} className="text-sm font-medium" />}
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Savings goals" action={<a className="text-[13px] text-accent underline-offset-4 hover:underline" href="#/goals">All goals</a>} />
          <CardBody className="grid gap-4">
            {activeGoals.length === 0 ? (
              <div className="py-4 text-center text-sm text-muted">
                <PiggyBank className="mx-auto mb-2 size-5" />No goals yet. <a className="text-accent underline" href="#/goals">Create one</a>
              </div>
            ) : activeGoals.slice(0, 4).map((g) => {
              const p = goalProgress(g, contribs, today())
              return (
                <div key={g.id} className="grid gap-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate font-medium">{g.name}</span>
                    <span className="num text-xs text-muted">{formatMoney(p.saved)} / {formatMoney(g.targetCents)}</span>
                  </div>
                  <Progress value={p.progressPct} label={`${g.name} progress`} tone={p.status === 'behind' || p.status === 'overdue' ? 'warning' : 'accent'} />
                  {p.status === 'behind' || p.status === 'overdue' ? <p className="text-xs text-warning">{p.status === 'behind' ? 'Behind pace for its target date' : 'Past its target date'}</p> : null}
                </div>
              )
            })}
          </CardBody>
        </Card>
      </div>
    </>
  )
}

/** Income split into needs, wants and what was kept. Labels sit under each segment. */
function IncomeSplit({ income, essential, nonEssential }: { income: number; essential: number; nonEssential: number }) {
  const spent = essential + nonEssential
  if (income === 0 && spent === 0) {
    return <div className="flex items-center rounded-md border border-dashed border-border-strong p-4 text-sm text-muted">Record income and expenses to see how each rand is split between needs, wants and savings.</div>
  }
  const base = Math.max(income, spent)
  const kept = income - spent
  const segs = [
    { key: 'Essential', v: essential, cls: 'bg-[var(--chart-expense)]' },
    { key: 'Non-essential', v: nonEssential, cls: 'bg-[var(--chart-net)]' },
    ...(kept > 0 ? [{ key: 'Kept', v: kept, cls: 'bg-[var(--chart-income)]' }] : []),
  ].filter((s) => s.v > 0)
  return (
    <div className="flex flex-col justify-center">
      <p className="mb-3 text-sm text-muted">{kept >= 0 ? 'Where your income went' : income === 0 ? 'Spending so far' : <span className="text-negative">You spent {formatMoney(-kept)} more than you earned</span>}</p>
      <div className="flex h-4 gap-0.5 overflow-hidden rounded" role="img" aria-label={`Essential ${formatMoney(essential)}, non-essential ${formatMoney(nonEssential)}, kept ${formatMoney(Math.max(0, kept))}`}>
        {segs.map((s) => <div key={s.key} className={s.cls} style={{ width: `${(s.v / base) * 100}%` }} />)}
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
        {[{ k: 'Essential', v: essential, c: 'var(--chart-expense)' }, { k: 'Non-essential', v: nonEssential, c: 'var(--chart-net)' }, { k: kept >= 0 ? 'Kept' : income === 0 ? 'Not covered by income yet' : 'Shortfall', v: kept, c: kept >= 0 ? 'var(--chart-income)' : 'var(--negative)' }].map((s) => (
          <div key={s.k}>
            <dt className="flex items-center gap-1.5 text-xs text-muted"><span className="size-2 rounded-sm" style={{ background: s.c }} />{s.k}</dt>
            <dd className="mt-0.5 font-medium num">{formatMoney(Math.abs(s.v))}<span className="ml-1.5 text-xs font-normal text-muted">{income > 0 ? `${Math.round((Math.abs(s.v) / income) * 100)}%` : ''}</span></dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function Welcome({ onAdd }: { onAdd: () => void }) {
  return (
    <Card className="mb-6">
      <CardBody className="grid gap-5 pt-5 md:grid-cols-[1fr_auto] md:items-center">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Start with this month's income</h2>
          <p className="mt-1 max-w-xl text-sm text-muted">
            Add your salary (mark it recurring), then your regular expenses. Every figure on this page is calculated from what you enter — nothing is estimated or made up.
          </p>
          <p className="mt-3 flex items-center gap-2 text-xs text-muted"><Lock className="size-3.5" />Stored only in this browser. Nothing is sent anywhere.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={onAdd}><Plus />Add income</Button>
          <Button variant="outline" onClick={() => setDemoMode(true)}><FlaskConical />Explore with demo data</Button>
        </div>
      </CardBody>
    </Card>
  )
}

function NoChartData() {
  return <p className="flex h-40 items-center justify-center text-sm text-muted">The chart appears once you've recorded income or expenses.</p>
}
