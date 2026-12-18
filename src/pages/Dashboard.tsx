import { useMemo, useState } from 'react'
import { AlertTriangle, ArrowRight, CheckCircle2, FlaskConical, Info, Lock, Plus, Sparkles } from 'lucide-react'
import { Amount, PageHeader, Stat } from '@/components/common'
import { Button, Card, CardBody, CardHeader, Segmented } from '@/components/ui'
import { BarList, CashFlowChart } from '@/components/charts'
import { OccurrenceList, useRuleDialog } from '@/components/recurring'
import { MilestoneTrack } from '@/components/milestones'
import { milestoneProgress } from '@/lib/milestones'
import { useCategories, useEverydaySpending, useOpportunities, useRecurring, useTransactions } from '@/hooks/data'
import { profileCountry, useEvidence, useProfile, useSavedOpportunities } from '@/lib/profile'
import { activeRules, byMonthlyDesc, incomeBreakdown, monthProjection, nextIncome, occurrences, summarise } from '@/lib/cashflow'
import { generateInsights, type Insight, type InsightTone } from '@/lib/insights'
import { OPPORTUNITY_CATALOG, financialContext, nextAction, picks, recommend } from '@/lib/opportunities'
import { addDaysISO, formatDate, periodContaining, shiftPeriod, today } from '@/lib/dates'
import { formatMoney, formatPct } from '@/lib/money'
import { monthlyEquivalent } from '@/lib/recurring'
import { setDemoMode } from '@/db/db'
import { cn } from '@/lib/utils'

export default function Dashboard() {
  const rules = useRecurring()
  const txs = useTransactions()
  const opps = useOpportunities()
  const cats = useCategories()
  const everyday = useEverydaySpending()
  const profile = useProfile()
  const incomeDialog = useRuleDialog('income')
  const expenseDialog = useRuleDialog('expense')
  const [which, setWhich] = useState<'this' | 'next'>('this')
  const t = today()

  const s = useMemo(() => summarise(rules, everyday), [rules, everyday])
  const month = which === 'this' ? periodContaining(t) : shiftPeriod(periodContaining(t), 1)
  const projection = useMemo(() => monthProjection(rules, txs, month), [rules, txs, month.start]) // eslint-disable-line react-hooks/exhaustive-deps
  const upcoming = useMemo(() => occurrences(rules, txs, addDaysISO(t, -7), addDaysISO(t, 30)).filter((o) => o.date >= t || !o.confirmation), [rules, txs, t])
  const next = useMemo(() => nextIncome(rules, t), [rules, t])
  const shares = useMemo(() => incomeBreakdown(rules, txs, t), [rules, txs, t])
  const largest = useMemo(() => byMonthlyDesc(activeRules(rules, 'expense')).slice(0, 5), [rules])
  const saved = useSavedOpportunities()
  const { summaries } = useEvidence(profileCountry(profile), OPPORTUNITY_CATALOG)
  const ranked = useMemo(() => recommend(profile, financialContext(rules, everyday), { opportunities: opps, transactions: txs }, OPPORTUNITY_CATALOG, (k) => summaries.get(k)), [profile, rules, everyday, opps, txs, summaries])
  const insights = useMemo(() => {
    const recurringIdea = profile.skills.length ? ranked.find((r) => !r.tracked && r.item.ratings.recurring >= 4)?.item.name : undefined
    return generateInsights({ rules, transactions: txs, opportunities: opps, everydaySpending: everyday, today: t, recurringIdea })
  }, [rules, txs, opps, everyday, t, ranked, profile.skills.length])

  const ms = useMemo(() => milestoneProgress(txs, t), [txs, t])
  const grow = useMemo(() => {
    const pickList = profile.skills.length ? picks(ranked) : []
    return { action: nextAction({ opps, txs, saved, picks: pickList, milestone: ms, today: t }), best: pickList[0] }
  }, [ranked, opps, txs, saved, ms, t, profile.skills.length])
  const empty = rules.length === 0
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Your regular money in and out, projected from the income and commitments you've entered."
        actions={<><Button variant="outline" onClick={incomeDialog.add}><Plus />Income</Button><Button onClick={expenseDialog.add}><Plus />Recurring expense</Button></>}
      />
      {incomeDialog.dialog}
      {expenseDialog.dialog}

      {empty ? <Welcome onIncome={incomeDialog.add} onExpense={expenseDialog.add} /> : null}

      <Card className="mb-6 overflow-hidden">
        <div className="grid gap-6 p-5 md:grid-cols-[minmax(0,360px)_1fr] md:p-6">
          <div>
            <p className="text-sm text-muted">Left after recurring commitments</p>
            <p className={cn('mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-5xl leading-none display-num', s.remaining < 0 && 'text-negative')}>
              <span className="ledger-total inline-block num">{formatMoney(s.remaining).replace('-', '−')}</span><span className="font-sans text-sm text-muted">a month</span>
            </p>
            <p className="mt-4 max-w-[60ch] text-xs text-muted">Expected income minus recorded recurring expenses. This is not your bank balance: everyday spending you don't record isn't included.</p>
          </div>
          <CommitmentBar income={s.monthlyIncome} essential={s.essentialMonthly} nonEssential={s.nonEssentialMonthly} />
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-5 border-t border-border px-5 py-4 md:px-6 lg:grid-cols-4">
          <Stat label="Expected monthly income" value={<Amount cents={s.monthlyIncome} />} sub={`${formatMoney(s.annualIncome)} a year`} />
          <Stat label="Recurring expenses" value={<Amount cents={s.monthlyExpenses} />} sub={`${formatMoney(s.annualExpenses)} a year`} />
          <Stat label="Committed" value={formatPct(s.committedPct)} sub={s.committedPct === null ? 'of income goes to recurring expenses' : `About R${Math.round(s.committedPct / 10)} of every R10 earned goes to recurring expenses`} />
          <Stat
            label="Savings capacity (estimate)"
            value={s.savingsCapacity === null ? '—' : <Amount cents={s.savingsCapacity} tone={s.savingsCapacity < 0 ? 'auto' : 'none'} />}
            sub={s.savingsCapacity === null
              ? <a className="underline" href="#/settings">Add an everyday-spending estimate</a>
              : <>After your {formatMoney(everyday!)} everyday-spending estimate</>}
          />
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader
            title="Cash flow through the month"
            description={`${month.label}: starts at R0 on the 1st and moves with each scheduled payment. Recorded items only.`}
            action={<Segmented label="Month" value={which} onChange={setWhich} options={[{ value: 'this', label: 'This month' }, { value: 'next', label: 'Next' }]} />}
          />
          <CardBody>
            {projection.rows.length ? (
              <>
                <CashFlowChart projection={projection} month={month} today={t} />
                <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                  <div><dt className="text-xs text-muted">Income due</dt><dd className="num font-medium text-positive">{formatMoney(projection.income)}</dd></div>
                  <div><dt className="text-xs text-muted">Payments due</dt><dd className="num font-medium">{formatMoney(projection.expenses)}</dd></div>
                  <div><dt className="text-xs text-muted">Month-end position</dt><dd className={cn('num font-medium', projection.net < 0 && 'text-negative')}>{formatMoney(projection.net).replace('-', '−')}</dd></div>
                  <div><dt className="text-xs text-muted">Lowest point</dt><dd className={cn('num font-medium', projection.lowest.amount < 0 && 'text-negative')}>{projection.lowest.amount < 0 ? <>{formatMoney(projection.lowest.amount).replace('-', '−')} <span className="font-normal text-muted">on {formatDate(projection.lowest.date).slice(0, 5)}</span></> : 'Never below R0'}</dd></div>
                </dl>
                {rules.some((r) => r.active && r.frequency !== 'monthly') ? <p className="mt-3 text-xs text-muted">This month's total uses real payment dates (for example, four or five weekly payments), so it can differ from the monthly average above.</p> : null}
              </>
            ) : <p className="flex h-40 items-center justify-center text-center text-sm text-muted">Nothing is scheduled for {month.label} yet.</p>}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Upcoming payments" description="Next 30 days, plus any unconfirmed from last week" action={<a className="text-xs text-accent underline-offset-4 hover:underline" href="#/expenses">Manage</a>} />
          <CardBody className="pt-1">
            {next ? (
              <p className="mb-1 rounded-md bg-accent-soft/60 px-3 py-2 text-sm">
                Next income: <strong>{next.rule.name}</strong>, {formatMoney(next.rule.amountCents)} on <span className="num">{formatDate(next.date)}</span>
              </p>
            ) : null}
            <OccurrenceList items={upcoming.slice(0, 8)} emptyText="Nothing due in the next 30 days." />
            {upcoming.length > 8 ? <p className="pt-2 text-xs text-muted">and {upcoming.length - 8} more</p> : null}
            <p className="mt-2 text-xs text-muted">Payments keep projecting whether or not you confirm them. Tick one once it has actually gone off or come in.</p>
          </CardBody>
        </Card>

        <Card className="min-w-0 lg:col-span-2">
          <CardHeader title="Recommendations" description="Rule-based, from the figures you've entered. Not financial advice." />
          <CardBody className="grid gap-3">
            {insights.length ? insights.map((i) => <InsightRow key={i.id} insight={i} />) : <p className="py-6 text-center text-sm text-muted">{empty ? 'Recommendations appear once you add income and recurring expenses.' : 'Nothing stands out right now.'}</p>}
          </CardBody>
        </Card>

        <div className="grid min-w-0 grid-cols-1 content-start gap-6">
          <Card className="border-accent/40">
            <CardHeader title="Grow your income" description="Extra income received, and your next step" action={<a className="text-xs text-accent underline-offset-4 hover:underline" href="#/my-opportunities">My opportunities</a>} />
            <CardBody className="grid gap-3">
              <MilestoneTrack progress={ms} />
              <p className="text-sm">{ms.current === null
                ? <>All milestones reached: <strong className="num">{formatMoney(ms.received)}</strong> received.</>
                : <><strong className="num">{formatMoney(ms.received)}</strong> of {formatMoney(ms.milestones[ms.current]!.target)} <span className="text-muted">· {formatMoney(ms.remaining)} to go</span></>}</p>
              {!profile.skills.length ? (
                <a href="#/opportunities" className="rounded-md bg-accent-soft/60 px-3 py-2 text-sm hover:underline">
                  <span className="font-medium">Find your first extra income stream.</span> Tell Ledgerline what you can do and see realistic opportunities, checked against real demand. <ArrowRight className="inline size-3.5" />
                </a>
              ) : grow.action ? (
                <a href={grow.action.opportunityId ? '#/my-opportunities' : '#/opportunities'} className="rounded-md bg-accent-soft/60 px-3 py-2 text-sm hover:underline">
                  <span className="block text-xs text-muted">Next step</span><span className="font-medium">{grow.action.title}</span>
                </a>
              ) : null}
              {grow.best && !opps.some((o) => o.status !== 'abandoned') ? <p className="text-xs text-muted">Best match for your skills: <a className="text-accent underline-offset-4 hover:underline" href="#/opportunities">{grow.best.scored.item.name}</a></p> : null}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Largest recurring expenses" description="Monthly equivalent" />
            <CardBody>
              <BarList max={5} total={s.monthlyExpenses} emptyText="No recurring expenses yet."
                items={largest.map((r) => ({ key: r.id, name: r.name, cents: monthlyEquivalent(r.amountCents, r.frequency), color: cats.color(r.categoryId) }))} />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Income breakdown" description="Monthly equivalent, by source" action={<a className="text-xs text-accent underline-offset-4 hover:underline" href="#/income">Income</a>} />
            <CardBody>
              <BarList max={5} emptyText="No income sources yet." items={shares.map((x) => ({ key: x.id, name: x.name, cents: x.monthly }))} />
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  )
}

/** Income split into essential commitments, non-essential commitments and what's left. */
function CommitmentBar({ income, essential, nonEssential }: { income: number; essential: number; nonEssential: number }) {
  const committed = essential + nonEssential
  if (income === 0 && committed === 0) {
    return <div className="flex items-center rounded-md border border-dashed border-border-strong p-4 text-sm text-muted">Add your income and recurring expenses to see how much of each month is already spoken for.</div>
  }
  const base = Math.max(income, committed)
  const left = income - committed
  const segs = [
    { k: 'Essential', v: essential, c: 'var(--chart-expense)' },
    { k: 'Non-essential', v: nonEssential, c: 'var(--chart-net)' },
    { k: left >= 0 ? 'Left over' : 'Shortfall', v: Math.abs(left), c: left >= 0 ? 'var(--chart-income)' : 'var(--negative)' },
  ]
  return (
    <div className="flex flex-col justify-center">
      <p className="mb-3 text-sm text-muted">{left >= 0 ? 'Monthly income versus recurring expenses' : <span className="text-negative">Recurring expenses exceed income by {formatMoney(-left)} a month</span>}</p>
      <div className="flex h-4 gap-0.5 overflow-hidden rounded" role="img" aria-label={`Essential ${formatMoney(essential)}, non-essential ${formatMoney(nonEssential)}, ${left >= 0 ? 'left over' : 'shortfall'} ${formatMoney(Math.abs(left))} per month`}>
        {segs.filter((x) => x.v > 0 && (x.k !== 'Shortfall')).map((x) => <div key={x.k} style={{ width: `${(x.v / base) * 100}%`, background: x.c }} />)}
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
        {segs.map((x) => (
          <div key={x.k}>
            <dt className="flex items-start gap-1.5 text-xs text-muted"><span className="mt-[0.45em] size-2 shrink-0 rounded-sm" style={{ background: x.c }} />{x.k}</dt>
            <dd className="mt-0.5 font-semibold num">{formatMoney(x.v)}<span className="block text-xs font-normal text-muted">{income > 0 ? `${Math.round((x.v / income) * 100)}% of income` : ''}</span></dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

const TONE: Record<InsightTone, { icon: typeof Info; cls: string }> = {
  warning: { icon: AlertTriangle, cls: 'text-warning' },
  opportunity: { icon: Sparkles, cls: 'text-accent' },
  info: { icon: Info, cls: 'text-muted' },
  positive: { icon: CheckCircle2, cls: 'text-positive' },
}

function InsightRow({ insight: i }: { insight: Insight }) {
  const { icon: Icon, cls } = TONE[i.tone]
  return (
    <div className="flex gap-3 rounded-md border border-border p-3">
      <Icon className={cn('mt-0.5 size-4 shrink-0', cls)} />
      <div className="min-w-0 text-sm">
        <p className="font-medium">{i.title}</p>
        <p className="mt-0.5 text-muted">{i.detail}</p>
        <details className="mt-1.5 text-xs text-muted">
          <summary className="cursor-pointer select-none">Why this appears</summary>
          <p className="mt-1">{i.basis}</p>
        </details>
        {i.link ? <a href={i.link.href} className="mt-1 inline-block text-xs text-accent underline-offset-4 hover:underline">{i.link.label}</a> : null}
      </div>
    </div>
  )
}

function Welcome({ onIncome, onExpense }: { onIncome: () => void; onExpense: () => void }) {
  return (
    <Card className="mb-6">
      <CardBody className="grid gap-5 pt-5 md:grid-cols-[1fr_auto] md:items-center">
        <div>
          <h2 className="text-2xl leading-tight">Start with your regular income, then your commitments</h2>
          <p className="mt-1 max-w-xl text-sm text-muted">
            Add your salary and each recurring payment once: rent, internet, insurance, subscriptions. Ledgerline projects them forward automatically, so you only come back when something changes.
          </p>
          <p className="mt-3 flex items-center gap-2 text-xs text-muted"><Lock className="size-3.5" />Stored only in this browser. No account, no bank connection, nothing is sent anywhere.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={onIncome}><Plus />Add income</Button>
          <Button variant="outline" onClick={onExpense}><Plus />Add expense</Button>
          <Button variant="ghost" onClick={() => setDemoMode(true)}><FlaskConical />Try demo data</Button>
        </div>
      </CardBody>
    </Card>
  )
}
