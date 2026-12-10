import type { Transaction, RecurringRule, Goal, GoalContribution, Investment, InvestmentFlow, InvestmentValuation, BalanceItem, BalanceValuation, Budget, Opportunity } from '@/db/schema'
import { addMonthsISO, today } from './dates'
import { occurrenceDate } from './recurring'
import { OPPORTUNITY_CATALOG } from './opportunities'

/**
 * Sample data for DEMO MODE ONLY. It is written exclusively to the separate `ledgerline-demo`
 * database and never to the real one. Deterministic (seeded) so the demo looks the same each reset.
 */
export function buildDemoData(now = today()) {
  let seed = 42
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const vary = (c: number, spread = 0.25) => Math.round((c * (1 - spread + rand() * spread * 2)) / 100) * 100
  const at = new Date().toISOString()
  let n = 0
  const id = (p: string) => `demo-${p}-${++n}`
  const s = { createdAt: at, updatedAt: at }

  const txs: Transaction[] = []
  const rules: RecurringRule[] = []
  const firstMonth = addMonthsISO(now.slice(0, 8) + '01', -6)
  const day = (monthStart: string, d: number) => `${monthStart.slice(0, 8)}${String(d).padStart(2, '0')}`

  const recurring: [RecurringRule['kind'], string, number, string, number, boolean][] = [
    ['income', 'Salary', 1_850_000, 'inc-salary', 25, true],
    ['expense', 'Rent', 650_000, 'exp-housing', 1, true],
    ['expense', 'Fibre & cellphone', 89_900, 'exp-internet', 3, true],
    ['expense', 'Car insurance', 74_500, 'exp-insurance', 5, true],
    ['expense', 'Netflix', 19_900, 'exp-subscriptions', 8, false],
    ['expense', 'Spotify', 8_499, 'exp-subscriptions', 12, false],
    ['expense', 'Gym membership', 54_900, 'exp-subscriptions', 2, false],
    ['expense', 'Student loan', 120_000, 'exp-debt', 28, true],
  ]
  for (const [kind, name, amt, cat, d, essential] of recurring) {
    const rule: RecurringRule = {
      id: id('rule'), kind, name, amountCents: amt, categoryId: cat, frequency: 'monthly', startDate: day(firstMonth, d),
      nextIndex: 0, nextDueDate: day(firstMonth, d), active: true, essential: kind === 'expense' ? essential : undefined,
      paymentMethod: kind === 'expense' ? 'Debit order' : undefined, ...s,
    }
    // Post every occurrence up to today, leave the next one pending.
    while (occurrenceDate(rule.startDate, 'monthly', rule.nextIndex) <= now) {
      txs.push({ id: id('tx'), kind, name, amountCents: amt, categoryId: cat, date: occurrenceDate(rule.startDate, 'monthly', rule.nextIndex), recurringId: rule.id, essential: rule.essential, paymentMethod: rule.paymentMethod, ...s })
      rule.nextIndex++
    }
    rule.nextDueDate = occurrenceDate(rule.startDate, 'monthly', rule.nextIndex)
    rules.push(rule)
  }

  const variable: [string, number, string, boolean, number, Transaction['paymentMethod']][] = [
    ['Checkers', 95_000, 'exp-groceries', true, 3, 'Debit card'],
    ['Woolworths Food', 42_000, 'exp-groceries', true, 2, 'Debit card'],
    ['Fuel', 70_000, 'exp-transport', true, 2, 'Debit card'],
    ['Prepaid electricity', 55_000, 'exp-utilities', true, 1, 'EFT'],
    ['Uber Eats', 22_000, 'exp-eating-out', false, 3, 'Credit card'],
    ['Coffee', 4_500, 'exp-eating-out', false, 6, 'Mobile payment'],
    ['Takealot', 60_000, 'exp-shopping', false, 1, 'Credit card'],
    ['Cinema', 18_000, 'exp-entertainment', false, 1, 'Debit card'],
  ]
  for (let m = 0; m <= 6; m++) {
    const ms = addMonthsISO(firstMonth, m)
    // Later months creep up for eating out, to give the insights engine something real to find.
    const drift = 1 + (m >= 5 ? 0.35 : 0)
    for (const [name, amt, cat, essential, times, pm] of variable) {
      for (let k = 0; k < times; k++) {
        const date = day(ms, 2 + Math.floor(rand() * 26))
        if (date > now) continue
        const a = vary(cat === 'exp-eating-out' ? amt * drift : amt)
        txs.push({ id: id('tx'), kind: 'expense', name, amountCents: a, categoryId: cat, date, essential, paymentMethod: pm, ...s })
      }
    }
    if (m % 2 === 1 && day(ms, 18) <= now) {
      txs.push({ id: id('tx'), kind: 'income', name: 'Website build for client', amountCents: vary(450_000, 0.3), categoryId: 'inc-freelance', date: day(ms, 18), ...s })
    }
    if (day(ms, 26) <= now) txs.push({ id: id('tx'), kind: 'transfer', name: 'To savings pocket', amountCents: 300_000, categoryId: '', date: day(ms, 26), transferFrom: 'Cheque account', transferTo: 'Savings pocket', ...s })
  }

  const budgets: Budget[] = [
    { id: id('b'), categoryId: '__overall__', amountCents: 1_400_000, ...s },
    { id: id('b'), categoryId: 'exp-groceries', amountCents: 350_000, ...s },
    { id: id('b'), categoryId: 'exp-eating-out', amountCents: 80_000, ...s },
    { id: id('b'), categoryId: 'exp-shopping', amountCents: 60_000, ...s },
  ]

  const ef: Goal = { id: id('goal'), name: 'Emergency fund', targetCents: 6_000_000, targetDate: addMonthsISO(now, 14), archived: false, ...s }
  const laptop: Goal = { id: id('goal'), name: 'New laptop', targetCents: 2_500_000, targetDate: addMonthsISO(now, 5), archived: false, ...s }
  const goals = [ef, laptop]
  const contribs: GoalContribution[] = []
  for (let m = 0; m <= 6; m++) {
    const d = day(addMonthsISO(firstMonth, m), 26)
    if (d > now) continue
    contribs.push({ id: id('gc'), goalId: ef.id, amountCents: 200_000, date: d, ...s })
    contribs.push({ id: id('gc'), goalId: laptop.id, amountCents: 100_000, date: d, ...s })
  }

  const etf: Investment = { id: id('inv'), name: 'Satrix Top 40 ETF', type: 'ETFs', archived: false, ...s }
  const tfsa: Investment = { id: id('inv'), name: 'Tax-free savings account', type: 'Tax-free savings', archived: false, ...s }
  const investments = [etf, tfsa]
  const flows: InvestmentFlow[] = []
  const vals: InvestmentValuation[] = []
  for (let m = 0; m <= 6; m++) {
    const d = day(addMonthsISO(firstMonth, m), 27)
    if (d > now) continue
    flows.push({ id: id('flow'), investmentId: etf.id, kind: 'contribution', amountCents: 100_000, date: d, ...s })
    flows.push({ id: id('flow'), investmentId: tfsa.id, kind: 'contribution', amountCents: 150_000, date: d, ...s })
    vals.push({ id: id('val'), investmentId: etf.id, valueCents: Math.round((m + 1) * 100_000 * (1 + 0.012 * m)), date: d, ...s })
    vals.push({ id: id('val'), investmentId: tfsa.id, valueCents: Math.round((m + 1) * 150_000 * (1 + 0.006 * m)), date: d, ...s })
  }

  const bank: BalanceItem = { id: id('bi'), kind: 'asset', name: 'Cheque account', type: 'Cash & bank', archived: false, ...s }
  const car: BalanceItem = { id: id('bi'), kind: 'asset', name: 'Car (2016 Polo Vivo)', type: 'Vehicle', archived: false, ...s }
  const loan: BalanceItem = { id: id('bi'), kind: 'liability', name: 'Student loan', type: 'Student loan', archived: false, ...s }
  const card: BalanceItem = { id: id('bi'), kind: 'liability', name: 'Credit card', type: 'Credit card', archived: false, ...s }
  const items = [bank, car, loan, card]
  const balVals: BalanceValuation[] = []
  for (let m = 0; m <= 6; m++) {
    const d = day(addMonthsISO(firstMonth, m), 28)
    if (d > now) continue
    balVals.push({ id: id('bv'), itemId: bank.id, valueCents: 800_000 + m * 120_000, date: d, ...s })
    balVals.push({ id: id('bv'), itemId: car.id, valueCents: 11_000_000 - m * 80_000, date: d, ...s })
    balVals.push({ id: id('bv'), itemId: loan.id, valueCents: 4_500_000 - m * 110_000, date: d, ...s })
    balVals.push({ id: id('bv'), itemId: card.id, valueCents: vary(450_000, 0.4), date: d, ...s })
  }

  const web = OPPORTUNITY_CATALOG.find((o) => o.key === 'small-business-websites')!
  const { key: catalogKey, ...webRest } = web
  const opportunities: Opportunity[] = [{ id: id('opp'), catalogKey, ...webRest, status: 'active', notes: 'Two clients so far via referrals.', ...s }]
  for (const t of txs) if (t.categoryId === 'inc-freelance') t.opportunityId = opportunities[0]!.id

  return {
    transactions: txs, recurring: rules, budgets, goals, goalContributions: contribs, investments,
    investmentFlows: flows, investmentValuations: vals, balanceItems: items, balanceValuations: balVals, opportunities,
  }
}
