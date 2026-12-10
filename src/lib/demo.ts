import type { Opportunity, RecurringRule, Transaction } from '@/db/schema'
import { addMonthsISO, today } from './dates'
import { OPPORTUNITY_CATALOG } from './opportunities'
import { occurrencesBetween, type Frequency } from './recurring'

/**
 * Sample data for DEMO MODE ONLY. Written exclusively to the separate `ledgerline-demo`
 * database, never to the real one.
 */
export function buildDemoData(now = today()) {
  const at = new Date().toISOString()
  const s = { createdAt: at, updatedAt: at }
  let n = 0
  const id = (p: string) => `demo-${p}-${++n}`
  const monthStart = now.slice(0, 8) + '01'
  const day = (d: number, monthsAgo = 0) => `${addMonthsISO(monthStart, -monthsAgo).slice(0, 8)}${String(d).padStart(2, '0')}`

  // [kind, name, amount, category, frequency, first date, essential]
  const items: [RecurringRule['kind'], string, number, string, Frequency, string, boolean?][] = [
    ['income', 'Salary', 1_850_000, '', 'monthly', day(25, 8)],
    ['expense', 'Rent', 650_000, 'exp-housing', 'monthly', day(1, 8), true],
    ['expense', 'Fibre', 69_900, 'exp-internet', 'monthly', day(3, 8), true],
    ['expense', 'Mobile data and airtime', 39_900, 'exp-mobile', 'monthly', day(5, 8), true],
    ['expense', 'Car insurance', 74_500, 'exp-insurance', 'monthly', day(5, 8), true],
    ['expense', 'Taxi fares', 25_000, 'exp-transport', 'weekly', day(2, 8), true],
    ['expense', 'Student loan', 120_000, 'exp-debt', 'monthly', day(28, 8), true],
    ['expense', 'Gym membership', 54_900, 'exp-fitness', 'monthly', day(2, 8), false],
    ['expense', 'Netflix', 19_900, 'exp-subscriptions', 'monthly', day(8, 8), false],
    ['expense', 'Spotify', 8_499, 'exp-subscriptions', 'monthly', day(12, 8), false],
    ['expense', 'Domain and hosting', 180_000, 'exp-subscriptions', 'yearly', day(15, 4), false],
  ]
  const recurring: RecurringRule[] = items.map(([kind, name, amountCents, categoryId, frequency, startDate, essential]) => ({
    id: id('rule'), kind, name, amountCents, categoryId, frequency, startDate, active: true, essential: kind === 'expense' ? !!essential : undefined, ...s,
  }))
  // A price increase two months ago, so "changes in recurring expenses" has something to show.
  Object.assign(recurring.find((r) => r.name === 'Fibre')!, { previousAmountCents: 64_900, amountChangedOn: day(3, 2) })

  // This month's payments up to today are confirmed; the rest stay "expected".
  const transactions: Transaction[] = recurring.flatMap((r) =>
    occurrencesBetween(r.startDate, r.frequency, monthStart, now).map((occurrence) => ({
      id: id('tx'), kind: r.kind, name: r.name, amountCents: r.amountCents, categoryId: r.categoryId, date: occurrence,
      recurringId: r.id, occurrence, essential: r.essential, ...s,
    })))

  const web = OPPORTUNITY_CATALOG.find((o) => o.key === 'small-business-websites')!
  const care = OPPORTUNITY_CATALOG.find((o) => o.key === 'site-maintenance')!
  const fromCatalog = (c: typeof web, status: Opportunity['status'], notes?: string): Opportunity => ({
    id: id('opp'), catalogKey: c.key, name: c.name, description: c.description, skills: c.skills, startupCost: c.startupCost,
    timeCommitment: c.time, earningModel: c.pricing, difficulty: c.difficulty, firstSteps: [c.firstStep], status, notes, ...s,
  })
  const opportunities = [
    fromCatalog(web, 'earning', 'Two clients so far, both through referrals.'),
    fromCatalog(care, 'researching'),
  ]
  const webId = opportunities[0]!.id
  transactions.push(
    { id: id('tx'), kind: 'income', name: 'Website build: Thandi’s Salon', amountCents: 650_000, categoryId: '', date: day(18, 4), opportunityId: webId, ...s },
    { id: id('tx'), kind: 'income', name: 'Website build: Mokoena Plumbing', amountCents: 480_000, categoryId: '', date: day(9, 1), opportunityId: webId, ...s },
    { id: id('tx'), kind: 'expense', name: 'Portfolio domain', amountCents: 19_900, categoryId: '', date: day(2, 5), opportunityId: webId, ...s },
  )

  return { recurring, transactions, opportunities }
}
