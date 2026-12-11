import { describe, expect, it } from 'vitest'
import type { IncomeProfile, Opportunity } from '@/db/schema'
import {
  DEFAULT_PROFILE, DEMO_PROFILE, NO_FILTERS, OPPORTUNITY_CATALOG, WEIGHTS, catalogItem, costValue, dashboardSummary, financialContext, isLongTerm, longTermValue, matchesFilters, needsReassessment, nextAction, nextTask, opportunityFinance, opportunityNextStep, picks,
  parseProfile, progress, project, projectFromCatalog, recommend, scenarios, scoreOpportunity, skillMatch, speedValue, tasksFromGuide,
  trackerTotals, workNext, type FinancialContext,
} from '@/lib/opportunities'
import { rule, stamp, tx } from './fixtures'
import type { Prospect } from '@/db/schema'
import { PLAYBOOKS, acquisitionStep } from '@/lib/acquisition'
import { milestoneProgress } from '@/lib/milestones'

const NO_MONEY: FinancialContext = { spareMonthlyCents: null, explanation: '' }
const profile = (p: Partial<IncomeProfile> = {}): IncomeProfile => ({ ...DEMO_PROFILE, ...p })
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
      const s = scoreOpportunity(c, DEMO_PROFILE, NO_MONEY)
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
    expect(scoreOpportunity(item('ai-integration'), none, NO_MONEY).score).toBeLessThan(scoreOpportunity(item('ai-integration'), DEMO_PROFILE, NO_MONEY).score)
  })

  it('beginner level scores lower than advanced for the same skills', () => {
    const at = (level: 'beginner' | 'advanced') => profile({ skills: DEMO_PROFILE.skills.map((s) => ({ ...s, level })) })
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
    const r = recommend(DEMO_PROFILE, NO_MONEY)
    expect(r.map((x) => x.score)).toEqual([...r.map((x) => x.score)].sort((a, b) => b - a))
    // The highest-upside but slowest, costliest idea is not near the top.
    expect(r.findIndex((x) => x.item.key === 'micro-saas')).toBeGreaterThan(5)
  })

  it('with no spare money, prefers opportunities that need no start-up cost', () => {
    const broke: FinancialContext = { spareMonthlyCents: -50_000, explanation: '' }
    const s = scoreOpportunity(item('ai-integration'), DEMO_PROFILE, broke)
    expect(s.adjustments.some((a) => a.points === -10 && /no spare money/.test(a.label))).toBe(true)
    expect(picks(recommend(DEMO_PROFILE, broke))[0]!.scored.item.startupCostCents).toBe(0)
  })

  it('only uses cash flow when income has been entered', () => {
    expect(financialContext([], null).spareMonthlyCents).toBeNull()
    const ctx = financialContext([rule({ kind: 'income', amountCents: 2_000_000 }), rule({ kind: 'expense', amountCents: 1_500_000 })], 300_000)
    expect(ctx.spareMonthlyCents).toBe(200_000)
  })

  it('suggests complementary opportunities when one already earns, and flags tracked ones', () => {
    const web = opp({ id: 'w', catalogKey: 'small-business-websites', status: 'earning' })
    const history = { opportunities: [web], transactions: [tx({ kind: 'income', amountCents: 300_000, date: '2026-11-01', opportunityId: 'w' })] }
    const r = recommend(DEMO_PROFILE, NO_MONEY, history)
    const care = r.find((x) => x.item.key === 'site-maintenance')!
    expect(care.adjustments.some((a) => a.points > 0 && /already earns/.test(a.label))).toBe(true)
    expect(r.find((x) => x.item.key === 'small-business-websites')!.tracked).toBe(true)
    expect(picks(r).every((h) => h.scored.item.key !== 'small-business-websites')).toBe(true)
  })

  it('lowers opportunities you abandoned before', () => {
    const before = scoreOpportunity(item('landing-pages'), DEMO_PROFILE, NO_MONEY).score
    const after = scoreOpportunity(item('landing-pages'), DEMO_PROFILE, NO_MONEY, { opportunities: [opp({ catalogKey: 'landing-pages', status: 'abandoned' })], transactions: [] }).score
    expect(after).toBe(before - 10)
  })

  it('gives three different picks, each consistent with its title', () => {
    const r = recommend(DEMO_PROFILE, NO_MONEY)
    const [start, fastest, longTerm] = picks(r)
    expect([start!.kind, fastest!.kind, longTerm!.kind]).toEqual(['start-now', 'fastest', 'long-term'])
    expect(new Set([start!.scored, fastest!.scored, longTerm!.scored]).size).toBe(3)
    // Fastest: no capable alternative (half the skills or more) that isn't already picked is quicker.
    const capable = r.filter((x) => x !== start!.scored && x.factors.find((f) => f.key === 'skills')!.value >= 0.5)
    expect(fastest!.scored.item.weeksToFirstIncome).toBe(Math.min(...capable.map((x) => x.item.weeksToFirstIncome)))
    const rest = r.filter((x) => x !== start!.scored && x !== fastest!.scored)
    expect(longTermValue(longTerm!.scored)).toBe(Math.max(...rest.map(longTermValue)))
    for (const p of [start, fastest, longTerm]) expect(p!.why.length).toBeGreaterThan(40)
  })

  it('never recommends what you already pursue, and returns nothing when everything is tracked', () => {
    const all = OPPORTUNITY_CATALOG.map((c, i) => opp({ id: `o${i}`, catalogKey: c.key }))
    expect(picks(recommend(DEMO_PROFILE, NO_MONEY, { opportunities: all, transactions: [] }))).toEqual([])
  })
})

describe('discover', () => {
  it('covers every requested category, each with its own playbook and challenges', () => {
    const cats = new Set(OPPORTUNITY_CATALOG.map((c) => c.category))
    for (const c of ['Small business websites', 'Business automation', 'Custom software development', 'Digital products', 'Other income']) expect(cats.has(c as never), c).toBe(true)
    for (const c of OPPORTUNITY_CATALOG) {
      expect(c.challenges.length, c.key).toBeGreaterThanOrEqual(2)
      expect(PLAYBOOKS[c.playbook], c.key).toBeDefined()
    }
  })

  it('treats digital products as long term and filters on every dimension', () => {
    expect(OPPORTUNITY_CATALOG.filter((c) => c.category === 'Digital products').every(isLongTerm)).toBe(true)
    const keys = (f: Partial<typeof NO_FILTERS>) => OPPORTUNITY_CATALOG.filter((c) => matchesFilters(c, { ...NO_FILTERS, ...f })).map((c) => c.key)
    expect(keys({})).toHaveLength(OPPORTUNITY_CATALOG.length)
    expect(keys({ cost: 'free' }).every((k) => catalogItem(k)!.startupCostCents === 0)).toBe(true)
    expect(keys({ cost: 'under-500' })).toContain('small-business-websites')
    expect(keys({ difficulty: 'Advanced' })).toEqual(['micro-saas'])
    expect(keys({ time: 'up-to-4' }).every((k) => catalogItem(k)!.minHoursPerWeek <= 4)).toBe(true)
    expect(keys({ model: 'Monthly retainer' })).toContain('site-maintenance')
    expect(keys({ model: 'Monthly retainer' }).every((k) => catalogItem(k)!.incomeModel === 'Monthly retainer')).toBe(true)
    expect(keys({ reach: 'local' }).every((k) => catalogItem(k)!.reach !== 'international')).toBe(true)
    expect(keys({ reach: 'international' })).not.toContain('product-photography')
    expect(keys({ search: 'EXCEL' })).toEqual(expect.arrayContaining(['spreadsheet-systems', 'data-cleanup-reporting']))
    expect(keys({ search: 'zzz-nothing' })).toEqual([])
    expect(keys({ horizon: 'short' }).every((k) => catalogItem(k)!.weeksToFirstIncome <= 6)).toBe(true)
    expect(keys({ category: 'Business automation', horizon: 'long' })).toEqual(['ai-integration'])
  })
})

describe('first-customer workflow', () => {
  const lead = (stage: Prospect['stage']): Prospect => ({ id: stage, name: stage, stage, updatedOn: '2026-12-01' })

  it('places you on the step of your furthest lead; lost leads are not progress', () => {
    expect(acquisitionStep([])).toBe(0)
    expect(acquisitionStep([lead('identified')])).toBe(1)
    expect(acquisitionStep([lead('identified'), lead('contacted')])).toBe(3)
    expect(acquisitionStep([lead('proposal')])).toBe(4)
    expect(acquisitionStep([lead('lost')])).toBe(0)
    expect(acquisitionStep([lead('won'), lead('lost')])).toBe(5)
  })

  it('has five steps and every template for each playbook, adapted to the buyer', () => {
    for (const pb of Object.values(PLAYBOOKS)) {
      expect(pb.steps).toHaveLength(5)
      for (const t of [pb.followUp, pb.interested, pb.proposal]) expect(t.length).toBeGreaterThan(80)
    }
    expect(PLAYBOOKS.learner.steps[0].points.join(' ')).not.toEqual(PLAYBOOKS['local-business'].steps[0].points.join(' '))
  })

  it('suggests the next playbook step for an opportunity with no income yet', () => {
    const o = opp({ catalogKey: 'technical-tutoring', status: 'finding-customers', tasks: [] })
    expect(opportunityNextStep(o, [], '2026-12-11').title).toMatch(/^Identify potential customers/)
    expect(opportunityNextStep({ ...o, prospects: [lead('researched')] }, [], '2026-12-11').title).toMatch(/^Prepare an offer/)
    expect(opportunityNextStep({ ...o, prospects: [{ ...lead('won'), name: 'Sipho' }] }, [], '2026-12-11').title).toMatch(/Sipho/)
    // While still preparing, finish the preparation task first.
    const prep = opp({ catalogKey: 'technical-tutoring', status: 'preparing', tasks: [{ id: 'a', text: 'Write the price list', stage: 0, done: false }] })
    expect(opportunityNextStep(prep, [], '2026-12-11').title).toBe('Write the price list')
    // Custom ideas use the playbook for their category.
    expect(opportunityNextStep(opp({ category: 'Digital products', tasks: [] }), [], '2026-12-11').detail).toBe(PLAYBOOKS.product.steps[0].points[0])
  })
})

describe('opportunity tracking', () => {
  const T = '2026-12-11'
  const o = opp({ id: 'w', outstanding: [{ id: 'x', customer: 'Salon', amountCents: 40_000, dueDate: '2026-12-01' }, { id: 'y', customer: 'Gym', amountCents: 10_000 }], hoursInvested: 10 })
  const txs = [
    tx({ kind: 'income', amountCents: 100_000, date: '2026-11-01', opportunityId: 'w', customer: 'Salon' }),
    tx({ kind: 'income', amountCents: 50_000, date: '2026-12-01', opportunityId: 'w', customer: ' salon ' }),
    tx({ kind: 'income', amountCents: 30_000, date: '2026-12-02', opportunityId: 'w', customer: 'Plumber' }),
    tx({ kind: 'income', amountCents: 20_000, date: '2026-12-03', opportunityId: 'w' }),
    tx({ kind: 'income', amountCents: 99_000, date: '2026-12-31', opportunityId: 'w', customer: 'Future' }), // not yet received
    tx({ kind: 'expense', amountCents: 30_000, date: '2026-10-01', opportunityId: 'w', startup: true }),
    tx({ kind: 'expense', amountCents: 5_000, date: '2026-11-01', opportunityId: 'w' }),
    tx({ kind: 'income', amountCents: 70_000, date: '2026-11-01', opportunityId: 'other' }),
  ]

  it('tracks income, outstanding, expenses, profit, customers and time independently', () => {
    const f = opportunityFinance(o, txs, T)
    expect(f).toMatchObject({ revenue: 200_000, costs: 35_000, startupCosts: 30_000, profit: 165_000, outstanding: 50_000, customers: 2, repeatCustomers: 1, unnamedPayments: 1, hours: 10, profitPerHour: 16_500 })
    expect(f.avgPerCustomer).toBe(90_000) // R1 800 named income ÷ 2 customers
    expect(f.overdue.map((x) => x.id)).toEqual(['x'])
  })

  it('handles an opportunity with nothing recorded', () => {
    expect(opportunityFinance(opp({}), [], T)).toMatchObject({ revenue: 0, profit: 0, customers: 0, avgPerCustomer: null, profitPerHour: null, outstanding: 0 })
  })

  it('summarises the dashboard counts, tasks and upcoming deadlines', () => {
    const r = recommend(DEMO_PROFILE, NO_MONEY)
    const opps = [
      opp({ id: 'a', status: 'earning', catalogKey: 'landing-pages', tasks: [{ id: '1', text: 'one', done: true }, { id: '2', text: 'two', done: false, dueDate: '2026-12-20' }, { id: '3', text: 'far', done: false, dueDate: '2027-03-01' }], outstanding: [{ id: 'x', customer: 'C', amountCents: 5_000, dueDate: '2026-12-15' }] }),
      opp({ id: 'b', status: 'completed', tasks: [{ id: '4', text: 'ignored', done: false }] }),
    ]
    const s = dashboardSummary(opps, ['landing-pages', 'micro-saas', 'nope'], r, T)
    expect(s).toMatchObject({ saved: 1, active: 1, earning: 1, completed: 1, tasksDone: 1, tasksRemaining: 2, outstanding: 5_000 })
    expect(s.deadlines.map((d) => d.date)).toEqual(['2026-12-15', '2026-12-20'])
  })

  it('next action: chases overdue money first, then starts the best pick when nothing is active', () => {
    const ms = milestoneProgress([], T)
    const r = recommend(DEMO_PROFILE, NO_MONEY)
    expect(nextAction({ opps: [o], txs, saved: [], picks: picks(r), milestone: ms, today: T })!.title).toMatch(/owed by Salon/)
    const fresh = nextAction({ opps: [], txs: [], saved: [], picks: picks(r), milestone: ms, today: T })!
    expect(fresh.catalogKey).toBe(picks(r)[0]!.scored.item.key)
    expect(nextAction({ opps: [], txs: [], saved: ['micro-saas'], picks: picks(r), milestone: ms, today: T })!.title).toMatch(/subscription/i)
    expect(fresh.detail).toMatch(/R 500|R500/)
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
