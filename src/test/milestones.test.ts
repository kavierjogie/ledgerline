import { describe, expect, it } from 'vitest'
import { MILESTONES, milestoneProgress } from '@/lib/milestones'
import { tx } from './fixtures'

const T = '2026-12-11'
const income = (amountCents: number, date: string, p = {}) => tx({ kind: 'income', amountCents, date, ...p })

describe('income milestones', () => {
  it('are R500 → R2 000 → R5 000', () => {
    expect(MILESTONES.map((m) => m.target)).toEqual([50_000, 200_000, 500_000])
  })

  it('start at zero with the first milestone current', () => {
    expect(milestoneProgress([], T)).toMatchObject({ received: 0, expenses: 0, net: 0, current: 0, remaining: 50_000, pct: 0 })
  })

  it('records partial progress towards the current milestone', () => {
    const p = milestoneProgress([income(20_000, '2026-11-01'), income(12_000, '2026-11-15')], T)
    expect(p).toMatchObject({ received: 32_000, current: 0, remaining: 18_000, pct: 64 })
    expect(p.milestones.every((m) => m.reachedOn === null)).toBe(true)
  })

  it('completes a milestone on the day the running total reaches it, and moves to the next', () => {
    const p = milestoneProgress([income(30_000, '2026-10-01'), income(20_000, '2026-10-20'), income(100_000, '2026-11-05')], T)
    expect(p.milestones.map((m) => m.reachedOn)).toEqual(['2026-10-20', null, null])
    expect(p).toMatchObject({ received: 150_000, current: 1, remaining: 50_000, pct: 75 })
  })

  it('one large payment can complete several milestones at once, and all three can be completed', () => {
    const p = milestoneProgress([income(600_000, '2026-09-09')], T)
    expect(p.milestones.map((m) => m.reachedOn)).toEqual(['2026-09-09', '2026-09-09', '2026-09-09'])
    expect(p).toMatchObject({ current: null, remaining: 0, pct: 100 })
  })

  it('counts only additional income actually received (not salary confirmations, not future-dated)', () => {
    const p = milestoneProgress([
      income(40_000, '2026-11-01', { opportunityId: 'o' }),
      income(5_000, '2026-11-02'), // unlinked additional income still counts
      income(1_800_000, '2026-11-25', { recurringId: 'salary', occurrence: '2026-11-25' }), // primary income
      income(90_000, '2026-12-20'), // not received yet
    ], T)
    expect(p.received).toBe(45_000)
  })

  it('separates revenue, opportunity expenses and net profit', () => {
    const p = milestoneProgress([
      income(80_000, '2026-11-01', { opportunityId: 'o' }),
      tx({ kind: 'expense', amountCents: 30_000, date: '2026-10-01', opportunityId: 'o' }),
      tx({ kind: 'expense', amountCents: 99_999, date: '2026-10-01' }), // not an opportunity cost
    ], T)
    expect(p).toMatchObject({ received: 80_000, expenses: 30_000, net: 50_000, current: 1 })
  })

  it('the milestone is based on income received, so costs never reduce or block it', () => {
    const p = milestoneProgress([income(50_000, '2026-11-01', { opportunityId: 'o' }), tx({ kind: 'expense', amountCents: 70_000, date: '2026-11-01', opportunityId: 'o' })], T)
    expect(p.milestones[0]!.reachedOn).toBe('2026-11-01')
    expect(p.net).toBe(-20_000)
  })
})
