import { useMemo } from 'react'
import { Plus } from 'lucide-react'
import { Amount, PageHeader, Stat } from '@/components/common'
import { Button, Card, CardBody, CardHeader } from '@/components/ui'
import { OccurrenceList, RuleList, useRuleDialog } from '@/components/recurring'
import { useRecurring, useTransactions } from '@/hooks/data'
import { activeRules, byMonthlyDesc, isExpensive, occurrences, recentChanges, summarise } from '@/lib/cashflow'
import { formatDate, periodContaining, today } from '@/lib/dates'
import { formatMoney, formatPct } from '@/lib/money'

export default function Expenses() {
  const rules = useRecurring()
  const txs = useTransactions()
  const d = useRuleDialog('expense')
  const t = today()
  const month = periodContaining(t)

  const s = useMemo(() => summarise(rules), [rules])
  const expenses = useMemo(() => {
    const all = rules.filter((r) => r.kind === 'expense')
    return [...byMonthlyDesc(all.filter((r) => r.active)), ...byMonthlyDesc(all.filter((r) => !r.active))]
  }, [rules])
  const changes = useMemo(() => recentChanges(rules, 'expense', t), [rules, t])
  const thisMonth = useMemo(() => occurrences(rules.filter((r) => r.kind === 'expense'), txs, month.start, month.end), [rules, txs, month.start, month.end])
  const paid = thisMonth.filter((o) => o.confirmation).reduce((a, o) => a + o.rule.amountCents, 0)
  const due = thisMonth.reduce((a, o) => a + o.rule.amountCents, 0)

  return (
    <>
      <PageHeader title="Recurring expenses" description="Your predictable commitments. Add one when you take it on, edit it when the price changes, pause it when it stops." actions={<Button onClick={d.add}><Plus />Add recurring expense</Button>} />
      {d.dialog}

      <Card className="mb-6">
        <CardBody className="grid grid-cols-2 gap-6 pt-5 lg:grid-cols-4">
          <Stat label="Monthly commitments" value={<Amount cents={s.monthlyExpenses} />} sub={`${activeRules(rules, 'expense').length} active`} />
          <Stat label="Annual commitments" value={<Amount cents={s.annualExpenses} />} />
          <Stat label="Essential / non-essential" value={<><Amount cents={s.essentialMonthly} /><span className="text-muted"> / </span><Amount cents={s.nonEssentialMonthly} /></>} sub="per month" />
          <Stat label="Share of income" value={formatPct(s.committedPct)} sub={s.monthlyIncome ? `of ${formatMoney(s.monthlyIncome)} expected income` : 'Add income to compare'} />
        </CardBody>
      </Card>

      {changes.length ? (
        <Card className="mb-6">
          <CardHeader title="Changes in the last 12 months" description="Recorded automatically when you edit an amount." />
          <CardBody className="pt-2">
            <ul className="divide-y divide-border text-sm">
              {changes.map((c) => (
                <li key={c.rule.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
                  <span><span className="font-medium">{c.rule.name}</span> <span className="text-muted">on {formatDate(c.on)}: {formatMoney(c.from)} → {formatMoney(c.to)}</span></span>
                  <span className={`num ${c.monthlyDiff > 0 ? 'text-negative' : 'text-positive'}`}>{c.monthlyDiff > 0 ? '+' : '−'}{formatMoney(Math.abs(c.monthlyDiff))}/month</span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="min-w-0 lg:col-span-3">
          <CardHeader title="Commitments" description="Largest first, at their monthly equivalent. High cost = at least 10% of your income." />
          <CardBody className="px-0 pb-1 pt-2">
            <RuleList rules={expenses} kind="expense" monthlyIncome={s.monthlyIncome} onEdit={d.edit} highlight={(r) => isExpensive(r, s)}
              emptyText={<>No recurring expenses yet. <button className="text-accent underline cursor-pointer" onClick={d.add}>Add rent, internet, insurance or a subscription</button>.</>} />
          </CardBody>
        </Card>
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader title={`Payments in ${month.label}`} description={`${formatMoney(paid)} of ${formatMoney(due)} confirmed as paid`} />
          <CardBody className="pt-1">
            <OccurrenceList items={thisMonth} emptyText="No payments scheduled this month." />
            <p className="mt-2 text-xs text-muted">Expected payments are scheduled, not taken from your bank. Confirming is optional and only marks what has actually gone off.</p>
          </CardBody>
        </Card>
      </div>
    </>
  )
}
