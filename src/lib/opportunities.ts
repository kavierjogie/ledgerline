/**
 * The income-opportunity engine: deterministic, offline, explainable. It scores each catalogue
 * opportunity against the user's profile, their recurring cash flow (when entered) and their own
 * opportunity history. Nothing here comes from live market research: catalogue figures are
 * illustrative South African assumptions (2026) that the user must validate.
 */
import { type IncomeProfile, type Opportunity, type OpportunityStatus, type OpportunityTask, type ProjectionAssumptions, type RecurringRule, type SkillLevel, type Transaction } from '@/db/schema'
import { opportunityResults, summarise } from './cashflow'
import { addDaysISO, type ISODate } from './dates'
import { formatMoney, type Cents } from './money'
import { OPPORTUNITY_CATALOG, type CatalogItem } from './opportunityCatalog'
export { DEFAULT_PROFILE, parseProfile } from './profile'

export { OPPORTUNITY_CATALOG, type CatalogItem }
export const catalogItem = (key?: string) => OPPORTUNITY_CATALOG.find((c) => c.key === key)

// ── Profile ─────────────────────────────────────────────────────────────────────────────────

const LEVEL_WEIGHT: Record<SkillLevel, number> = { beginner: 0.5, intermediate: 0.8, advanced: 1 }
const norm = (s: string) => s.trim().toLowerCase()

export function skillMatch(required: readonly string[], profile: IncomeProfile) {
  const have = new Map(profile.skills.map((s) => [norm(s.name), s]))
  const matched = required.flatMap((r) => { const s = have.get(norm(r)); return s ? [{ name: r, level: s.level }] : [] })
  const missing = required.filter((r) => !have.has(norm(r)))
  const fit = required.length ? matched.reduce((t, m) => t + LEVEL_WEIGHT[m.level], 0) / required.length : 1
  return { fit, matched, missing }
}

// ── Financial context (only from data the user has entered) ─────────────────────────────────

export interface FinancialContext {
  /** Expected monthly money left after recurring commitments (and everyday spending, if estimated). null = unknown. */
  spareMonthlyCents: Cents | null
  explanation: string
}

export function financialContext(rules: readonly RecurringRule[], everydaySpending: Cents | null): FinancialContext {
  if (!rules.some((r) => r.active && r.kind === 'income')) {
    return { spareMonthlyCents: null, explanation: 'No regular income entered, so your cash flow is not used. Only your stated start-up budget limits costs.' }
  }
  const s = summarise(rules, everydaySpending)
  const spare = s.savingsCapacity ?? s.remaining
  return {
    spareMonthlyCents: spare,
    explanation: s.savingsCapacity !== null
      ? `${formatMoney(spare)} a month left after recurring commitments and your everyday-spending estimate.`
      : `${formatMoney(spare)} a month left after recurring commitments (everyday spending not estimated, so the real figure is lower).`,
  }
}

// ── Scoring ─────────────────────────────────────────────────────────────────────────────────

export interface Factor { key: string; label: string; weight: number; value: number; points: number; reason: string }
export interface Adjustment { label: string; points: number }
export interface Scored {
  item: CatalogItem
  score: number
  factors: Factor[]
  adjustments: Adjustment[]
  matched: { name: string; level: SkillLevel }[]
  missing: string[]
  /** Already in My projects and not abandoned. */
  tracked: boolean
}

/** Weights sum to 100. Feasibility (skills, cost, speed, time) carries 65; earning potential only 35. */
export const WEIGHTS = { skills: 25, cost: 15, speed: 15, time: 10, ease: 5, demand: 10, competition: 5, income: 5, recurring: 5, scalability: 5 } as const

const rating = (r: number) => (r - 1) / 4
const ratingWord = (r: number) => ['very low', 'low', 'moderate', 'high', 'very high'][r - 1]

export function speedValue(weeks: number) {
  return weeks <= 2 ? 1 : weeks <= 4 ? 0.85 : weeks <= 8 ? 0.6 : weeks <= 16 ? 0.35 : 0.15
}

/** How affordable the start-up cost is against what you can spend (0–1). */
export function costValue(cost: Cents, available: Cents) {
  if (cost === 0) return 1
  if (available <= 0) return 0
  return cost <= available ? 1 - 0.5 * (cost / available) : 0.25 * (available / cost)
}

export interface History { opportunities: readonly Opportunity[]; transactions: readonly Transaction[] }

export function scoreOpportunity(item: CatalogItem, profile: IncomeProfile, ctx: FinancialContext, history: History = { opportunities: [], transactions: [] }): Scored {
  const { fit, matched, missing } = skillMatch(item.skills, profile)
  const available = ctx.spareMonthlyCents !== null ? Math.max(0, Math.min(profile.startupBudgetCents, ctx.spareMonthlyCents)) : profile.startupBudgetCents
  const cost = costValue(item.startupCostCents, available)
  const time = item.minHoursPerWeek <= profile.hoursPerWeek ? 1 : profile.hoursPerWeek / item.minHoursPerWeek
  const ease = { Beginner: 1, Intermediate: 0.65, Advanced: 0.3 }[item.difficulty]
  const r = item.ratings

  const f = (key: keyof typeof WEIGHTS, label: string, value: number, reason: string): Factor =>
    ({ key, label, weight: WEIGHTS[key], value, points: WEIGHTS[key] * value, reason })
  const factors = [
    f('skills', 'Skill match', fit, matched.length
      ? `You have ${matched.map((m) => `${m.name} (${m.level})`).join(', ')}${missing.length ? `; missing ${missing.join(', ')}` : ''}.`
      : `None of the core skills (${item.skills.join(', ')}) are in your profile.`),
    f('cost', 'Start-up cost', cost, item.startupCostCents === 0
      ? 'Can start with no money up front.'
      : `Needs about ${formatMoney(item.startupCostCents)} against ${formatMoney(available)} you can spend${ctx.spareMonthlyCents !== null && ctx.spareMonthlyCents < profile.startupBudgetCents ? ' (limited by your monthly cash flow)' : ' (your start-up budget)'}.`),
    f('speed', 'Time to first income', speedValue(item.weeksToFirstIncome), `Realistically about ${item.weeksToFirstIncome} weeks before the first payment, if you work the plan.`),
    f('time', 'Fits your available hours', time, time === 1
      ? `Needs about ${item.minHoursPerWeek} h/week; you have ${profile.hoursPerWeek}.`
      : `Needs about ${item.minHoursPerWeek} h/week but you have ${profile.hoursPerWeek}, so progress will be slower.`),
    f('ease', 'Ease of getting started', ease, `${item.difficulty} difficulty.`),
    f('demand', 'Demand / finding customers', rating(r.demand), `${ratingWord(r.demand)} demand (catalogue estimate; validate it).`),
    f('competition', 'Competition', rating(r.competition), `${ratingWord(6 - r.competition)} competition.`),
    f('income', 'Income potential', rating(r.income), `${ratingWord(r.income)} income per hour of work once established.`),
    f('recurring', 'Recurring income', rating(r.recurring), `${ratingWord(r.recurring)} chance of income that repeats each month.`),
    f('scalability', 'Long-term scalability', rating(r.scalability), `${ratingWord(r.scalability)} ability to grow beyond your own hours.`),
  ]

  // Personal adjustments, each stated so the user can see why.
  const adjustments: Adjustment[] = []
  const avoided = item.activities.filter((a) => profile.avoid.includes(a))
  if (avoided.length) adjustments.push({ label: `Involves things you prefer to avoid: ${avoided.join(', ')}`, points: -8 * Math.min(2, avoided.length) })
  if (profile.services.includes(item.service)) adjustments.push({ label: `${item.service} is a service you're comfortable selling`, points: 4 })
  if (profile.workModes.length && !item.modes.some((m) => profile.workModes.includes(m))) adjustments.push({ label: `Doesn't match your preferred way of working (${profile.workModes.join(', ')})`, points: -10 })
  if (ctx.spareMonthlyCents !== null && ctx.spareMonthlyCents <= 0 && item.startupCostCents > 0) adjustments.push({ label: 'Your recurring commitments leave no spare money, and this needs money up front', points: -10 })

  const mine = history.opportunities.filter((o) => o.catalogKey === item.key)
  if (mine.some((o) => o.status === 'abandoned') && !mine.some((o) => o.status !== 'abandoned')) adjustments.push({ label: 'You abandoned this opportunity before', points: -10 })
  const earning = history.opportunities.filter((o) => o.status === 'earning' && o.catalogKey !== item.key && opportunityResults(o.id, history.transactions).revenue > 0)
  const earningItems = earning.map((o) => catalogItem(o.catalogKey)).filter((c): c is CatalogItem => !!c)
  const complement = earningItems.find((c) => c.complements.includes(item.key) || item.complements.includes(c.key))
  if (complement) adjustments.push({ label: `Builds on what already earns for you (${complement.name})`, points: 6 })
  else if (earningItems.some((c) => c.service === item.service)) adjustments.push({ label: `Overlaps with a ${item.service.toLowerCase()} service you already earn from`, points: -4 })

  const raw = factors.reduce((s, x) => s + x.points, 0) + adjustments.reduce((s, a) => s + a.points, 0)
  return {
    item, factors, adjustments, matched, missing,
    score: Math.max(0, Math.min(100, Math.round(raw))),
    tracked: mine.some((o) => o.status !== 'abandoned'),
  }
}

export function recommend(profile: IncomeProfile, ctx: FinancialContext, history?: History, catalog: readonly CatalogItem[] = OPPORTUNITY_CATALOG): Scored[] {
  return catalog.map((c) => scoreOpportunity(c, profile, ctx, history)).sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name))
}

export interface Highlight { title: string; scored: Scored; why: string }

/** The dashboard picks. Only opportunities you aren't already pursuing. */
export function highlights(ranked: readonly Scored[]): Highlight[] {
  const pool = ranked.filter((r) => !r.tracked)
  if (!pool.length) return []
  const best = pool[0]!
  // Each pick prefers an opportunity not already shown, so the four cards offer real alternatives.
  const shown = new Set([best])
  const by = (cmp: (a: Scored, b: Scored) => number) => {
    const rest = pool.filter((p) => !shown.has(p))
    const pick = [...(rest.length ? rest : pool)].sort((a, b) => cmp(a, b) || b.score - a.score)[0]!
    shown.add(pick)
    return pick
  }
  const cheapest = by((a, b) => a.item.startupCostCents - b.item.startupCostCents)
  const fastest = by((a, b) => a.item.weeksToFirstIncome - b.item.weeksToFirstIncome)
  const longTerm = by((a, b) => longTermValue(b) - longTermValue(a))
  return [
    { title: 'Best opportunity to start with', scored: best, why: whyBest(best) },
    { title: 'Lowest cost', scored: cheapest, why: cheapest.item.startupCostCents === 0 ? 'No money needed up front.' : `About ${formatMoney(cheapest.item.startupCostCents)} to start.` },
    { title: 'Fastest route to first income', scored: fastest, why: `First payment possible in about ${fastest.item.weeksToFirstIncome} weeks.` },
    { title: 'Best long-term opportunity', scored: longTerm, why: 'Strongest mix of recurring income, scalability and income potential that you can realistically start.' },
  ]
}

/** Long-term upside, but only counted as far as you can actually get it going. */
const longTermValue = (s: Scored) => (s.item.ratings.recurring + s.item.ratings.scalability + s.item.ratings.income) / 15 * 0.6 + (s.score / 100) * 0.4

/** Plain-language reason built from the factors that contributed most. */
export function whyBest(s: Scored) {
  const strongest = [...s.factors].filter((f) => f.value >= 0.75).sort((a, b) => b.points - a.points).slice(0, 3)
  const plus = s.adjustments.filter((a) => a.points > 0).map((a) => `${a.label}.`)
  const parts = [...strongest.map((f) => f.reason), ...plus]
  return parts.length ? parts.join(' ') : 'Highest overall score from your profile.'
}

// ── Financial projections ───────────────────────────────────────────────────────────────────

export interface ProjectionResult { revenue: Cents; expenses: Cents; net: Cents; hours: number; netPerHour: Cents | null; paybackMonths: number | null }

/** Monthly revenue, expenses and net profit (before tax) from the stated assumptions. */
export function project(a: ProjectionAssumptions): ProjectionResult {
  const revenue = Math.round(a.pricePerCustomerCents * a.customersPerMonth)
  const expenses = Math.round(a.costPerCustomerCents * a.customersPerMonth) + a.fixedMonthlyCents
  const net = revenue - expenses
  const hours = Math.round(a.hoursPerCustomer * a.customersPerMonth * 10) / 10
  return {
    revenue, expenses, net, hours,
    netPerHour: hours > 0 ? Math.round(net / hours) : null,
    paybackMonths: a.startupCostCents === 0 ? 0 : net > 0 ? Math.ceil(a.startupCostCents / net) : null,
  }
}

export const SCENARIOS = ['Conservative', 'Moderate', 'Ambitious'] as const

/** The three scenarios use the catalogue's volumes with your price and cost assumptions. */
export function scenarios(item: CatalogItem, a: ProjectionAssumptions = item.defaults) {
  return item.volumes.map((customersPerMonth, i) => ({ name: SCENARIOS[i]!, customersPerMonth, ...project({ ...a, customersPerMonth }) }))
}

// ── Execution tracker ───────────────────────────────────────────────────────────────────────

export const STATUS_LABEL: Record<OpportunityStatus, string> = {
  'not-started': 'Not started', researching: 'Researching', preparing: 'Preparing', 'finding-customers': 'Finding customers',
  'in-progress': 'In progress', earning: 'Generating income', paused: 'Paused', completed: 'Completed', abandoned: 'Abandoned',
}
export const isActive = (s: OpportunityStatus) => !['paused', 'completed', 'abandoned'].includes(s)

export function tasksFromGuide(item: CatalogItem, newId: () => string = () => crypto.randomUUID()): OpportunityTask[] {
  return item.stages.flatMap((st, stage) => st.tasks.map((text) => ({ id: newId(), text, stage, done: false })))
}

/** Whole-number percentage of tasks done; null when there are no tasks. */
export function progress(tasks: readonly OpportunityTask[] = []) {
  return tasks.length ? Math.round((tasks.filter((t) => t.done).length / tasks.length) * 100) : null
}

/** The next unfinished task: overdue/soonest due date first, then plan order. */
export function nextTask(tasks: readonly OpportunityTask[] = []) {
  const open = tasks.filter((t) => !t.done)
  return open.filter((t) => t.dueDate).sort((a, b) => a.dueDate!.localeCompare(b.dueDate!))[0] ?? open[0]
}

/** What to work on next across active projects, most urgent first. */
export function workNext(opps: readonly Opportunity[]) {
  return opps
    .filter((o) => isActive(o.status))
    .flatMap((o) => { const t = nextTask(o.tasks); return t ? [{ opportunity: o, task: t }] : [] })
    .sort((a, b) => (a.task.dueDate ?? '9999').localeCompare(b.task.dueDate ?? '9999'))
}

/**
 * Money going in with nothing coming back: costs recorded, no revenue, and either over the
 * estimated cost or 60+ days since it was started.
 */
export function needsReassessment(o: Opportunity, txs: readonly Transaction[], today: ISODate): string | null {
  if (!isActive(o.status)) return null
  const r = opportunityResults(o.id, txs)
  if (r.costs === 0 || r.revenue > 0) return null
  const overBudget = o.estimatedCostCents !== undefined && r.costs > o.estimatedCostCents
  const old = o.createdAt.slice(0, 10) <= addDaysISO(today, -60)
  if (!overBudget && !old) return null
  return `${formatMoney(r.costs)} spent with no income yet${overBudget ? `, more than your ${formatMoney(o.estimatedCostCents!)} estimate` : ' after two months'}. Check whether customers have shown real interest; if not, change the offer or pause before spending more.`
}

export function trackerTotals(opps: readonly Opportunity[], txs: readonly Transaction[]) {
  let revenue = 0, costs = 0
  for (const o of opps) { const r = opportunityResults(o.id, txs); revenue += r.revenue; costs += r.costs }
  return { revenue, costs, profit: revenue - costs, active: opps.filter((o) => isActive(o.status)).length }
}

/** A new tracked project from a catalogue opportunity, with the guide's tasks as its checklist. */
export function projectFromCatalog(c: CatalogItem) {
  return {
    catalogKey: c.key, name: c.name, description: c.summary, skills: [...c.skills], startupCost: formatMoney(c.startupCostCents),
    timeCommitment: `${c.minHoursPerWeek}+ hours a week`, earningModel: c.pricing, difficulty: c.difficulty,
    firstSteps: [c.stages[0]!.tasks[0]!], status: 'not-started' as const, tasks: tasksFromGuide(c),
    estimatedCostCents: c.startupCostCents, estimatedMonthlyCents: project(c.defaults).revenue, assumptions: { ...c.defaults },
  }
}
