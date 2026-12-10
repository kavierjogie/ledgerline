import type { RecurringRule, Transaction } from '@/db/schema'
import { addDaysISO, addMonthsISO, type ISODate, type Period } from './dates'
import { pct, type Cents } from './money'
import { annualAmount, firstOccurrenceFrom, monthlyEquivalent, occurrencesBetween } from './recurring'

/**
 * Pure cash-flow calculations. Integer cents in, integer cents out.
 * Projections come only from active recurring schedules. Confirmations mark an occurrence as
 * paid/received but never add to any total, so nothing is counted twice.
 */

type Kind = RecurringRule['kind']

export const activeRules = (rules: readonly RecurringRule[], kind: Kind) => rules.filter((r) => r.active && r.kind === kind)
const annualOf = (rules: readonly RecurringRule[]) => rules.reduce((s, r) => s + annualAmount(r.amountCents, r.frequency), 0)

export interface Summary {
  monthlyIncome: Cents
  annualIncome: Cents
  monthlyExpenses: Cents
  annualExpenses: Cents
  /** Expected monthly income − recurring expenses. Not a bank balance. */
  remaining: Cents
  /** Recurring expenses as a % of expected income; null when there is no income. */
  committedPct: number | null
  essentialMonthly: Cents
  nonEssentialMonthly: Cents
  /** Remaining − the user's own everyday-spending estimate; null until that estimate is set. */
  savingsCapacity: Cents | null
}

/** Monthly totals are the exact yearly total ÷ 12, so rounding never accumulates per item. */
export function summarise(rules: readonly RecurringRule[], everydaySpending: Cents | null = null): Summary {
  const income = activeRules(rules, 'income')
  const expenses = activeRules(rules, 'expense')
  const annualIncome = annualOf(income)
  const annualExpenses = annualOf(expenses)
  const monthlyIncome = Math.round(annualIncome / 12)
  const monthlyExpenses = Math.round(annualExpenses / 12)
  const essentialMonthly = Math.round(annualOf(expenses.filter((r) => r.essential)) / 12)
  const remaining = monthlyIncome - monthlyExpenses
  return {
    monthlyIncome, annualIncome, monthlyExpenses, annualExpenses, remaining,
    committedPct: pct(monthlyExpenses, monthlyIncome),
    essentialMonthly,
    nonEssentialMonthly: monthlyExpenses - essentialMonthly,
    savingsCapacity: everydaySpending === null ? null : remaining - everydaySpending,
  }
}

// ── Transactions ────────────────────────────────────────────────────────────────────────────

/** Occasional income recorded by the user (not a confirmation of a schedule). */
export const isAdditionalIncome = (t: Transaction) => t.kind === 'income' && !t.recurringId

/** Records from the removed day-to-day tracking features. Kept, but not used in any calculation. */
export const isLegacyTransaction = (t: Transaction) =>
  t.kind === 'transfer' || (t.recurringId ? !t.occurrence : t.kind === 'expense' && !t.opportunityId)

/** Start of the rolling 12-month window ending today (inclusive). */
export const twelveMonthsFrom = (today: ISODate) => addDaysISO(addMonthsISO(today, -12), 1)

export function additionalIncomeBetween(txs: readonly Transaction[], from: ISODate, to: ISODate): Cents {
  return txs.reduce((s, t) => (isAdditionalIncome(t) && t.date >= from && t.date <= to ? s + t.amountCents : s), 0)
}

// ── Income breakdown ────────────────────────────────────────────────────────────────────────

export interface IncomeShare { id: string; name: string; monthly: Cents; share: number | null; additional: boolean }

/**
 * Monthly income by source, largest first. Additional income appears as one row: its last
 * 12 months divided by 12, so a single large payment doesn't look like a regular income.
 */
export function incomeBreakdown(rules: readonly RecurringRule[], txs: readonly Transaction[], today: ISODate): IncomeShare[] {
  const rows = activeRules(rules, 'income').map((r) => ({ id: r.id, name: r.name, monthly: monthlyEquivalent(r.amountCents, r.frequency), additional: false }))
  const extra = additionalIncomeBetween(txs, twelveMonthsFrom(today), today)
  if (extra > 0) rows.push({ id: '__additional', name: 'Additional income (12-month average)', monthly: Math.round(extra / 12), additional: true })
  const total = rows.reduce((s, r) => s + r.monthly, 0)
  return rows.map((r) => ({ ...r, share: pct(r.monthly, total) })).sort((a, b) => b.monthly - a.monthly)
}

// ── Schedules ───────────────────────────────────────────────────────────────────────────────

export interface Occurrence { rule: RecurringRule; date: ISODate; confirmation?: Transaction }

const key = (ruleId: string, date: ISODate) => `${ruleId}|${date}`

/** Every scheduled payment of active rules in [from, to], with its confirmation if there is one. */
export function occurrences(rules: readonly RecurringRule[], txs: readonly Transaction[], from: ISODate, to: ISODate): Occurrence[] {
  const confirmed = new Map(txs.filter((t) => t.recurringId && t.occurrence).map((t) => [key(t.recurringId!, t.occurrence!), t]))
  return rules
    .filter((r) => r.active)
    .flatMap((rule) => occurrencesBetween(rule.startDate, rule.frequency, from, to).map((date) => ({ rule, date, confirmation: confirmed.get(key(rule.id, date)) })))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.rule.kind === b.rule.kind ? b.rule.amountCents - a.rule.amountCents : a.rule.kind === 'income' ? -1 : 1))
}

/** Next scheduled date of a rule on or after `from`. */
export const nextDate = (r: RecurringRule, from: ISODate) => firstOccurrenceFrom(r.startDate, r.frequency, from).date

/** The next expected income (earliest date, largest amount on ties). */
export function nextIncome(rules: readonly RecurringRule[], today: ISODate) {
  return activeRules(rules, 'income')
    .map((rule) => ({ rule, date: nextDate(rule, today) }))
    .sort((a, b) => a.date.localeCompare(b.date) || b.rule.amountCents - a.rule.amountCents)[0]
}

// ── Month projection ────────────────────────────────────────────────────────────────────────

export interface ProjectionRow extends Occurrence { signed: Cents; running: Cents }
export interface Projection { rows: ProjectionRow[]; income: Cents; expenses: Cents; net: Cents; lowest: { amount: Cents; date: ISODate } }

/**
 * How scheduled income and payments move your position through a month, starting from zero on the
 * 1st. Uses real dates, so a weekly payment counts four or five times depending on the month.
 */
export function monthProjection(rules: readonly RecurringRule[], txs: readonly Transaction[], month: Period): Projection {
  let running = 0, income = 0, expenses = 0
  let lowest = { amount: 0, date: month.start }
  const rows = occurrences(rules, txs, month.start, month.end).map((o) => {
    const signed = o.rule.kind === 'income' ? o.rule.amountCents : -o.rule.amountCents
    if (signed > 0) income += signed
    else expenses -= signed
    running += signed
    if (running < lowest.amount) lowest = { amount: running, date: o.date }
    return { ...o, signed, running }
  })
  return { rows, income, expenses, net: running, lowest }
}

// ── Expense views ───────────────────────────────────────────────────────────────────────────

export const byMonthlyDesc = (rules: readonly RecurringRule[]) =>
  [...rules].sort((a, b) => monthlyEquivalent(b.amountCents, b.frequency) - monthlyEquivalent(a.amountCents, a.frequency))

export interface AmountChange { rule: RecurringRule; from: Cents; to: Cents; monthlyDiff: Cents; on: ISODate }

/** Active rules whose amount was edited within the last 12 months (largest monthly change first). */
export function recentChanges(rules: readonly RecurringRule[], kind: Kind, today: ISODate): AmountChange[] {
  const since = twelveMonthsFrom(today)
  return activeRules(rules, kind)
    .filter((r) => r.previousAmountCents !== undefined && r.amountChangedOn !== undefined && r.amountChangedOn >= since)
    .map((r) => ({
      rule: r, from: r.previousAmountCents!, to: r.amountCents, on: r.amountChangedOn!,
      monthlyDiff: monthlyEquivalent(r.amountCents, r.frequency) - monthlyEquivalent(r.previousAmountCents!, r.frequency),
    }))
    .sort((a, b) => Math.abs(b.monthlyDiff) - Math.abs(a.monthlyDiff))
}

/** An active expense that takes at least 10% of expected monthly income. */
export function isExpensive(r: RecurringRule, s: Summary) {
  return r.active && r.kind === 'expense' && s.monthlyIncome > 0 && monthlyEquivalent(r.amountCents, r.frequency) * 10 >= s.monthlyIncome
}

// ── Opportunities ───────────────────────────────────────────────────────────────────────────

export function opportunityResults(opportunityId: string, txs: readonly Transaction[]) {
  let revenue = 0, costs = 0, count = 0
  for (const t of txs) {
    if (t.opportunityId !== opportunityId) continue
    count++
    if (t.kind === 'income') revenue += t.amountCents
    else if (t.kind === 'expense') costs += t.amountCents
  }
  return { revenue, costs, profit: revenue - costs, count }
}
