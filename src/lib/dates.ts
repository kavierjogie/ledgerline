import {
  addDays, addMonths, addQuarters, addYears, differenceInCalendarMonths, endOfMonth, endOfQuarter,
  endOfYear, format, parseISO, startOfMonth, startOfQuarter, startOfYear,
} from 'date-fns'

/** Calendar dates are 'YYYY-MM-DD' strings in Africa/Johannesburg (UTC+2, no DST). */
export type ISODate = string
export const TIMEZONE = 'Africa/Johannesburg'

const tzFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' })

export function today(now: Date = new Date()): ISODate {
  return tzFmt.format(now) // en-CA gives YYYY-MM-DD
}

export const toISO = (d: Date): ISODate => format(d, 'yyyy-MM-dd')
export const fromISO = (s: ISODate): Date => parseISO(s)

/** DD/MM/YYYY */
export function formatDate(s: ISODate) {
  return format(parseISO(s), 'dd/MM/yyyy')
}
export function formatMonth(s: ISODate, short = false) {
  return format(parseISO(s), short ? 'MMM yy' : 'MMMM yyyy')
}
export function formatTimestamp(iso: string) {
  return new Intl.DateTimeFormat('en-ZA', { timeZone: TIMEZONE, dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
}

export const isValidISODate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && toISO(parseISO(s)) === s

export type PeriodType = 'month' | 'quarter' | 'year'
export interface Period { type: PeriodType; start: ISODate; end: ISODate; label: string }

export function periodContaining(date: ISODate, type: PeriodType): Period {
  const d = parseISO(date)
  const [s, e] =
    type === 'month' ? [startOfMonth(d), endOfMonth(d)]
    : type === 'quarter' ? [startOfQuarter(d), endOfQuarter(d)]
    : [startOfYear(d), endOfYear(d)]
  const label =
    type === 'month' ? format(s, 'MMMM yyyy')
    : type === 'quarter' ? `Q${Math.floor(s.getMonth() / 3) + 1} ${s.getFullYear()}`
    : String(s.getFullYear())
  return { type, start: toISO(s), end: toISO(e), label }
}

export function shiftPeriod(p: Period, by: number): Period {
  const d = parseISO(p.start)
  const n = p.type === 'month' ? addMonths(d, by) : p.type === 'quarter' ? addQuarters(d, by) : addYears(d, by)
  return periodContaining(toISO(n), p.type)
}

/** Number of calendar months a period spans (1, 3 or 12). */
export const periodMonths = (p: Period) => (p.type === 'month' ? 1 : p.type === 'quarter' ? 3 : 12)

export const inRange = (d: ISODate, start: ISODate, end: ISODate) => d >= start && d <= end

/** 'YYYY-MM' key */
export const monthKey = (d: ISODate) => d.slice(0, 7)

/** The last `count` month periods ending with the month containing `endDate` (oldest first). */
export function lastMonths(endDate: ISODate, count: number): Period[] {
  const out: Period[] = []
  for (let i = count - 1; i >= 0; i--) out.push(periodContaining(toISO(addMonths(parseISO(endDate), -i)), 'month'))
  return out
}

/** Calendar months from `from` to `to`, minimum 1 (a target this month still gets one month). */
export function monthsUntil(from: ISODate, to: ISODate) {
  return Math.max(1, differenceInCalendarMonths(parseISO(to), parseISO(from)))
}

export const addDaysISO = (d: ISODate, n: number) => toISO(addDays(parseISO(d), n))
export const addMonthsISO = (d: ISODate, n: number) => toISO(addMonths(parseISO(d), n))
