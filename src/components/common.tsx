import * as React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button, Input, Segmented } from './ui'
import { cn } from '@/lib/utils'
import { formatMoney, parseMoney, centsToInput, type Cents } from '@/lib/money'
import { useUI } from '@/lib/store'
import { today, type PeriodType } from '@/lib/dates'

export function PageHeader({ title, description, actions }: { title: string; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight md:text-[28px]">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 no-print">{actions}</div> : null}
    </header>
  )
}

export function EmptyState({ icon: Icon, title, children, action, className }: { icon: React.ComponentType<{ className?: string }>; title: string; children?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center rounded-lg border border-dashed border-border-strong px-6 py-12 text-center', className)}>
      <Icon className="size-6 text-muted" />
      <p className="mt-3 font-medium">{title}</p>
      {children ? <div className="mt-1 max-w-md text-sm text-muted">{children}</div> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}

/** Money with semantic colour. `tone="auto"` colours negatives red, positives green. */
export function Amount({ cents, tone = 'none', signed, compact, className }: { cents: Cents; tone?: 'none' | 'auto' | 'income' | 'expense'; signed?: boolean; compact?: boolean; className?: string }) {
  const color =
    tone === 'income' ? 'text-positive'
    : tone === 'auto' ? (cents < 0 ? 'text-negative' : cents > 0 ? 'text-positive' : '')
    : ''
  const text = tone === 'expense' ? `−${formatMoney(cents, { compact })}` : formatMoney(cents, { compact, signed })
  return <span className={cn('num whitespace-nowrap', color, className)}>{text.replace('-', '−')}</span>
}

export function Stat({ label, value, sub, className }: { label: string; value: React.ReactNode; sub?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0', className)}>
      <p className="text-[13px] text-muted">{label}</p>
      <p className="mt-1 truncate text-xl font-semibold tracking-tight num">{value}</p>
      {sub ? <p className="mt-0.5 text-xs text-muted">{sub}</p> : null}
    </div>
  )
}

export function CategoryDot({ color }: { color: string }) {
  return <span aria-hidden className="inline-block size-2 shrink-0 rounded-full" style={{ background: color }} />
}

/**
 * Money input. Holds raw text while typing; reports parsed cents (or null if invalid) and
 * shows how the value was understood so "1.500" vs "1,50" ambiguity is visible.
 */
export function MoneyInput({ id, value, onChange, required, allowZero, invalid, placeholder = '0.00' }: {
  id?: string
  value: Cents | null
  onChange: (cents: Cents | null) => void
  required?: boolean
  allowZero?: boolean
  invalid?: boolean
  placeholder?: string
}) {
  const [text, setText] = React.useState(value === null ? '' : centsToInput(value))
  const last = React.useRef(value)
  React.useEffect(() => {
    if (value !== last.current) {
      setText(value === null ? '' : centsToInput(value))
      last.current = value
    }
  }, [value])
  const parsed = text.trim() ? parseMoney(text) : null
  const bad = invalid || (text.trim() !== '' && (parsed === null || (!allowZero && parsed === 0)))
  return (
    <div>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">R</span>
        <Input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          className="pl-7 num"
          placeholder={placeholder}
          value={text}
          required={required}
          aria-invalid={bad}
          onChange={(e) => {
            setText(e.target.value)
            const c = e.target.value.trim() ? parseMoney(e.target.value) : null
            last.current = c
            onChange(c)
          }}
          onBlur={() => parsed !== null && setText(centsToInput(parsed))}
        />
      </div>
      {text.trim() && parsed === null ? <p className="mt-1 text-xs text-negative">Enter an amount like 1234.50</p> : null}
    </div>
  )
}

export function PeriodControl() {
  const { period, setPeriodType, shift, resetPeriod } = useUI()
  const isCurrent = period.start <= today() && today() <= period.end
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Segmented<PeriodType>
        label="Period type"
        value={period.type}
        onChange={setPeriodType}
        options={[{ value: 'month', label: 'Month' }, { value: 'quarter', label: 'Quarter' }, { value: 'year', label: 'Year' }]}
      />
      <div className="flex items-center rounded-md border border-border-strong bg-surface">
        <Button variant="ghost" size="icon-sm" aria-label="Previous period" onClick={() => shift(-1)}><ChevronLeft /></Button>
        <span className="min-w-28 text-center text-[13px] font-medium num">{period.label}</span>
        <Button variant="ghost" size="icon-sm" aria-label="Next period" onClick={() => shift(1)}><ChevronRight /></Button>
      </div>
      {!isCurrent ? <Button variant="link" size="sm" onClick={resetPeriod}>Back to today</Button> : null}
    </div>
  )
}

/** Compact definition-list row for detail panels. */
export function Row({ label, children, className }: { label: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-4 py-1.5 text-sm', className)}>
      <span className="text-muted">{label}</span>
      <span className="text-right">{children}</span>
    </div>
  )
}
