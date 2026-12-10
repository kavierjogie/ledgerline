import { describe, expect, it } from 'vitest'
import { generateInsights, type InsightInput } from '@/lib/insights'
import type { Opportunity } from '@/db/schema'
import { rule, stamp, tx } from './fixtures'

const TODAY = '2026-12-10'
const input = (over: Partial<InsightInput>): InsightInput => ({ rules: [], transactions: [], opportunities: [], everydaySpending: null, today: TODAY, ...over })
const ids = (i: InsightInput) => generateInsights(i).map((x) => x.id)
const salary = (amountCents = 1_000_000) => rule({ kind: 'income', amountCents, startDate: '2026-01-25' })
const expense = (amountCents: number, extra = {}) => rule({ kind: 'expense', amountCents, startDate: '2026-01-26', ...extra })

describe('recommendations', () => {
  it('say nothing without data', () => {
    expect(generateInsights(input({}))).toEqual([])
  })

  it('flag a high committed share and explain the figures behind it', () => {
    const out = generateInsights(input({ rules: [salary(), expense(750_000)] }))
    const c = out.find((x) => x.id === 'commitment-share')!
    expect(c.tone).toBe('warning')
    expect(c.title).toMatch(/75%/)
    expect(c.basis).toMatch(/R\s7\s500,00 a month recurring expenses ÷ R\s10\s000,00 a month expected income/)
  })

  it('stay quiet about commitments below 50%', () => {
    expect(ids(input({ rules: [salary(), expense(300_000)] }))).not.toContain('commitment-share')
  })

  it('warn when commitments exceed income', () => {
    expect(ids(input({ rules: [salary(100_000), expense(200_000)] }))).toContain('over-committed')
  })

  it('suggest reviewing non-essential items only when there are at least two', () => {
    expect(ids(input({ rules: [salary(), expense(10_000, { essential: false })] }))).not.toContain('non-essential')
    const out = generateInsights(input({ rules: [salary(), expense(10_000, { essential: false, name: 'Netflix' }), expense(5_000, { essential: false, name: 'Spotify' })] }))
    expect(out.find((x) => x.id === 'non-essential')!.basis).toMatch(/Netflix.*Spotify/)
  })

  it('report recurring expense increases', () => {
    const r = expense(69_900, { name: 'Fibre', previousAmountCents: 64_900, amountChangedOn: '2026-10-03' })
    const i = generateInsights(input({ rules: [salary(), r] })).find((x) => x.id === 'increases')!
    expect(i.title).toMatch(/R\s50,00 a month/)
    expect(i.basis).toMatch(/Fibre: R\s649,00 → R\s699,00 on 03\/10\/2026/)
  })

  it('point out income dependence and name a recurring idea', () => {
    const i = generateInsights(input({ rules: [salary()], recurringIdea: 'Website care plans' })).find((x) => x.id === 'concentration')!
    expect(i.title).toMatch(/100% of your income comes from Salary/)
    expect(i.detail).toMatch(/website care plans/)
  })

  it('do not flag dependence when income is diversified', () => {
    const second = rule({ kind: 'income', name: 'Retainer', amountCents: 400_000, startDate: '2026-01-15' })
    expect(ids(input({ rules: [salary(), second] }))).not.toContain('concentration')
  })

  it('warn about payments due before income arrives', () => {
    const rent = rule({ kind: 'expense', amountCents: 500_000, startDate: '2026-01-01' })
    const i = generateInsights(input({ rules: [salary(), rent] })).find((x) => x.id === 'before-payday')!
    expect(i.title).toMatch(/R\s5\s000,00 falls due before income arrives/)
  })

  it('never mention day-to-day spending categories it does not track', () => {
    const txs = [tx({ kind: 'expense', amountCents: 900_000, date: '2026-12-02', categoryId: 'exp-groceries' })]
    const text = JSON.stringify(generateInsights(input({ rules: [salary(), expense(100_000)], transactions: txs })))
    expect(text).not.toMatch(/grocer|food|entertainment/i)
  })

  it('celebrate an opportunity with real profit', () => {
    const o: Opportunity = { id: 'o1', name: 'Websites', description: '', skills: [], startupCost: '', timeCommitment: '', earningModel: '', difficulty: 'Beginner', firstSteps: [], status: 'earning', ...stamp }
    const txs = [tx({ kind: 'income', amountCents: 500_000, date: '2026-11-01', opportunityId: 'o1' }), tx({ kind: 'expense', amountCents: 20_000, date: '2026-11-01', opportunityId: 'o1' })]
    expect(generateInsights(input({ opportunities: [o], transactions: txs })).find((x) => x.id === 'opp-o1')!.title).toMatch(/R\s4\s800,00 profit/)
  })
})
