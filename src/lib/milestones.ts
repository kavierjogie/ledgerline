import type { Opportunity, Transaction } from '@/db/schema'
import { isAdditionalIncome } from './cashflow'
import type { ISODate } from './dates'
import type { Cents } from './money'

/**
 * Income milestones: R500 → R2 000 → R5 000 of additional income actually received.
 *
 * - Counted: every additional-income entry (income not from a recurring source) dated on or before
 *   today, whether or not it is linked to an opportunity. The same entries make up "Additional
 *   income" on the Income page, so nothing is counted twice and nothing projected is counted.
 * - Outstanding payments are never counted until they are marked as received (which records them).
 * - Expenses are the costs recorded against opportunities; net profit = received − expenses.
 * - Thresholds are cumulative. A milestone's completion date is the day the running total reached it.
 */

export interface Milestone { target: Cents; title: string; goal: string; focus: string[] }

export const MILESTONES: Milestone[] = [
  { target: 50_000, title: 'First R500', goal: 'Earn your first additional R500 outside your main income.', focus: [
    'Choose an opportunity you can start with the skills you already have.',
    'Find one person willing to pay for a small service or product.',
    'Complete the first paid job and record the payment.',
  ] },
  { target: 200_000, title: 'First R2 000', goal: 'Show the opportunity can earn more than once.', focus: [
    'Find more customers and ask happy ones for referrals.',
    'Improve the service from what your first customer said.',
    'Learn what customers will actually pay for, and check your real costs and profit.',
    'Write down the steps that worked so you can repeat them.',
  ] },
  { target: 500_000, title: 'First R5 000', goal: 'Build a more consistent extra income stream.', focus: [
    'Make finding customers repeatable (referrals, one channel that works).',
    'Turn the work into a repeatable process with templates.',
    'Offer a recurring service where it fits.',
    'Review pricing and profit per hour, and explore ways to grow.',
  ] },
]

export interface MilestoneState extends Milestone { reachedOn: ISODate | null }
export interface MilestoneProgress {
  received: Cents
  expenses: Cents
  net: Cents
  milestones: MilestoneState[]
  /** Index of the milestone being worked towards; null once all are complete. */
  current: number | null
  /** Towards the current milestone (0 when all are complete). */
  remaining: Cents
  /** Whole-number % of the current milestone's target already received (100 when all complete). */
  pct: number
}

export function milestoneProgress(txs: readonly Transaction[], today: ISODate): MilestoneProgress {
  const income = txs.filter((t) => isAdditionalIncome(t) && t.date <= today).sort((a, b) => a.date.localeCompare(b.date))
  const expenses = txs.reduce((s, t) => (t.kind === 'expense' && t.opportunityId && t.date <= today ? s + t.amountCents : s), 0)

  const reachedOn: (ISODate | null)[] = MILESTONES.map(() => null)
  let running = 0
  for (const t of income) {
    running += t.amountCents
    MILESTONES.forEach((m, i) => { if (reachedOn[i] === null && running >= m.target) reachedOn[i] = t.date })
  }
  const received = running
  const idx = MILESTONES.findIndex((m) => received < m.target)
  const current = idx === -1 ? null : idx
  const target = current === null ? 0 : MILESTONES[current]!.target
  return {
    received, expenses, net: received - expenses,
    milestones: MILESTONES.map((m, i) => ({ ...m, reachedOn: reachedOn[i]! })),
    current,
    remaining: current === null ? 0 : target - received,
    pct: current === null ? 100 : Math.floor((received / target) * 100),
  }
}

/**
 * The small "firsts" on the way to a second income, each from the user's own records only.
 * Celebrates real progress (a lead contacted, a customer paid), not potential.
 */
export function firsts(opps: readonly Opportunity[], txs: readonly Transaction[], today: ISODate) {
  const oppIncome = txs.filter((t) => t.kind === 'income' && t.opportunityId && t.date <= today)
  const leads = opps.flatMap((o) => o.prospects ?? [])
  const payments = new Map<string, number>()
  for (const t of oppIncome) { const k = `${t.opportunityId}:${t.customer?.trim().toLowerCase() ?? ''}`; if (t.customer?.trim()) payments.set(k, (payments.get(k) ?? 0) + 1) }
  const earningStreams = new Set(oppIncome.map((t) => t.opportunityId)).size
  return [
    { label: 'Chose an opportunity to pursue', done: opps.length > 0 },
    { label: 'Contacted a potential customer', done: leads.some((l) => l.stage !== 'identified' && l.stage !== 'researched') },
    { label: 'First paying customer', done: oppIncome.length > 0 || leads.some((l) => l.stage === 'won') },
    { label: 'First R500 earned', done: milestoneProgress(txs, today).milestones[0]!.reachedOn !== null },
    { label: 'First repeat customer', done: [...payments.values()].some((n) => n > 1) },
    { label: 'A second income stream is earning', done: earningStreams >= 1 && opps.some((o) => o.status === 'earning') },
  ]
}
