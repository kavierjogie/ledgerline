import { addDays, addMonths, endOfMonth, format, parseISO, startOfMonth } from 'date-fns'

/** Calendar dates are 'YYYY-MM-DD' strings in Africa/Johannesburg (UTC+2, no DST). */
export type ISODate = string
export const TIMEZONE = 'Africa/Johannesburg'

const tzFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' })

export function today(now: Date = new Date()): ISODate {
  return tzFmt.format(now) // en-CA gives YYYY-MM-DD
}

export const toISO = (d: Date): ISODate => format(d, 'yyyy-MM-dd')

/** DD/MM/YYYY */
export function formatDate(s: ISODate) {
  return format(parseISO(s), 'dd/MM/yyyy')
}
export function formatTimestamp(iso: string) {
  return new Intl.DateTimeFormat('en-ZA', { timeZone: TIMEZONE, dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
}

export const isValidISODate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && toISO(parseISO(s)) === s

export interface Period { start: ISODate; end: ISODate; label: string }

/** The calendar month containing `date`. */
export function periodContaining(date: ISODate): Period {
  const d = parseISO(date)
  const s = startOfMonth(d)
  return { start: toISO(s), end: toISO(endOfMonth(d)), label: format(s, 'MMMM yyyy') }
}

export const shiftPeriod = (p: Period, by: number): Period => periodContaining(toISO(addMonths(parseISO(p.start), by)))

export const addDaysISO = (d: ISODate, n: number) => toISO(addDays(parseISO(d), n))
export const addMonthsISO = (d: ISODate, n: number) => toISO(addMonths(parseISO(d), n))
