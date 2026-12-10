import * as React from 'react'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMoney, formatPct, type Cents } from '@/lib/money'
import { cn } from '@/lib/utils'
import type { MonthRow } from '@/lib/calc'
import { formatMonth } from '@/lib/dates'

/** Resolve CSS chart tokens (SVG attributes can't use var()). Re-reads when the theme class changes. */
function useTokens() {
  const read = () => {
    const cs = getComputedStyle(document.documentElement)
    const v = (n: string) => cs.getPropertyValue(n).trim()
    return { income: v('--chart-income'), expense: v('--chart-expense'), net: v('--chart-net'), grid: v('--chart-grid'), muted: v('--muted'), surface: v('--surface'), border: v('--border'), fg: v('--foreground'), accent: v('--accent') }
  }
  const [t, setT] = React.useState(read)
  React.useEffect(() => {
    const mo = new MutationObserver(() => setT(read()))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => mo.disconnect()
  }, [])
  return t
}

const axisMoney = (v: number) => formatMoney(v, { compact: true })

function TooltipBox({ title, rows }: { title: string; rows: { label: string; value: string; color?: string }[] }) {
  return (
    <div className="rounded-md border border-border bg-surface px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-muted">{r.color ? <span className="size-2 rounded-sm" style={{ background: r.color }} /> : null}{r.label}</span>
          <span className="num font-medium">{r.value}</span>
        </p>
      ))}
    </div>
  )
}

interface ChartRow { label: string; income: number; expenses: number; net: number; rate: number | null }
const toRows = (rows: MonthRow[]): ChartRow[] => rows.map((r) => ({ label: formatMonth(r.period.start, true), income: r.income, expenses: r.expenses, net: r.net, rate: r.savingsRate }))

export function IncomeExpenseChart({ rows, height = 260 }: { rows: MonthRow[]; height?: number }) {
  const t = useTokens()
  const data = toRows(rows)
  return (
    <div style={{ height }} role="img" aria-label="Bar chart of income and expenses per month">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={2} barCategoryGap="28%" margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={t.grid} />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: t.border }} tick={{ fill: t.muted, fontSize: 12 }} />
          <YAxis tickFormatter={(v: number) => axisMoney(v)} width={64} tickLine={false} axisLine={false} tick={{ fill: t.muted, fontSize: 12 }} />
          <Tooltip
            cursor={{ fill: t.grid, opacity: 0.5 }}
            content={({ active, payload }) => {
              const p = payload?.[0]?.payload as ChartRow | undefined
              if (!active || !p) return null
              return <TooltipBox title={p.label} rows={[
                { label: 'Income', value: formatMoney(p.income), color: t.income },
                { label: 'Expenses', value: formatMoney(p.expenses), color: t.expense },
                { label: 'Net savings', value: formatMoney(p.net) },
              ]} />
            }}
          />
          <Legend itemSorter={null} iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, color: t.muted, paddingTop: 4 }} />
          <Bar dataKey="income" name="Income" fill={t.income} radius={[4, 4, 0, 0]} maxBarSize={28} />
          <Bar dataKey="expenses" name="Expenses" fill={t.expense} radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function SavingsTrendChart({ rows, height = 220 }: { rows: MonthRow[]; height?: number }) {
  const t = useTokens()
  const data = toRows(rows)
  return (
    <div style={{ height }} role="img" aria-label="Line chart of net savings per month">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={t.grid} />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: t.border }} tick={{ fill: t.muted, fontSize: 12 }} />
          <YAxis tickFormatter={(v: number) => axisMoney(v)} width={64} tickLine={false} axisLine={false} tick={{ fill: t.muted, fontSize: 12 }} />
          <ReferenceLine y={0} stroke={t.muted} strokeDasharray="3 3" />
          <Tooltip
            cursor={{ stroke: t.muted }}
            content={({ active, payload }) => {
              const p = payload?.[0]?.payload as ChartRow | undefined
              if (!active || !p) return null
              return <TooltipBox title={p.label} rows={[{ label: 'Net savings', value: formatMoney(p.net), color: t.net }, { label: 'Savings rate', value: formatPct(p.rate) }]} />
            }}
          />
          <Line type="linear" dataKey="net" name="Net savings" stroke={t.net} strokeWidth={2} dot={{ r: 4, fill: t.net, stroke: t.surface, strokeWidth: 2 }} activeDot={{ r: 5 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Generic single-series money line (net worth, portfolio value). */
export function MoneyLineChart({ data, label, height = 240 }: { data: { label: string; value: Cents }[]; label: string; height?: number }) {
  const t = useTokens()
  return (
    <div style={{ height }} role="img" aria-label={`Line chart of ${label}`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={t.grid} />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: t.border }} tick={{ fill: t.muted, fontSize: 12 }} />
          <YAxis tickFormatter={(v: number) => axisMoney(v)} width={64} tickLine={false} axisLine={false} tick={{ fill: t.muted, fontSize: 12 }} />
          <ReferenceLine y={0} stroke={t.muted} strokeDasharray="3 3" />
          <Tooltip cursor={{ stroke: t.muted }} content={({ active, payload }) => {
            const p = payload?.[0]?.payload as { label: string; value: number } | undefined
            return active && p ? <TooltipBox title={p.label} rows={[{ label, value: formatMoney(p.value) }]} /> : null
          }} />
          <Line type="linear" dataKey="value" stroke={t.accent} strokeWidth={2} dot={{ r: 4, fill: t.accent, stroke: t.surface, strokeWidth: 2 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Horizontal labelled bars in HTML: names and values are direct labels, so colour is never the only cue. */
export function BarList({ items, total, max = 8, emptyText = 'No data for this period.', extra }: {
  items: { key: string; name: string; cents: Cents; color?: string; note?: React.ReactNode }[]
  total?: Cents
  max?: number
  emptyText?: string
  extra?: (key: string) => React.ReactNode
}) {
  if (items.length === 0) return <p className="py-6 text-center text-sm text-muted">{emptyText}</p>
  const sorted = [...items].sort((a, b) => b.cents - a.cents)
  const top = sorted.slice(0, max)
  const rest = sorted.slice(max)
  if (rest.length) top.push({ key: '__other', name: `${rest.length} more`, cents: rest.reduce((a, r) => a + r.cents, 0) })
  const peak = Math.max(...top.map((i) => i.cents), 1)
  const sum = total ?? sorted.reduce((a, i) => a + i.cents, 0)
  return (
    <ul className="grid gap-3">
      {top.map((i) => (
        <li key={i.key} className="grid gap-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              {i.color ? <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: i.color }} /> : null}
              <span className="truncate">{i.name}</span>
              {i.note}
            </span>
            <span className="flex shrink-0 items-baseline gap-2">
              {extra?.(i.key)}
              <span className="num font-medium">{formatMoney(i.cents)}</span>
              <span className="num w-11 text-right text-xs text-muted">{sum > 0 ? `${Math.round((i.cents / sum) * 100)}%` : ''}</span>
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-surface-2">
            <div className={cn('h-full rounded-full bg-accent')} style={{ width: `${(i.cents / peak) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
