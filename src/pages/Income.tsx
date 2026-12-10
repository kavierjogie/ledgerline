import { useMemo } from 'react'
import { Briefcase, Plus } from 'lucide-react'
import { Amount, PageHeader, PeriodControl, Stat } from '@/components/common'
import { Button, Card, CardBody, CardHeader } from '@/components/ui'
import { BarList, MoneyLineChart } from '@/components/charts'
import { TransactionTable, useTransactionDialog } from '@/components/transactions'
import { useCategories, useRecurring, useTransactions } from '@/hooks/data'
import { byCategory, monthlySeries } from '@/lib/calc'
import { formatMonth, lastMonths } from '@/lib/dates'
import { formatPct, pct } from '@/lib/money'
import { monthlyEquivalent } from '@/lib/recurring'
import { useUI } from '@/lib/store'

export default function Income() {
  const period = useUI((s) => s.period)
  const txs = useTransactions()
  const rules = useRecurring()
  const cats = useCategories()
  const d = useTransactionDialog('income', true)

  const incomeTxs = useMemo(() => txs.filter((t) => t.kind === 'income'), [txs])
  const byCat = useMemo(() => byCategory(txs, 'income', period.start, period.end), [txs, period])
  const total = [...byCat.values()].reduce((a, b) => a + b, 0)
  const top = [...byCat].sort((a, b) => b[1] - a[1])[0]
  const topShare = top ? pct(top[1], total) : null
  const series = useMemo(() => monthlySeries(txs, lastMonths(period.end, 12)), [txs, period])
  const expectedMonthly = rules.filter((r) => r.active && r.kind === 'income').reduce((a, r) => a + monthlyEquivalent(r.amountCents, r.frequency), 0)

  return (
    <>
      <PageHeader title="Income" description="Where your money comes from, and how dependent you are on one source." actions={<><PeriodControl /><Button onClick={() => d.add('income')}><Plus />Add income</Button></>} />
      {d.dialog}
      <Card className="mb-6">
        <CardBody className="grid grid-cols-2 gap-6 pt-5 lg:grid-cols-4">
          <Stat label={`Income, ${period.label}`} value={<Amount cents={total} />} />
          <Stat label="Sources (categories)" value={byCat.size} />
          <Stat label="Largest source" value={top ? cats.name(top[0]) : '—'} sub={top ? `${formatPct(topShare, 0)} of income` : undefined} />
          <Stat label="Recurring income" value={<Amount cents={expectedMonthly} />} sub="Expected per month from schedules" />
        </CardBody>
      </Card>

      {top && topShare !== null && topShare >= 85 ? (
        <Card className="mb-6 border-accent/40 bg-accent-soft/40">
          <CardBody className="flex flex-wrap items-center justify-between gap-4 pt-5">
            <div className="flex items-start gap-3">
              <Briefcase className="mt-0.5 size-5 text-accent" />
              <div>
                <p className="font-medium">{formatPct(topShare, 0)} of this period's income comes from {cats.name(top[0])}.</p>
                <p className="text-sm text-muted">A second, smaller income stream reduces the impact if that source changes. Your development skills open several low-cost options.</p>
              </div>
            </div>
            <Button variant="outline" asChild><a href="#/opportunities">Explore income opportunities</a></Button>
          </CardBody>
        </Card>
      ) : null}

      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Income over time" description="Last 12 months" />
          <CardBody><MoneyLineChart label="Income" data={series.map((r) => ({ label: formatMonth(r.period.start, true), value: r.income }))} /></CardBody>
        </Card>
        <Card>
          <CardHeader title="By category" description={period.label} />
          <CardBody><BarList items={[...byCat].map(([id, cents]) => ({ key: id, name: cats.name(id), cents, color: cats.color(id) }))} emptyText="No income in this period." /></CardBody>
        </Card>
      </div>

      <h2 className="mb-3 text-[15px] font-semibold">All income</h2>
      <TransactionTable transactions={incomeTxs} fixedKind="income" onEdit={d.edit} emptyAction={<Button onClick={() => d.add('income')}><Plus />Add income</Button>} />
    </>
  )
}
