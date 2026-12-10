import { describe, expect, it } from 'vitest'
import {
  additionalIncomeBetween, incomeBreakdown, isLegacyTransaction, monthProjection, nextIncome, occurrences,
  opportunityResults, recentChanges, summarise, twelveMonthsFrom,
} from '@/lib/cashflow'
import { periodContaining } from '@/lib/dates'
import { rule, tx } from './fixtures'

const TODAY = '2026-12-10'
const salary = rule({ kind: 'income', amountCents: 700_000, startDate: '2026-01-25' }) // R7 000 monthly
const rent = rule({ kind: 'expense', name: 'Rent', amountCents: 200_000, startDate: '2026-01-01' })
const taxi = rule({ kind: 'expense', name: 'Taxi', amountCents: 10_000, frequency: 'weekly', startDate: '2026-12-01' }) // R100 weekly
const netflix = rule({ kind: 'expense', name: 'Netflix', amountCents: 6_667, essential: false, startDate: '2026-01-08' })
const paused = rule({ kind: 'expense', name: 'Old gym', amountCents: 50_000, active: false })

describe('summary', () => {
  it('matches the illustrative example: R7 000 in, R2 500 out', () => {
    const s = summarise([salary, rule({ kind: 'expense', amountCents: 250_000 })])
    expect(s.monthlyIncome).toBe(700_000)
    expect(s.monthlyExpenses).toBe(250_000)
    expect(s.remaining).toBe(450_000)
    expect(s.committedPct).toBeCloseTo(35.714, 2)
    expect(s.annualIncome).toBe(8_400_000)
  })

  it('excludes inactive items from every total', () => {
    const s = summarise([salary, rent, paused])
    expect(s.monthlyExpenses).toBe(200_000)
    expect(s.annualExpenses).toBe(2_400_000)
  })

  it('totals use the exact annual sum, so per-item rounding does not accumulate', () => {
    // Three weekly R100 items: each ≈ R433.33/month, but together exactly R1 300.
    const s = summarise([taxi, { ...taxi, id: 'b' }, { ...taxi, id: 'c' }])
    expect(s.annualExpenses).toBe(1_560_000)
    expect(s.monthlyExpenses).toBe(130_000)
  })

  it('splits essential and non-essential, and only estimates savings when the user gave an estimate', () => {
    const s = summarise([salary, rent, netflix])
    expect(s.essentialMonthly).toBe(200_000)
    expect(s.nonEssentialMonthly).toBe(6_667)
    expect(s.savingsCapacity).toBeNull()
    expect(summarise([salary, rent], 300_000).savingsCapacity).toBe(200_000)
  })

  it('reports no committed % without income instead of dividing by zero', () => {
    expect(summarise([rent]).committedPct).toBeNull()
  })
})

describe('confirmations never double-count', () => {
  const confirmedRent = tx({ kind: 'expense', amountCents: 200_000, date: '2026-12-01', recurringId: rent.id, occurrence: '2026-12-01' })

  it('a confirmed payment changes status, not totals', () => {
    const month = periodContaining(TODAY)
    const without = monthProjection([salary, rent], [], month)
    const withConf = monthProjection([salary, rent], [confirmedRent], month)
    expect(withConf.expenses).toBe(without.expenses)
    expect(withConf.net).toBe(without.net)
    expect(withConf.rows.find((r) => r.rule.id === rent.id)!.confirmation?.id).toBe(confirmedRent.id)
    expect(summarise([salary, rent]).monthlyExpenses).toBe(200_000)
  })

  it('a confirmation is not additional income, and is not legacy data', () => {
    const conf = tx({ kind: 'income', amountCents: 700_000, date: '2026-11-25', recurringId: salary.id, occurrence: '2026-11-25' })
    expect(additionalIncomeBetween([conf], '2026-01-01', TODAY)).toBe(0)
    expect(isLegacyTransaction(conf)).toBe(false)
  })

  it('unconfirmed past payments keep projecting', () => {
    const o = occurrences([rent], [], '2026-10-01', '2026-12-31')
    expect(o.map((x) => x.date)).toEqual(['2026-10-01', '2026-11-01', '2026-12-01'])
    expect(o.every((x) => !x.confirmation)).toBe(true)
  })
})

describe('upcoming payments and projection', () => {
  it('lists active occurrences in date order, income first on the same day', () => {
    const payday = rule({ kind: 'expense', name: 'Same-day debit', amountCents: 1_000, startDate: '2026-01-25' })
    const o = occurrences([payday, salary, rent, paused], [], TODAY, '2027-01-09')
    expect(o.map((x) => `${x.date} ${x.rule.name}`)).toEqual(['2026-12-25 Salary', '2026-12-25 Same-day debit', '2027-01-01 Rent'])
  })

  it('finds the next income date', () => {
    expect(nextIncome([salary, rent], TODAY)?.date).toBe('2026-12-25')
    expect(nextIncome([rent], TODAY)).toBeUndefined()
  })

  it('projects a month with real dates and finds the lowest point before payday', () => {
    const p = monthProjection([salary, rent, taxi], [], periodContaining(TODAY))
    // December 2026 has five Tuesdays from the 1st: 1, 8, 15, 22, 29.
    expect(p.rows.filter((r) => r.rule.id === taxi.id)).toHaveLength(5)
    expect(p.income).toBe(700_000)
    expect(p.expenses).toBe(200_000 + 5 * 10_000)
    expect(p.net).toBe(450_000)
    expect(p.lowest).toEqual({ amount: -(200_000 + 4 * 10_000), date: '2026-12-22' })
  })
})

describe('income breakdown and additional income', () => {
  const freelance = rule({ kind: 'income', name: 'Retainer', amountCents: 100_000, startDate: '2026-01-15' })
  const extra = [
    tx({ kind: 'income', amountCents: 600_000, date: '2026-06-18' }),
    tx({ kind: 'income', amountCents: 999_999, date: '2025-12-10' }), // just outside the 12-month window
  ]

  it('uses a rolling 12-month window ending today', () => {
    expect(twelveMonthsFrom(TODAY)).toBe('2025-12-11')
    expect(additionalIncomeBetween(extra, twelveMonthsFrom(TODAY), TODAY)).toBe(600_000)
  })

  it('shares add up and additional income is averaged over 12 months', () => {
    const rows = incomeBreakdown([salary, freelance, paused], extra, TODAY)
    expect(rows.map((r) => [r.name, r.monthly])).toEqual([
      ['Salary', 700_000], ['Retainer', 100_000], ['Additional income (12-month average)', 50_000],
    ])
    expect(rows[0]!.share).toBeCloseTo((700_000 / 850_000) * 100)
    expect(rows.reduce((s, r) => s + r.share!, 0)).toBeCloseTo(100)
  })

  it('additional income never changes expected income', () => {
    expect(summarise([salary]).monthlyIncome).toBe(700_000)
  })
})

describe('amount changes', () => {
  it('reports increases within 12 months as a monthly difference', () => {
    const fibre = rule({ kind: 'expense', name: 'Fibre', amountCents: 69_900, previousAmountCents: 64_900, amountChangedOn: '2026-10-03' })
    const old = rule({ kind: 'expense', name: 'Old', amountCents: 2_000, previousAmountCents: 1_000, amountChangedOn: '2025-01-01' })
    const weekly = rule({ kind: 'expense', name: 'Weekly', amountCents: 12_000, frequency: 'weekly', previousAmountCents: 10_000, amountChangedOn: '2026-11-01' })
    const c = recentChanges([fibre, old, weekly], 'expense', TODAY)
    expect(c.map((x) => [x.rule.name, x.monthlyDiff])).toEqual([['Weekly', 8_667], ['Fibre', 5_000]])
  })
})

describe('opportunity results', () => {
  it('separates revenue from profit', () => {
    const txs = [
      tx({ kind: 'income', amountCents: 650_000, date: '2026-08-18', opportunityId: 'o1' }),
      tx({ kind: 'expense', amountCents: 19_900, date: '2026-07-02', opportunityId: 'o1' }),
      tx({ kind: 'income', amountCents: 1, date: '2026-07-02', opportunityId: 'other' }),
    ]
    expect(opportunityResults('o1', txs)).toEqual({ revenue: 650_000, costs: 19_900, profit: 630_100, count: 2 })
  })
})

describe('legacy records', () => {
  it('identifies day-to-day records from removed features', () => {
    expect(isLegacyTransaction(tx({ kind: 'expense', amountCents: 1, date: TODAY }))).toBe(true)
    expect(isLegacyTransaction(tx({ kind: 'transfer', amountCents: 1, date: TODAY }))).toBe(true)
    expect(isLegacyTransaction(tx({ kind: 'expense', amountCents: 1, date: TODAY, opportunityId: 'o' }))).toBe(false)
    expect(isLegacyTransaction(tx({ kind: 'income', amountCents: 1, date: TODAY }))).toBe(false)
  })
})
