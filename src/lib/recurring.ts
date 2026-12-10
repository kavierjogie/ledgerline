import { addMonths, addWeeks, differenceInCalendarDays, parseISO } from 'date-fns'
import { toISO, type ISODate } from './dates'
import type { Cents } from './money'

export const FREQUENCIES = ['weekly', 'fortnightly', 'monthly', 'quarterly', 'yearly'] as const
export type Frequency = (typeof FREQUENCIES)[number]

export const FREQUENCY_LABEL: Record<Frequency, string> = {
  weekly: 'Weekly', fortnightly: 'Fortnightly', monthly: 'Monthly', quarterly: 'Quarterly', yearly: 'Annually',
}

/** Payments per year. 52 weeks is the standard convention; date-based projections use real dates. */
export const PER_YEAR: Record<Frequency, number> = { weekly: 52, fortnightly: 26, monthly: 12, quarterly: 4, yearly: 1 }

/** Longest possible gap between occurrences, used to skip ahead without overshooting. */
const MAX_GAP_DAYS: Record<Frequency, number> = { weekly: 7, fortnightly: 14, monthly: 31, quarterly: 92, yearly: 366 }

/**
 * Date of occurrence n (0 = start). Always computed from the start date, so a schedule starting on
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

/** First occurrence on or after `from`. */
export function firstOccurrenceFrom(start: ISODate, freq: Frequency, from: ISODate): { index: number; date: ISODate } {
  if (start >= from) return { index: 0, date: start }
  let n = Math.max(0, Math.floor(differenceInCalendarDays(parseISO(from), parseISO(start)) / MAX_GAP_DAYS[freq]))
  let date = occurrenceDate(start, freq, n)
  while (date < from) date = occurrenceDate(start, freq, ++n)
  return { index: n, date }
}

/** Occurrence dates between `from` and `to` (inclusive). Capped to avoid runaway loops. */
export function occurrencesBetween(start: ISODate, freq: Frequency, from: ISODate, to: ISODate, cap = 400): ISODate[] {
  const out: ISODate[] = []
  let { index, date } = firstOccurrenceFrom(start, freq, from)
  while (date <= to && out.length < cap) {
    out.push(date)
    date = occurrenceDate(start, freq, ++index)
  }
  return out
}

/** Exact yearly total in cents (integer). */
export const annualAmount = (amount: Cents, freq: Frequency): Cents => amount * PER_YEAR[freq]

/** Amount normalised to a monthly figure: yearly total ÷ 12, rounded to the cent. */
export const monthlyEquivalent = (amount: Cents, freq: Frequency): Cents => Math.round(annualAmount(amount, freq) / 12)
