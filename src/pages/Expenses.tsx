import { useMemo } from 'react'
import { ArrowDownRight, ArrowUpRight, Plus } from 'lucide-react'
import { Amount, CategoryDot, PageHeader, PeriodControl, Stat } from '@/components/common'
import { Button, Card, CardBody, CardHeader } from '@/components/ui'
import { BarList } from '@/components/charts'
import { TransactionTable, useTransactionDialog } from '@/components/transactions'
import { useCategories, useRecurring, useTransactions } from '@/hooks/data'
import { byCategory, totals } from '@/lib/calc'
import { shiftPeriod, today } from '@/lib/dates'
import { formatMoney, formatPct, pct } from '@/lib/money'
import { monthlyEquivalent } from '@/lib/recurring'
import { useUI } from '@/lib/store'
import { cn } from '@/lib/utils'

export default function Expenses() {
  const period = useUI((s) => s.period)
  const prev = shiftPeriod(period, -1)
  const txs = useTransactions()
  const rules = useRecurring()
  const cats = useCategories()
  const d = useTransactionDialog('expense', true)

  const expenseTxs = useMemo(() => txs.filter((t) => t.kind === 'expense'), [txs])
  const t = useMemo(() => totals(txs, period.start, period.end), [txs, period])
  const tPrev = useMemo(() => totals(txs, prev.start, prev.end), [txs, prev.start, prev.end])
  const now = useMemo(() => byCategory(txs, 'expense', period.start, period.end), [txs, period])
  const before = useMemo(() => byCategory(txs, 'expense', prev.start, prev.end), [txs, prev.start, prev.end])
  const hasPrev = tPrev.count > 0
  const committed = rules.filter((r) => r.active && r.kind === 'expense').reduce((a, r) => a + monthlyEquivalent(r.amountCents, r.frequency), 0)

  const comparison = useMemo(() => {
    const ids = new Set([...now.keys(), ...before.keys()])
    return [...ids].map((id) => {
      const a = now.get(id) ?? 0, b = before.get(id) ?? 0
      return { id, now: a, before: b, diff: a - b, change: pct(a - b, b) }
    }).sort((x, y) => y.diff - x.diff)
  }, [now, before])

  return (
    <>
      <PageHeader title="Expenses" description="What you spend, on what, and how it compares with the previous period." actions={<><PeriodControl /><Button onClick={() => d.add('expense')}><Plus />Add expense</Button></>} />
      {d.dialog}
      <Card className="mb-6">
        <CardBody className="grid grid-cols-2 gap-6 pt-5 lg:grid-cols-4">
          <Stat label={`Spent, ${period.label}`} value={<Amount cents={t.expenses} />}
            sub={hasPrev ? <>{t.expenses >= tPrev.expenses ? 'Up' : 'Down'} {formatMoney(Math.abs(t.expenses - tPrev.expenses))} vs {prev.label}</> : `No records for ${prev.label} to compare`} />
          <Stat label="Essential" value={<Amount cents={t.essential} />} sub={t.expenses ? `${formatPct(pct(t.essential, t.expenses), 0)} of spending` : undefined} />
          <Stat label="Non-essential" value={<Amount cents={t.nonEssential} />} sub={t.income ? `${formatPct(pct(t.nonEssential, t.income), 0)} of income` : undefined} />
          <Stat label="Recurring commitments" value={<Amount cents={committed} />} sub="Per month, from schedules" />
        </CardBody>
      </Card>

      <div className="mb-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader title="By category" description={period.label} />
          <CardBody><BarList items={[...now].map(([id, cents]) => ({ key: id, name: cats.name(id), cents, color: cats.color(id) }))} emptyText="No expenses in this period." /></CardBody>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader title={`Compared with ${prev.label}`} description={hasPrev ? 'Largest increases first' : undefined} />
          <CardBody>
            {!hasPrev ? (
              <p className="py-6 text-center text-sm text-muted">There are no records for {prev.label}, so there's nothing to compare against yet.</p>
            ) : comparison.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">No expenses in either period.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-muted">
                    <tr><th className="pb-2 font-medium">Category</th><th className="pb-2 text-right font-medium">{prev.label}</th><th className="pb-2 text-right font-medium">{period.label}</th><th className="pb-2 text-right font-medium">Change</th></tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {comparison.map((r) => {
                      const flagged = r.diff > 0 && (r.change === null || r.change >= 15) && r.diff >= 10000
                      return (
                        <tr key={r.id} className={cn(flagged && 'bg-warning-soft/50')}>
                          <td className="py-2"><span className="inline-flex items-center gap-2"><CategoryDot color={cats.color(r.id)} />{cats.name(r.id)}</span></td>
                          <td className="py-2 text-right"><Amount cents={r.before} className="text-muted" /></td>
                          <td className="py-2 text-right"><Amount cents={r.now} /></td>
                          <td className={cn('py-2 text-right num', r.diff > 0 ? 'text-negative' : r.diff < 0 ? 'text-positive' : 'text-muted')}>
                            <span className="inline-flex items-center gap-1">
                              {r.diff > 0 ? <ArrowUpRight className="size-3.5" /> : r.diff < 0 ? <ArrowDownRight className="size-3.5" /> : null}
                              {r.change === null ? (r.diff ? 'new' : '—') : formatPct(r.change, 0)}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                <p className="mt-3 text-xs text-muted">Highlighted rows rose by at least 15% and R100.{period.type === 'month' && period.end >= today() ? ' This month is still in progress, so totals may still grow.' : ''}</p>
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      <h2 className="mb-3 text-[15px] font-semibold">All expenses</h2>
      <TransactionTable transactions={expenseTxs} fixedKind="expense" onEdit={d.edit} emptyAction={<Button onClick={() => d.add('expense')}><Plus />Add expense</Button>} />
    </>
  )
}
