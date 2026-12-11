import { describe, expect, it } from 'vitest'
import type { IncomeProfile, Opportunity } from '@/db/schema'
import {
  DEFAULT_PROFILE, OPPORTUNITY_CATALOG, WEIGHTS, catalogItem, costValue, financialContext, highlights, needsReassessment, nextTask,
  parseProfile, progress, project, projectFromCatalog, recommend, scenarios, scoreOpportunity, skillMatch, speedValue, tasksFromGuide,
  trackerTotals, workNext, type FinancialContext,
} from '@/lib/opportunities'
import { rule, stamp, tx } from './fixtures'

const NO_MONEY: FinancialContext = { spareMonthlyCents: null, explanation: '' }
const profile = (p: Partial<IncomeProfile> = {}): IncomeProfile => ({ ...DEFAULT_PROFILE, ...p })
const item = (key: string) => catalogItem(key)!
const opp = (p: Partial<Opportunity>): Opportunity => ({
  id: 'o1', name: 'x', description: '', skills: [], startupCost: '', timeCommitment: '', earningModel: '', difficulty: 'Beginner', firstSteps: [], status: 'in-progress', ...stamp, ...p,
})

describe('catalogue', () => {
  it('weights add up to 100', () => {
    expect(Object.values(WEIGHTS).reduce((a, b) => a + b, 0)).toBe(100)
  })

  it('every opportunity has its own complete, non-generic guide', () => {
    const firstTasks = new Set<string>()
    for (const c of OPPORTUNITY_CATALOG) {
      expect(c.stages.length, c.key).toBeGreaterThanOrEqual(5)
      for (const s of c.stages) expect(s.tasks.length, `${c.key}/${s.title}`).toBeGreaterThanOrEqual(2)
      expect(c.outreach.message.length, c.key).toBeGreaterThan(150)
      expect(c.resources.length, c.key).toBeGreaterThan(0)
      expect(c.validate, c.key).toMatch(/validat|uncertain/i)
      expect(c.volumes[0]).toBeLessThan(c.volumes[2])
      for (const r of Object.values(c.ratings)) expect(r >= 1 && r <= 5).toBe(true)
      for (const k of c.complements) expect(catalogItem(k), `${c.key} → ${k}`).toBeDefined()
      firstTasks.add(c.stages[0]!.tasks[0]!)
    }
    expect(firstTasks.size).toBe(OPPORTUNITY_CATALOG.length) // no reused plans
    expect(new Set(OPPORTUNITY_CATALOG.map((c) => c.key)).size).toBe(OPPORTUNITY_CATALOG.length)
  })

  it('keeps the keys saved by earlier versions, so existing projects still link to their guide', () => {
    for (const k of ['small-business-websites', 'site-maintenance', 'landing-pages', 'automation-services', 'internal-tools', 'ai-integration', 'freelance-dev', 'digital-products', 'micro-saas', 'technical-tutoring']) {
      expect(catalogItem(k), k).toBeDefined()
    }
  })
})

describe('profile', () => {
  it('falls back to the starting profile when the stored value is missing or invalid', () => {
    expect(parseProfile(undefined)).toEqual(DEFAULT_PROFILE)
    expect(parseProfile({ skills: 'React' })).toEqual(DEFAULT_PROFILE)
    const p = profile({ hoursPerWeek: 3 })
    expect(parseProfile(p)).toEqual(p)
  })

  it('weights skill match by level and matches names case-insensitively', () => {
    const p = profile({ skills: [{ name: 'react', level: 'advanced', enjoy: false, improve: false }, { name: 'SQL', level: 'beginner', enjoy: false, improve: false }] })
    const m = skillMatch(['React', 'SQL', 'Python'], p)
    expect(m.fit).toBeCloseTo((1 + 0.5) / 3)
    expect(m.missing).toEqual(['Python'])
    expect(m.matched.map((x) => x.level)).toEqual(['advanced', 'beginner'])
  })
})

describe('scoring', () => {
  it('produces a 0–100 score that equals its explained factors plus adjustments', () => {
    for (const c of OPPORTUNITY_CATALOG) {
      const s = scoreOpportunity(c, DEFAULT_PROFILE, NO_MONEY)
      const sum = s.factors.reduce((t, f) => t + f.points, 0) + s.adjustments.reduce((t, a) => t + a.points, 0)
      expect(s.score).toBe(Math.max(0, Math.min(100, Math.round(sum))))
      for (const f of s.factors) expect(f.reason.length, `${c.key}.${f.key}`).toBeGreaterThan(5)
    }
  })

  it('cost and speed curves reward cheap, fast starts', () => {
    expect(costValue(0, 0)).toBe(1)
    expect(costValue(50_000, 100_000)).toBe(0.75)
    expect(costValue(100_000, 0)).toBe(0)
    expect(costValue(200_000, 100_000)).toBeLessThan(costValue(100_000, 100_000))
    expect(speedValue(2)).toBeGreaterThan(speedValue(20))
  })

  it('lacking the skills lowers the score', () => {
    const none = profile({ skills: [] })
    expect(scoreOpportunity(item('ai-integration'), none, NO_MONEY).score).toBeLessThan(scoreOpportunity(item('ai-integration'), DEFAULT_PROFILE, NO_MONEY).score)
  })

  it('beginner level scores lower than advanced for the same skills', () => {
    const at = (level: 'beginner' | 'advanced') => profile({ skills: DEFAULT_PROFILE.skills.map((s) => ({ ...s, level })) })
    expect(scoreOpportunity(item('reporting-dashboards'), at('beginner'), NO_MONEY).score).toBeLessThan(scoreOpportunity(item('reporting-dashboards'), at('advanced'), NO_MONEY).score)
  })

  it('penalises activities you avoid and rewards services you are comfortable selling', () => {
    const base = scoreOpportunity(item('technical-tutoring'), profile({ services: [] }), NO_MONEY).score
    expect(scoreOpportunity(item('technical-tutoring'), profile({ services: [], avoid: ['Teaching'] }), NO_MONEY).score).toBe(base - 8)
    expect(scoreOpportunity(item('technical-tutoring'), profile({ services: ['Tutoring and mentoring'] }), NO_MONEY).score).toBe(base + 4)
  })

  it('few available hours lower opportunities that need more time', () => {
    expect(scoreOpportunity(item('micro-saas'), profile({ hoursPerWeek: 3 }), NO_MONEY).score).toBeLessThan(scoreOpportunity(item('micro-saas'), profile({ hoursPerWeek: 15 }), NO_MONEY).score)
  })
})

describe('personalised recommendations', () => {
  it('ranks highest first and prioritises feasibility over earning potential', () => {
    const r = recommend(DEFAULT_PROFILE, NO_MONEY)
    expect(r.map((x) => x.score)).toEqual([...r.map((x) => x.score)].sort((a, b) => b - a))
    // The highest-upside but slowest, costliest idea is not near the top.
    expect(r.findIndex((x) => x.item.key === 'micro-saas')).toBeGreaterThan(5)
  })

  it('with no spare money, prefers opportunities that need no start-up cost', () => {
    const broke: FinancialContext = { spareMonthlyCents: -50_000, explanation: '' }
    const s = scoreOpportunity(item('ai-integration'), DEFAULT_PROFILE, broke)
    expect(s.adjustments.some((a) => a.points === -10 && /no spare money/.test(a.label))).toBe(true)
    expect(highlights(recommend(DEFAULT_PROFILE, broke))[1]!.scored.item.startupCostCents).toBe(0)
  })

  it('only uses cash flow when income has been entered', () => {
    expect(financialContext([], null).spareMonthlyCents).toBeNull()
    const ctx = financialContext([rule({ kind: 'income', amountCents: 2_000_000 }), rule({ kind: 'expense', amountCents: 1_500_000 })], 300_000)
    expect(ctx.spareMonthlyCents).toBe(200_000)
  })

  it('suggests complementary opportunities when one already earns, and flags tracked ones', () => {
    const web = opp({ id: 'w', catalogKey: 'small-business-websites', status: 'earning' })
    const history = { opportunities: [web], transactions: [tx({ kind: 'income', amountCents: 300_000, date: '2026-11-01', opportunityId: 'w' })] }
    const r = recommend(DEFAULT_PROFILE, NO_MONEY, history)
    const care = r.find((x) => x.item.key === 'site-maintenance')!
    expect(care.adjustments.some((a) => a.points > 0 && /already earns/.test(a.label))).toBe(true)
    expect(r.find((x) => x.item.key === 'small-business-websites')!.tracked).toBe(true)
    expect(highlights(r).every((h) => h.scored.item.key !== 'small-business-websites')).toBe(true)
  })

  it('lowers opportunities you abandoned before', () => {
    const before = scoreOpportunity(item('landing-pages'), DEFAULT_PROFILE, NO_MONEY).score
    const after = scoreOpportunity(item('landing-pages'), DEFAULT_PROFILE, NO_MONEY, { opportunities: [opp({ catalogKey: 'landing-pages', status: 'abandoned' })], transactions: [] }).score
    expect(after).toBe(before - 10)
  })

  it('dashboard picks are consistent with their titles', () => {
    const r = recommend(DEFAULT_PROFILE, NO_MONEY)
    const picks = highlights(r)
    const [best, cheapest, fastest] = picks
    const others = r.filter((x) => x !== best!.scored)
    expect(best!.scored).toBe(r[0])
    expect(cheapest!.scored.item.startupCostCents).toBe(Math.min(...others.map((x) => x.item.startupCostCents)))
    expect(new Set(picks.map((p) => p.scored)).size).toBe(4) // four different suggestions
    expect(fastest!.scored.item.weeksToFirstIncome).toBe(Math.min(...others.filter((x) => x !== cheapest!.scored).map((x) => x.item.weeksToFirstIncome)))
  })
})

describe('financial projections', () => {
  it('separates revenue, expenses and net profit in integer cents', () => {
    const r = project({ pricePerCustomerCents: 300_000, customersPerMonth: 2, costPerCustomerCents: 10_000, fixedMonthlyCents: 5_000, hoursPerCustomer: 20, startupCostCents: 30_000 })
    expect(r).toEqual({ revenue: 600_000, expenses: 25_000, net: 575_000, hours: 40, netPerHour: 14_375, paybackMonths: 1 })
  })

  it('handles fractional volumes, no start-up cost and loss-making assumptions', () => {
    expect(project({ pricePerCustomerCents: 1_500_000, customersPerMonth: 0.5, costPerCustomerCents: 0, fixedMonthlyCents: 0, hoursPerCustomer: 60, startupCostCents: 0 }))
      .toMatchObject({ revenue: 750_000, hours: 30, paybackMonths: 0 })
    expect(project({ pricePerCustomerCents: 0, customersPerMonth: 0, costPerCustomerCents: 0, fixedMonthlyCents: 10_000, hoursPerCustomer: 0, startupCostCents: 5_000 }))
      .toMatchObject({ net: -10_000, netPerHour: null, paybackMonths: null })
  })

  it('reproduces the illustrative 1 / 2 / 4 website scenarios', () => {
    const s = scenarios(item('small-business-websites'), { ...item('small-business-websites').defaults, fixedMonthlyCents: 0 })
    expect(s.map((x) => [x.name, x.customersPerMonth, x.revenue])).toEqual([['Conservative', 1, 300_000], ['Moderate', 2, 600_000], ['Ambitious', 4, 1_200_000]])
  })
})

describe('execution tracker', () => {
  const c = item('small-business-websites')

  it('turns a guide into stage-tagged tasks and a new project', () => {
    const tasks = tasksFromGuide(c)
    expect(tasks).toHaveLength(c.stages.reduce((n, s) => n + s.tasks.length, 0))
    expect(tasks[0]).toMatchObject({ stage: 0, done: false })
    expect(tasks.at(-1)!.stage).toBe(c.stages.length - 1)
    const p = projectFromCatalog(c)
    expect(p.status).toBe('not-started')
    expect(p.estimatedCostCents).toBe(c.startupCostCents)
    expect(p.estimatedMonthlyCents).toBe(project(c.defaults).revenue)
  })

  it('calculates progress and picks the next task (due date first, then plan order)', () => {
    const t = (id: string, done: boolean, dueDate?: string) => ({ id, text: id, done, dueDate })
    expect(progress([])).toBeNull()
    expect(progress([t('a', true), t('b', false), t('c', false)])).toBe(33)
    expect(nextTask([t('a', true), t('b', false), t('c', false)])!.id).toBe('b')
    expect(nextTask([t('a', false), t('b', false, '2026-12-20'), t('c', false, '2026-12-15')])!.id).toBe('c')
    expect(nextTask([t('a', true)])).toBeUndefined()
  })

  it('lists next work only from active projects', () => {
    const tasks = [{ id: 'x', text: 'x', done: false }]
    const list = workNext([opp({ id: 'a', tasks }), opp({ id: 'b', status: 'paused', tasks }), opp({ id: 'c', status: 'abandoned', tasks })])
    expect(list.map((w) => w.opportunity.id)).toEqual(['a'])
  })

  it('totals actual income, costs and profit across projects', () => {
    const txs = [tx({ kind: 'income', amountCents: 500_000, date: '2026-11-01', opportunityId: 'a' }), tx({ kind: 'expense', amountCents: 20_000, date: '2026-11-01', opportunityId: 'b' })]
    expect(trackerTotals([opp({ id: 'a', status: 'earning' }), opp({ id: 'b', status: 'paused' })], txs)).toEqual({ revenue: 500_000, costs: 20_000, profit: 480_000, active: 1 })
  })

  it('asks you to reassess spending with no income', () => {
    const cost = tx({ kind: 'expense', amountCents: 80_000, date: '2026-12-01', opportunityId: 'o1' })
    const recent = opp({ createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' })
    expect(needsReassessment(recent, [cost], '2026-12-11')).toBeNull()
    expect(needsReassessment({ ...recent, estimatedCostCents: 50_000 }, [cost], '2026-12-11')).toMatch(/no income/)
    expect(needsReassessment(opp({}), [cost], '2026-12-11')).toMatch(/two months/) // created 2026-01-01
    expect(needsReassessment(opp({}), [cost, tx({ kind: 'income', amountCents: 1, date: '2026-12-02', opportunityId: 'o1' })], '2026-12-11')).toBeNull()
  })
})
