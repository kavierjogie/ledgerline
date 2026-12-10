import { useMemo, useState } from 'react'
import { Download, Printer } from 'lucide-react'
import { PageHeader } from '@/components/common'
import { Button, Card, CardBody, CardHeader, NativeSelect, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui'
import { IncomeExpenseChart, MoneyLineChart } from '@/components/charts'
import {
  useBalanceItems, useBalanceValuations, useCategories, useInvestmentFlows, useInvestments, useInvestmentValuations, useTransactions,
} from '@/hooks/data'
import { byCategory, monthlySeries, netWorthAt, portfolioSummary, totals } from '@/lib/calc'
import { formatDate, formatMonth, lastMonths, monthKey, periodContaining, today } from '@/lib/dates'
import { centsToDecimal, formatMoney, formatPct, pct } from '@/lib/money'
import { toCSV } from '@/lib/csv'
import { downloadText, cn } from '@/lib/utils'

type Cell = { text: string; csv: string | number; align?: 'right'; tone?: 'neg' | 'pos' | 'muted'; bold?: boolean }
interface Report { title: string; subtitle: string; columns: string[]; rows: Cell[][]; footer?: Cell[] }

const money = (c: number, opts: { tone?: boolean; bold?: boolean } = {}): Cell => ({ text: formatMoney(c).replace('-', '−'), csv: centsToDecimal(c), align: 'right', tone: opts.tone ? (c < 0 ? 'neg' : c > 0 ? 'pos' : undefined) : undefined, bold: opts.bold })
const txt = (s: string, bold = false): Cell => ({ text: s, csv: s, bold })
const percent = (p: number | null): Cell => ({ text: formatPct(p), csv: p === null ? '' : p.toFixed(2), align: 'right' })

function ReportView({ report, chart }: { report: Report; chart?: React.ReactNode }) {
  const csv = () => downloadText(
    `ledgerline-${report.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${today()}.csv`,
    toCSV([[report.title, report.subtitle], [], report.columns, ...report.rows.map((r) => r.map((c) => c.csv)), ...(report.footer ? [report.footer.map((c) => c.csv)] : [])]),
    'text/csv',
  )
  return (
    <Card className="print-break">
      <CardHeader title={report.title} description={report.subtitle} action={
        <div className="no-print flex gap-2">
          <Button size="sm" variant="outline" onClick={csv} disabled={!report.rows.length}><Download />CSV</Button>
          <Button size="sm" variant="outline" onClick={() => window.print()}><Printer />Print</Button>
        </div>
      } />
      <CardBody>
        {chart ? <div className="mb-4">{chart}</div> : null}
        {report.rows.length === 0 ? <p className="py-8 text-center text-sm text-muted">No records for this report yet.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border text-xs text-muted">
                <tr>{report.columns.map((c, i) => <th key={c} className={cn('whitespace-nowrap px-2 py-2 font-medium', i === 0 ? 'text-left' : 'text-right')}>{c}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-border">
                {report.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={cn('whitespace-nowrap px-2 py-1.5 num', c.align === 'right' && 'text-right', c.tone === 'neg' && 'text-negative', c.tone === 'pos' && 'text-positive', c.tone === 'muted' && 'text-muted', c.bold && 'font-medium')}>{c.text}</td>)}</tr>)}
              </tbody>
              {report.footer ? (
                <tfoot className="border-t-2 border-border-strong font-medium">
                  <tr>{report.footer.map((c, j) => <td key={j} className={cn('whitespace-nowrap px-2 py-2 num', c.align === 'right' && 'text-right', c.tone === 'neg' && 'text-negative')}>{c.text}</td>)}</tr>
                </tfoot>
              ) : null}
            </table>
          </div>
        )}
      </CardBody>
    </Card>
  )
}

export default function Reports() {
  const txs = useTransactions()
  const cats = useCategories()
  const investments = useInvestments()
  const flows = useInvestmentFlows()
  const vals = useInvestmentValuations()
  const items = useBalanceItems()
  const bv = useBalanceValuations()
  const [monthKeyPicked, setMonthKeyPicked] = useState(monthKey(today()))
  const [span, setSpan] = useState(12)

  const month = periodContaining(`${monthKeyPicked}-01`, 'month')
  const months = useMemo(() => lastMonths(today(), span), [span])
  const monthOptions = useMemo(() => lastMonths(today(), 24).reverse(), [])

  const monthCategoryReport = (kind: 'income' | 'expense'): Report => {
    const m = byCategory(txs, kind, month.start, month.end)
    const total = [...m.values()].reduce((a, b) => a + b, 0)
    const list = txs.filter((t) => t.kind === kind && t.date >= month.start && t.date <= month.end)
    const rows = [...m].sort((a, b) => b[1] - a[1]).map(([id, c]) => [txt(cats.name(id)), { text: String(list.filter((t) => t.categoryId === id).length), csv: list.filter((t) => t.categoryId === id).length, align: 'right' as const }, money(c), percent(pct(c, total))])
    return {
      title: kind === 'income' ? 'Monthly income report' : 'Monthly expense report',
      subtitle: formatMonth(month.start),
      columns: ['Category', 'Transactions', 'Amount', 'Share'],
      rows,
      footer: rows.length ? [txt('Total', true), { text: String(list.length), csv: list.length, align: 'right' }, money(total, { bold: true }), percent(total ? 100 : null)] : undefined,
    }
  }

  const series = useMemo(() => monthlySeries(txs, months), [txs, months])
  const savings: Report = {
    title: 'Savings report', subtitle: `Last ${span} months`,
    columns: ['Month', 'Income', 'Expenses', 'Net savings', 'Savings rate'],
    rows: series.filter((r) => r.count).map((r) => [txt(formatMonth(r.period.start)), money(r.income), money(r.expenses), money(r.net, { tone: true }), percent(r.savingsRate)]),
    footer: (() => {
      const t = totals(txs, months[0]!.start, months[months.length - 1]!.end)
      return [txt('Total', true), money(t.income), money(t.expenses), money(t.net, { tone: true }), percent(t.savingsRate)]
    })(),
  }

  const invIds = investments.map((i) => i.id)
  const p = portfolioSummary(invIds, flows, vals)
  const investmentReport: Report = {
    title: 'Investment performance', subtitle: `As of ${formatDate(today())}. Values are manually entered.`,
    columns: ['Investment', 'Type', 'Contributed', 'Withdrawn', 'Net contributed', 'Current value', 'Valued on', 'Gain / loss', 'Realised', 'Return'],
    rows: investments.map((inv) => {
      const s = p.per.find((x) => x.id === inv.id)!
      return [txt(inv.name + (inv.archived ? ' (archived)' : '')), txt(inv.type), money(s.contributions), money(s.withdrawals), money(s.netContributions), money(s.currentValue), { text: s.valuationDate ? formatDate(s.valuationDate) : '—', csv: s.valuationDate ?? '', align: 'right' }, money(s.totalGain, { tone: true }), money(s.realisedGain, { tone: true }), percent(s.returnPct)]
    }),
    footer: investments.length ? [txt('Portfolio', true), txt(''), money(p.contributions), money(p.withdrawals), money(p.netContributions), money(p.currentValue), txt(''), money(p.totalGain, { tone: true }), money(p.realisedGain, { tone: true }), percent(p.returnPct)] : undefined,
  }

  const catIds = useMemo(() => {
    const s = new Map<string, number>()
    for (const m of months) for (const [id, c] of byCategory(txs, 'expense', m.start, m.end)) s.set(id, (s.get(id) ?? 0) + c)
    return [...s].sort((a, b) => b[1] - a[1]).map(([id]) => id)
  }, [txs, months])
  const catMonths = months.slice(-6)
  const categoryReport: Report = {
    title: 'Category spending', subtitle: `Last ${catMonths.length} months`,
    columns: ['Category', ...catMonths.map((m) => formatMonth(m.start, true)), 'Average'],
    rows: catIds.map((id) => {
      const vals = catMonths.map((m) => byCategory(txs, 'expense', m.start, m.end).get(id) ?? 0)
      return [txt(cats.name(id)), ...vals.map((v) => money(v)), money(Math.round(vals.reduce((a, b) => a + b, 0) / vals.length), { bold: true })]
    }),
  }

  const worthRows = months.map((m) => ({ m, ...netWorthAt(m.end > today() ? today() : m.end, items, bv, investments.filter((i) => !i.archived).map((i) => i.id), vals) }))
  const netWorthReport: Report = {
    title: 'Net worth trend', subtitle: `Month-end values, last ${span} months`,
    columns: ['Month', 'Assets', 'Investments', 'Liabilities', 'Net worth'],
    rows: items.length || investments.length ? worthRows.map((r) => [txt(formatMonth(r.m.start)), money(r.assets), money(r.investments), money(r.liabilities), money(r.netWorth, { tone: true, bold: true })]) : [],
  }

  const monthPicker = (
    <NativeSelect aria-label="Month" className="w-48" value={monthKeyPicked} onChange={(e) => setMonthKeyPicked(e.target.value)}>
      {monthOptions.map((m) => <option key={m.start} value={monthKey(m.start)}>{formatMonth(m.start)}</option>)}
    </NativeSelect>
  )
  const spanPicker = (
    <NativeSelect aria-label="Range" className="w-40" value={span} onChange={(e) => setSpan(Number(e.target.value))}>
      <option value={6}>Last 6 months</option><option value={12}>Last 12 months</option><option value={24}>Last 24 months</option>
    </NativeSelect>
  )

  return (
    <>
      <PageHeader title="Reports" description="Tables built from your records, ready to export as CSV or print." />
      <Tabs defaultValue="income">
        <TabsList className="no-print">
          <TabsTrigger value="income">Income</TabsTrigger>
          <TabsTrigger value="expenses">Expenses</TabsTrigger>
          <TabsTrigger value="savings">Savings</TabsTrigger>
          <TabsTrigger value="investments">Investments</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="networth">Net worth</TabsTrigger>
        </TabsList>
        <TabsContent value="income"><div className="no-print mb-3">{monthPicker}</div><ReportView report={monthCategoryReport('income')} /></TabsContent>
        <TabsContent value="expenses"><div className="no-print mb-3">{monthPicker}</div><ReportView report={monthCategoryReport('expense')} /></TabsContent>
        <TabsContent value="savings"><div className="no-print mb-3">{spanPicker}</div><ReportView report={savings} chart={series.some((r) => r.count) ? <IncomeExpenseChart rows={series} height={220} /> : undefined} /></TabsContent>
        <TabsContent value="investments"><ReportView report={investmentReport} /></TabsContent>
        <TabsContent value="categories"><div className="no-print mb-3">{spanPicker}</div><ReportView report={categoryReport} /></TabsContent>
        <TabsContent value="networth"><div className="no-print mb-3">{spanPicker}</div><ReportView report={netWorthReport} chart={netWorthReport.rows.length ? <MoneyLineChart label="Net worth" data={worthRows.map((r) => ({ label: formatMonth(r.m.start, true), value: r.netWorth }))} /> : undefined} /></TabsContent>
      </Tabs>
    </>
  )
}
