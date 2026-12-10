import { describe, expect, it } from 'vitest'
import { budgetLines, goalProgress, investmentSummary, monthlySeries, netWorthAt, portfolioSummary, savingsCapacity, totals } from '@/lib/calc'
import { lastMonths, periodContaining } from '@/lib/dates'
import { OVERALL_BUDGET } from '@/db/schema'
import { stamp, tx } from './fixtures'

const txs = [
  tx({ kind: 'income', amountCents: 2_000_000, date: '2026-10-25' }),
  tx({ kind: 'expense', amountCents: 800_000, date: '2026-10-01', essential: true, categoryId: 'exp-housing' }),
  tx({ kind: 'expense', amountCents: 150_050, date: '2026-10-12', essential: false, categoryId: 'exp-eating-out' }),
  tx({ kind: 'transfer', amountCents: 500_000, date: '2026-10-26', categoryId: '' }),
  tx({ kind: 'income', amountCents: 2_000_000, date: '2026-11-25' }),
  tx({ kind: 'expense', amountCents: 1_200_000, date: '2026-11-03', essential: true }),
]

describe('totals', () => {
  it('net savings and rate, transfers excluded', () => {
    const t = totals(txs, '2026-10-01', '2026-10-31')
    expect(t.income).toBe(2_000_000)
    expect(t.expenses).toBe(950_050)
    expect(t.net).toBe(1_049_950)
    expect(t.savingsRate).toBeCloseTo(52.4975)
    expect(t.essential).toBe(800_000)
    expect(t.nonEssential).toBe(150_050)
  })
  it('zero income gives null rate, not NaN/Infinity', () => {
    const t = totals([tx({ kind: 'expense', amountCents: 100, date: '2026-01-01' })], '2026-01-01', '2026-01-31')
    expect(t.savingsRate).toBeNull()
    expect(t.net).toBe(-100)
  })
  it('monthly and yearly aggregation agree', () => {
    const months = monthlySeries(txs, lastMonths('2026-12-15', 12))
    const year = periodContaining('2026-06-01', 'year')
    const y = totals(txs, year.start, year.end)
    expect(months.reduce((a, m) => a + m.net, 0)).toBe(y.net)
    expect(months.find((m) => m.key === '2026-11')!.net).toBe(800_000)
  })
})

describe('budgets', () => {
  it('remaining and overspend', () => {
    const b = [
      { id: 'b1', categoryId: 'exp-eating-out', amountCents: 100_000, ...stamp },
      { id: 'b2', categoryId: OVERALL_BUDGET, amountCents: 1_000_000, ...stamp },
    ]
    const [eat, all] = budgetLines(b, txs, periodContaining('2026-10-01', 'month'))
    expect(eat!.remaining).toBe(-50_050)
    expect(eat!.over).toBe(true)
    expect(all!.spent).toBe(950_050)
    expect(all!.remaining).toBe(49_950)
  })
})

describe('savings capacity', () => {
  it('uses complete months only', () => {
    const c = savingsCapacity(txs, '2026-12-10')!
    expect(c.months.map((m) => m.start)).toEqual(['2026-11-01', '2026-10-01'])
    expect(c.minSurplus).toBe(800_000)
    expect(c.avgSurplus).toBe(924_975)
  })
  it('null without history', () => expect(savingsCapacity([], '2026-12-10')).toBeNull())
})

describe('investments', () => {
  const flows = [
    { id: 'f1', investmentId: 'i', kind: 'contribution' as const, amountCents: 100_000, date: '2026-01-01', ...stamp },
    { id: 'f2', investmentId: 'i', kind: 'contribution' as const, amountCents: 50_000, date: '2026-03-01', ...stamp },
    { id: 'f3', investmentId: 'i', kind: 'withdrawal' as const, amountCents: 30_000, realisedGainCents: 5_000, date: '2026-06-01', ...stamp },
  ]
  const vals = [
    { id: 'v1', investmentId: 'i', valueCents: 100_000, date: '2026-01-01', ...stamp },
    { id: 'v2', investmentId: 'i', valueCents: 150_000, date: '2026-09-01', ...stamp },
  ]
  it('return accounts for withdrawals', () => {
    const s = investmentSummary(flows, vals)
    expect(s.netContributions).toBe(120_000)
    expect(s.currentValue).toBe(150_000)
    expect(s.totalGain).toBe(30_000)
    expect(s.realisedGain).toBe(5_000)
    expect(s.unrealisedGain).toBe(25_000)
    expect(s.returnPct).toBeCloseTo(25)
  })
  it('as-of date uses only earlier records', () => {
    const s = investmentSummary(flows, vals, '2026-02-01')
    expect(s.netContributions).toBe(100_000)
    expect(s.currentValue).toBe(100_000)
    expect(s.returnPct).toBe(0)
  })
  it('null return when net contributions ≤ 0', () => {
    const s = investmentSummary([{ ...flows[2]!, amountCents: 999_999 }], vals)
    expect(s.returnPct).toBeNull()
  })
  it('portfolio aggregates', () => {
    const p = portfolioSummary(['i'], flows, vals)
    expect(p.currentValue).toBe(150_000)
    expect(p.returnPct).toBeCloseTo(25)
  })
})

describe('net worth', () => {
  it('assets + investments − liabilities, as of date', () => {
    const items = [
      { id: 'a', kind: 'asset' as const, name: 'Bank', type: 'Cash & bank' as const, archived: false, ...stamp },
      { id: 'l', kind: 'liability' as const, name: 'Card', type: 'Credit card' as const, archived: false, ...stamp },
    ]
    const bv = [
      { id: '1', itemId: 'a', valueCents: 1_000_000, date: '2026-01-01', ...stamp },
      { id: '2', itemId: 'a', valueCents: 1_500_000, date: '2026-06-01', ...stamp },
      { id: '3', itemId: 'l', valueCents: 300_000, date: '2026-01-01', ...stamp },
    ]
    const iv = [{ id: 'v', investmentId: 'i', valueCents: 200_000, date: '2026-03-01', ...stamp }]
    expect(netWorthAt('2026-12-31', items, bv, ['i'], iv).netWorth).toBe(1_400_000)
    expect(netWorthAt('2026-02-01', items, bv, ['i'], iv).netWorth).toBe(700_000)
  })
})

describe('goals', () => {
  const goal = { id: 'g', name: 'Laptop', targetCents: 2_400_000, targetDate: '2027-06-10', archived: false, ...stamp }
  const c = (amountCents: number, date: string) => ({ id: date + amountCents, goalId: 'g', amountCents, date, ...stamp })
  it('required monthly and status', () => {
    const p = goalProgress(goal, [c(600_000, '2026-10-05'), c(300_000, '2026-11-05'), c(300_000, '2026-12-05')], '2026-12-10')
    expect(p.saved).toBe(1_200_000)
    expect(p.remaining).toBe(1_200_000)
    expect(p.monthsLeft).toBe(6)
    expect(p.requiredMonthly).toBe(200_000)
    expect(p.avgMonthly3m).toBe(400_000) // R12 000 over Oct–Dec
    expect(p.status).toBe('on-track')
  })
  it('withdrawals reduce saved; complete goals', () => {
    expect(goalProgress(goal, [c(2_400_000, '2026-12-01')], '2026-12-10').status).toBe('complete')
    expect(goalProgress(goal, [c(500_000, '2026-12-01'), c(-200_000, '2026-12-02')], '2026-12-10').saved).toBe(300_000)
  })
  it('a new goal is paced only over months it has existed', () => {
    const p = goalProgress(goal, [c(300_000, '2026-12-01')], '2026-12-10')
    expect(p.avgMonthly3m).toBe(300_000)
  })
  it('overdue and no-deadline', () => {
    expect(goalProgress({ ...goal, targetDate: '2026-01-01' }, [], '2026-12-10').status).toBe('overdue')
    expect(goalProgress({ ...goal, targetDate: undefined }, [], '2026-12-10').requiredMonthly).toBeNull()
  })
})
