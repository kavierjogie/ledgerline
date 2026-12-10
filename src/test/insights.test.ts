import { describe, expect, it } from 'vitest'
import { generateInsights, type InsightInput } from '@/lib/insights'
import { periodContaining } from '@/lib/dates'
import type { RecurringRule, Transaction } from '@/db/schema'
import { stamp, tx } from './fixtures'

const base = (transactions: Transaction[], extra: Partial<InsightInput> = {}): InsightInput => ({
  transactions, recurring: [], budgets: [], goals: [], goalContributions: [],
  categoryName: (id) => ({ 'exp-groceries': 'Groceries', 'exp-eating-out': 'Eating out', 'inc-salary': 'Salary' } as Record<string, string>)[id] ?? id,
  subscriptionCategoryIds: ['exp-subscriptions'], today: '2026-12-10', ...extra,
})
const ids = (r: ReturnType<typeof generateInsights>) => r.insights.map((i) => i.id)
const salary = (date: string, amountCents = 2_000_000) => tx({ kind: 'income', amountCents, date, categoryId: 'inc-salary' })
const groceries = (date: string, amountCents: number) => tx({ kind: 'expense', amountCents, date, categoryId: 'exp-groceries', essential: true })

describe('insights engine', () => {
  it('says nothing without data', () => {
    const r = generateInsights(base([]))
    expect(r.insights).toEqual([])
  })

  it('never claims an increase when the previous month has no records', () => {
    const r = generateInsights(base([salary('2026-11-25'), groceries('2026-11-05', 300_000)]))
    expect(r.context.month.start).toBe('2026-11-01')
    expect(r.context.compare).toBeNull()
    expect(ids(r).some((i) => i.startsWith('cat-up'))).toBe(false)
  })

  it('detects an 18% grocery increase with correct impact', () => {
    const r = generateInsights(base([salary('2026-10-25'), salary('2026-11-25'), groceries('2026-10-05', 300_000), groceries('2026-11-05', 354_000)]))
    const i = r.insights.find((x) => x.id === 'cat-up-exp-groceries')!
    expect(i.title).toContain('18%')
    expect(i.impact).toEqual({ monthly: 54_000, annual: 648_000, basis: 'potential' })
  })

  it('ignores small changes below thresholds', () => {
    const r = generateInsights(base([salary('2026-10-25'), salary('2026-11-25'), groceries('2026-10-05', 300_000), groceries('2026-11-05', 309_000)]))
    expect(ids(r).some((i) => i.startsWith('cat-up'))).toBe(false)
  })

  it('subscriptions: R450/month → R5 400/year potential', () => {
    const rule = (name: string, amountCents: number): RecurringRule => ({ id: name, kind: 'expense', name, amountCents, categoryId: 'exp-subscriptions', frequency: 'monthly', startDate: '2026-01-01', nextIndex: 1, nextDueDate: '2026-02-01', active: true, ...stamp })
    const r = generateInsights(base([salary('2026-11-25')], { recurring: [rule('Netflix', 19_900), rule('Spotify', 8_500), rule('Cloud', 16_600)] }))
    const i = r.insights.find((x) => x.id === 'subscriptions')!
    expect(i.impact).toEqual({ monthly: 45_000, annual: 540_000, basis: 'potential' })
  })

  it('current month compares month-to-date with the same days last month', () => {
    const r = generateInsights(base([salary('2026-11-25'), groceries('2026-11-03', 100_000), groceries('2026-11-20', 900_000), groceries('2026-12-04', 200_000)]), periodContaining('2026-12-10', 'month'))
    expect(r.context.partial).toBe(true)
    expect(r.context.compare?.end).toBe('2026-11-10')
    const i = r.insights.find((x) => x.id === 'cat-up-exp-groceries')!
    expect(i.impact?.monthly).toBe(100_000) // R2 000 vs R1 000, not vs the full R10 000 month
  })

  it('flags a negative month as actual impact', () => {
    const r = generateInsights(base([salary('2026-11-25', 100_000), groceries('2026-11-05', 150_000)]))
    expect(r.insights.find((x) => x.id === 'negative-month')?.impact).toEqual({ monthly: -50_000, annual: -600_000, basis: 'actual' })
  })

  it('savings-rate trend needs three complete months', () => {
    const two = [salary('2026-10-25'), groceries('2026-10-05', 1_000_000), salary('2026-11-25'), groceries('2026-11-05', 800_000)]
    expect(ids(generateInsights(base(two)))).not.toContain('rate-up')
    const three = [salary('2026-09-25'), groceries('2026-09-05', 1_200_000), ...two]
    expect(ids(generateInsights(base(three)))).toContain('rate-up')
  })

  it('every insight explains what, why, action and basis', () => {
    const r = generateInsights(base([salary('2026-10-25'), salary('2026-11-25'), groceries('2026-10-05', 300_000), groceries('2026-11-05', 400_000),
      tx({ kind: 'expense', amountCents: 300_000, date: '2026-11-08', categoryId: 'exp-eating-out', essential: false })]))
    expect(r.insights.length).toBeGreaterThan(1)
    for (const i of r.insights) for (const k of ['title', 'what', 'why', 'action', 'basis'] as const) expect(i[k].length).toBeGreaterThan(5)
  })
})
