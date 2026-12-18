import { useMemo } from 'react'
import { Briefcase, Plus } from 'lucide-react'
import { Amount, PageHeader, Stat } from '@/components/common'
import { Button, Card, CardBody, CardHeader } from '@/components/ui'
import { EntryList, RuleList, useEntryDialog, useRuleDialog } from '@/components/recurring'
import { useOpportunities, useRecurring, useTransactions } from '@/hooks/data'
import { additionalIncomeBetween, incomeBreakdown, isAdditionalIncome, nextDate, summarise, twelveMonthsFrom } from '@/lib/cashflow'
import { today } from '@/lib/dates'
import { formatMoney, formatPct } from '@/lib/money'

export default function Income() {
  const rules = useRecurring()
  const txs = useTransactions()
  const opps = useOpportunities()
  const sources = useRuleDialog('income')
  const entries = useEntryDialog()
  const t = today()

  const income = useMemo(() => rules.filter((r) => r.kind === 'income').sort((a, b) => Number(b.active) - Number(a.active) || nextDate(a, t).localeCompare(nextDate(b, t))), [rules, t])
  const s = useMemo(() => summarise(rules), [rules])
  const shares = useMemo(() => incomeBreakdown(rules, txs, t), [rules, txs, t])
  const extra = useMemo(() => txs.filter(isAdditionalIncome), [txs])
  const extra12 = additionalIncomeBetween(txs, twelveMonthsFrom(t), t)
  const top = shares[0]

  return (
    <>
      <PageHeader title="Income" description="Your regular income sources, plus occasional extra income when it happens. Update an amount when it changes; nothing else needs maintaining." actions={<Button onClick={sources.add}><Plus />Add income source</Button>} />
      {sources.dialog}
      {entries.dialog}

      <Card className="mb-6">
        <CardBody className="grid grid-cols-2 gap-6 pt-5 lg:grid-cols-4">
          <Stat label="Expected monthly income" value={<Amount cents={s.monthlyIncome} />} sub="From active income sources" />
          <Stat label="Expected annual income" value={<Amount cents={s.annualIncome} />} />
          <Stat label="Largest source" value={top ? formatPct(top.share, 0) : '—'} sub={top ? `of income comes from ${top.name}` : 'No income yet'} />
          <Stat label="Additional income" value={<Amount cents={extra12} />} sub="Recorded in the last 12 months" />
        </CardBody>
      </Card>

      {top && top.share !== null && top.share >= 80 && s.monthlyIncome > 0 ? (
        <Card className="mb-6 border-accent/40 bg-accent-soft/40">
          <CardBody className="flex flex-wrap items-center justify-between gap-4 pt-5">
            <div className="flex items-start gap-3">
              <Briefcase className="mt-0.5 size-5 text-accent" />
              <div>
                <p className="font-medium">You depend on {top.name} for {formatPct(top.share, 0)} of your income.</p>
                <p className="text-sm text-muted">A small second stream that uses your development skills would reduce the impact if it changes.</p>
              </div>
            </div>
            <Button variant="outline" asChild><a href="#/opportunities">See income opportunities</a></Button>
          </CardBody>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="min-w-0 lg:col-span-3">
          <CardHeader title="Income sources" description="Projected automatically from each next payment date and frequency." />
          <CardBody className="px-0 pb-1 pt-2">
            <RuleList rules={income} kind="income" monthlyIncome={s.monthlyIncome} onEdit={sources.edit}
              emptyText={<>No income sources yet. <button className="text-accent underline cursor-pointer" onClick={sources.add}>Add your salary</button> to get started.</>} />
          </CardBody>
        </Card>

        <div className="grid min-w-0 grid-cols-1 content-start gap-6 lg:col-span-2">
          <Card>
            <CardHeader title="Breakdown" description="Share of monthly income by source" />
            <CardBody>
              {shares.length ? (
                <ul className="grid gap-2 text-sm">
                  {shares.map((x) => (
                    <li key={x.id} className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="min-w-0">{x.name}</span>
                      <span className="num shrink-0"><span className="font-medium">{formatMoney(x.monthly)}</span><span className="ml-2 inline-block w-10 text-right text-xs text-muted">{formatPct(x.share, 0)}</span></span>
                    </li>
                  ))}
                </ul>
              ) : <p className="py-4 text-center text-sm text-muted">No income yet.</p>}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Additional income" description="Occasional payments, such as a freelance job. Not part of expected income." action={<Button size="sm" variant="outline" onClick={() => entries.add('income')}><Plus />Record</Button>} />
            <CardBody className="pt-1">
              <EntryList entries={extra.slice(0, 12)} onEdit={entries.edit} opportunityName={(id) => opps.find((o) => o.id === id)?.name} emptyText="Nothing recorded. Add a payment only when one comes in." />
              {extra.length > 12 ? <p className="pt-2 text-xs text-muted">Showing the latest 12 of {extra.length}.</p> : null}
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  )
}
