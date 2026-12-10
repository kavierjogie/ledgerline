import { addMonths, addWeeks, parseISO } from 'date-fns'
import { toISO, type ISODate } from './dates'
import type { Cents } from './money'

export const FREQUENCIES = ['weekly', 'fortnightly', 'monthly', 'quarterly', 'yearly'] as const
export type Frequency = (typeof FREQUENCIES)[number]

export const FREQUENCY_LABEL: Record<Frequency, string> = {
  weekly: 'Weekly', fortnightly: 'Every 2 weeks', monthly: 'Monthly', quarterly: 'Quarterly', yearly: 'Yearly',
}

/**
 * Date of occurrence n (0 = start). Always computed from the start date, so a rule starting on
 * the 31st lands on the last day of short months and returns to the 31st afterwards.
 */
export function occurrenceDate(start: ISODate, freq: Frequency, n: number): ISODate {
  const d = parseISO(start)
  switch (freq) {
    case 'weekly': return toISO(addWeeks(d, n))
    case 'fortnightly': return toISO(addWeeks(d, 2 * n))
    case 'monthly': return toISO(addMonths(d, n))
    case 'quarterly': return toISO(addMonths(d, 3 * n))
    case 'yearly': return toISO(addMonths(d, 12 * n))
  }
}

/** Occurrence indices (from `fromIndex`) with dates ≤ `until`. Capped to avoid runaway loops. */
export function occurrencesUntil(start: ISODate, freq: Frequency, fromIndex: number, until: ISODate, cap = 500) {
  const out: { index: number; date: ISODate }[] = []
  for (let n = fromIndex; out.length < cap; n++) {
    const date = occurrenceDate(start, freq, n)
    if (date > until) break
    out.push({ index: n, date })
  }
  return out
}

/** Amount normalised to a monthly figure (rounded to the cent). */
export function monthlyEquivalent(amount: Cents, freq: Frequency): Cents {
  switch (freq) {
    case 'weekly': return Math.round((amount * 52) / 12)
    case 'fortnightly': return Math.round((amount * 26) / 12)
    case 'monthly': return amount
    case 'quarterly': return Math.round(amount / 3)
    case 'yearly': return Math.round(amount / 12)
  }
}
