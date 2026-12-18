import * as React from 'react'
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMoney, type Cents } from '@/lib/money'
import { cn } from '@/lib/utils'
import type { Projection } from '@/lib/cashflow'
import { formatDate, type ISODate, type Period } from '@/lib/dates'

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
          {r.value ? <span className="num font-medium">{r.value}</span> : null}
        </p>
      ))}
    </div>
  )
}

/**
 * Step chart of the running position through a month: starts at R0 on the 1st and moves on each
 * scheduled income or payment date.
 */
export function CashFlowChart({ projection, month, today, height = 220 }: { projection: Projection; month: Period; today: ISODate; height?: number }) {
  const t = useTokens()
  const data = React.useMemo(() => {
    const days = Number(month.end.slice(8))
    let i = 0, pos = 0
    return Array.from({ length: days }, (_, k) => {
      const date = `${month.start.slice(0, 8)}${String(k + 1).padStart(2, '0')}`
      const items: string[] = []
      while (i < projection.rows.length && projection.rows[i]!.date === date) {
        const r = projection.rows[i++]!
        pos = r.running
        items.push(`${r.rule.name} ${r.signed > 0 ? '+' : '−'}${formatMoney(Math.abs(r.signed))}`)
      }
      return { day: k + 1, date, position: pos, items }
    })
  }, [projection, month])
  const todayDay = today >= month.start && today <= month.end ? Number(today.slice(8)) : null
  return (
    <div style={{ height }} role="img" aria-label={`Step chart of your projected position through ${month.label}, ending at ${formatMoney(projection.net)}`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={t.grid} />
          <XAxis dataKey="day" tickLine={false} axisLine={{ stroke: t.border }} tick={{ fill: t.muted, fontSize: 12 }} interval="preserveStartEnd" minTickGap={16} />
          <YAxis tickFormatter={(v: number) => axisMoney(v)} width={64} tickLine={false} axisLine={false} tick={{ fill: t.muted, fontSize: 12 }} />
          <ReferenceLine y={0} stroke={t.muted} strokeDasharray="3 3" />
          {todayDay ? <ReferenceLine x={todayDay} stroke={t.accent} strokeDasharray="2 3" label={{ value: 'Today', position: 'insideTopLeft', fill: t.muted, fontSize: 11 }} /> : null}
          <Tooltip
            cursor={{ stroke: t.muted }}
            content={({ active, payload }) => {
              const p = payload?.[0]?.payload as (typeof data)[number] | undefined
              if (!active || !p) return null
              return <TooltipBox title={formatDate(p.date)} rows={[{ label: 'Position', value: formatMoney(p.position), color: t.accent }, ...p.items.map((x) => ({ label: x, value: '' }))]} />
            }}
          />
          <Area type="stepAfter" dataKey="position" stroke={t.accent} strokeWidth={2} fill={t.accent} fillOpacity={0.12} isAnimationActive={false} />
        </AreaChart>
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
    <ul className="grid grid-cols-1 gap-3">
      {top.map((i) => (
        <li key={i.key} className="grid grid-cols-1 gap-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              {i.color ? <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: i.color }} /> : null}
              <span className="truncate">{i.name}</span>
              {i.note}
            </span>
            <span className="flex flex-wrap items-baseline gap-x-2">
              {extra?.(i.key)}
              <span className="num font-medium">{formatMoney(i.cents)}</span>
              <span className="num min-w-11 text-right text-xs text-muted">{sum > 0 ? `${Math.round((i.cents / sum) * 100)}%` : ''}</span>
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
