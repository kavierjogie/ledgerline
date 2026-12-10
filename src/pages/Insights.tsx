import { useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Info, Lightbulb, Sparkles } from 'lucide-react'
import { EmptyState, PageHeader } from '@/components/common'
import { Badge, Card, CardBody, NativeSelect } from '@/components/ui'
import { useBudgets, useCategories, useGoalContributions, useGoals, useRecurring, useTransactions } from '@/hooks/data'
import { defaultAnalysisMonth, generateInsights, type Insight, type InsightKind } from '@/lib/insights'
import { monthsWithData } from '@/lib/calc'
import { formatDate, formatMonth, periodContaining } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'

const GROUPS: { kind: InsightKind; title: string; icon: typeof Info; tone: string }[] = [
  { kind: 'warning', title: 'Needs attention', icon: AlertTriangle, tone: 'text-warning' },
  { kind: 'opportunity', title: 'Ways to save or earn more', icon: Sparkles, tone: 'text-accent' },
  { kind: 'positive', title: 'Going well', icon: CheckCircle2, tone: 'text-positive' },
  { kind: 'info', title: 'Good to know', icon: Info, tone: 'text-muted' },
]

export default function Insights() {
  const txs = useTransactions()
  const recurring = useRecurring()
  const budgets = useBudgets()
  const goals = useGoals()
  const goalContributions = useGoalContributions()
  const cats = useCategories()
  const months = useMemo(() => [...monthsWithData(txs)].sort().reverse(), [txs])
  const [picked, setPicked] = useState<string | null>(null)
  const month = picked ? periodContaining(`${picked}-01`, 'month') : defaultAnalysisMonth(txs)

  const { insights, context } = useMemo(() => generateInsights({
    transactions: txs, recurring, budgets, goals, goalContributions,
    categoryName: cats.name,
    subscriptionCategoryIds: cats.expense.filter((c) => c.id === 'exp-subscriptions' || /subscri/i.test(c.name)).map((c) => c.id),
  }, month), [txs, recurring, budgets, goals, goalContributions, cats, month.start]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <PageHeader
        title="Financial insights"
        description="Patterns found in your own records using fixed rules. Calculated on this device; nothing is sent anywhere and no AI is involved."
        actions={months.length ? (
          <NativeSelect aria-label="Month to analyse" className="w-48" value={picked ?? month.start.slice(0, 7)} onChange={(e) => setPicked(e.target.value)}>
            {months.map((k) => <option key={k} value={k}>{formatMonth(`${k}-01`)}</option>)}
          </NativeSelect>
        ) : null}
      />

      {txs.length === 0 ? (
        <EmptyState icon={Lightbulb} title="Insights need some records first">Add your income and expenses. Comparisons start once you have records in two different months.</EmptyState>
      ) : (
        <>
          <Card className="mb-6">
            <CardBody className="pt-4 text-sm">
              <p>
                Analysing <strong>{formatMonth(context.month.start)}</strong>
                {context.partial ? <> up to {formatDate(context.window.end)} (month in progress)</> : null}
                {context.compare ? <>, compared with {context.compare.label}.</> : <>. There are no records for the previous month, so month-on-month comparisons are skipped.</>}
              </p>
              <p className="mt-1 text-muted">
                {context.monthsOfData} month{context.monthsOfData === 1 ? '' : 's'} of data recorded.
                {context.monthsOfData < 3 ? ' Trend insights need at least three complete months.' : ''}
                {' '}Actual amounts already happened; potential amounts are estimates of what acting would change and can overlap, so don't add them up.
              </p>
            </CardBody>
          </Card>

          {insights.length === 0 ? (
            <EmptyState icon={Lightbulb} title="Nothing stands out for this month">Either spending was steady or there isn't enough history yet for comparisons.</EmptyState>
          ) : (
            <div className="grid gap-8">
              {GROUPS.map((g) => {
                const items = insights.filter((i) => i.kind === g.kind)
                if (!items.length) return null
                return (
                  <section key={g.kind}>
                    <h2 className="mb-3 flex items-center gap-2 text-[15px] font-semibold"><g.icon className={cn('size-4', g.tone)} />{g.title} <span className="font-normal text-muted">({items.length})</span></h2>
                    <div className="grid gap-4 lg:grid-cols-2">{items.map((i) => <InsightCard key={i.id} insight={i} />)}</div>
                  </section>
                )
              })}
            </div>
          )}
        </>
      )}
    </>
  )
}

function InsightCard({ insight: i }: { insight: Insight }) {
  const accent = i.kind === 'warning' ? 'border-l-warning' : i.kind === 'opportunity' ? 'border-l-accent' : i.kind === 'positive' ? 'border-l-positive' : 'border-l-border-strong'
  return (
    <Card className={cn('border-l-4 print-break', accent)}>
      <CardBody className="pt-4">
        <h3 className="font-semibold leading-snug">{i.title}</h3>
        <dl className="mt-3 grid gap-2 text-sm">
          <div><dt className="sr-only">What was identified</dt><dd>{i.what}</dd></div>
          <div><dt className="text-xs font-medium text-muted">Why it matters</dt><dd>{i.why}</dd></div>
          <div><dt className="text-xs font-medium text-muted">What you could do</dt><dd>{i.action}</dd></div>
        </dl>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {i.impact ? (
            <Badge tone={i.impact.basis === 'actual' ? (i.impact.monthly < 0 ? 'negative' : 'positive') : 'accent'}>
              {i.impact.basis === 'actual' ? 'Actual' : 'Potential'}: {formatMoney(Math.abs(i.impact.monthly))}/month · {formatMoney(Math.abs(i.impact.annual))}/year
            </Badge>
          ) : null}
          {i.link ? <a href={i.link.href} className="text-[13px] text-accent underline-offset-4 hover:underline">{i.link.label}</a> : null}
        </div>
        <p className="mt-3 border-t border-border pt-2 text-xs text-muted">Based on: {i.basis}</p>
      </CardBody>
    </Card>
  )
}
