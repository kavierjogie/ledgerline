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
import { CATEGORIES, INCOME_MODELS, OPPORTUNITY_CATALOG, type CatalogItem, type Category, type IncomeModel, type PlaybookKey } from './opportunityCatalog'
import { PLAYBOOKS, acquisitionStep } from './acquisition'
import type { MilestoneProgress } from './milestones'
import { CONFIDENCE_INFO, type EvidenceSummary } from './evidence'
import { OFFERS } from './offers'
export { DEFAULT_PROFILE, DEMO_PROFILE, parseProfile } from './profile'

export { CATEGORIES, INCOME_MODELS, OPPORTUNITY_CATALOG, type CatalogItem, type Category, type IncomeModel }
export const catalogItem = (key?: string) => OPPORTUNITY_CATALOG.find((c) => c.key === key)

// ── Profile ─────────────────────────────────────────────────────────────────────────────────

const LEVEL_WEIGHT: Record<SkillLevel, number> = { beginner: 0.5, intermediate: 0.8, advanced: 1 }
const norm = (s: string) => s.trim().toLowerCase()

const FILLER = new Set(['and', 'of', 'the', 'microsoft', 'ms', 'basic', 'skills'])
const words = (s: string) => new Set(norm(s).split(/[^a-z0-9#+]+/).filter((w) => w && !FILLER.has(w)))

/** Same skill when every word of the shorter name is in the longer: “Excel” = “Microsoft Excel”, “HTML” = “HTML and CSS”. */
export function sameSkill(a: string, b: string) {
  const [x, y] = [words(a), words(b)]
  const [short, long] = x.size <= y.size ? [x, y] : [y, x]
  return short.size > 0 && [...short].every((w) => long.has(w))
}
const findSkill = (name: string, profile: IncomeProfile) => profile.skills.find((s) => sameSkill(s.name, name))

export function skillMatch(required: readonly string[], profile: IncomeProfile) {
  const matched = required.flatMap((r) => { const s = findSkill(r, profile); return s ? [{ name: r, level: s.level }] : [] })
  const missing = required.filter((r) => !findSkill(r, profile))
  const fit = required.length ? matched.reduce((t, m) => t + LEVEL_WEIGHT[m.level], 0) / required.length : 1
  return { fit, matched, missing }
}

/** Skills you have that make the missing ones quicker to learn (“you know Excel, so Power BI is a realistic next step”). */
export function learningPath(item: CatalogItem, profile: IncomeProfile) {
  const missing = skillMatch(item.skills, profile).missing
  const have = missing.length ? item.buildsOn.flatMap((b) => (findSkill(b, profile) ? [b] : [])) : []
  return { have, learn: missing }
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

/**
 * Weights sum to 100, built around one question: can you realistically find and serve a FIRST
 * paying customer? Skills, reaching customers, cost, speed, hours and evidence carry 80; earning
 * potential only 5, so a theoretical R20 000 a month never beats a realistic first R500.
 */
export const WEIGHTS = { skills: 25, access: 15, cost: 10, speed: 10, time: 10, demand: 10, ease: 5, recurring: 5, competition: 5, income: 3, scalability: 2 } as const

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

export function scoreOpportunity(item: CatalogItem, profile: IncomeProfile, ctx: FinancialContext, history: History = { opportunities: [], transactions: [] }, evidence?: EvidenceSummary): Scored {
  const { fit, matched, missing } = skillMatch(item.skills, profile)
  const available = ctx.spareMonthlyCents !== null ? Math.max(0, Math.min(profile.startupBudgetCents, ctx.spareMonthlyCents)) : profile.startupBudgetCents
  const cost = costValue(item.startupCostCents, available)
  const time = item.minHoursPerWeek <= profile.hoursPerWeek ? 1 : profile.hoursPerWeek / item.minHoursPerWeek
  const ease = { Beginner: 1, Intermediate: 0.65, Advanced: 0.3 }[item.difficulty]
  const r = item.ratings
  const offer = OFFERS[item.key]
  const access = offer ? rating(offer.access) : 0.5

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
    f('access', 'Reaching a first customer', access, offer ? offer.accessNote : 'No first-customer route assessed for this opportunity.'),
    evidence && evidence.value !== null
      ? f('demand', 'Demand evidence', evidence.value, evidence.confidence
        ? `${CONFIDENCE_INFO[evidence.confidence].label}: ${CONFIDENCE_INFO[evidence.confidence].meaning}`
        : 'Live job adverts were checked and found nothing relevant, and you have recorded no other evidence.')
      : f('demand', 'Demand evidence', rating(r.demand) * 0.4, `${cap(ratingWord(r.demand)!)} demand is a catalogue estimate with no evidence behind it yet, so it counts for less than any real evidence.`),
    f('competition', 'Competition', rating(r.competition), `${ratingWord(6 - r.competition)} competition.`),
    f('income', 'Income potential', rating(r.income), `${ratingWord(r.income)} income per hour of work once established.`),
    f('recurring', 'Recurring income', rating(r.recurring), `${ratingWord(r.recurring)} chance of income that repeats each month.`),
    f('scalability', 'Long-term scalability', rating(r.scalability), `${ratingWord(r.scalability)} ability to grow beyond your own hours.`),
  ]

  // Personal adjustments, each stated so the user can see why.
  const adjustments: Adjustment[] = []
  const avoided = item.activities.filter((a) => profile.avoid.includes(a))
  if (avoided.length) adjustments.push({ label: `Involves things you prefer to avoid: ${avoided.join(', ')}`, points: -8 * Math.min(2, avoided.length) })
  const path = learningPath(item, profile)
  if (path.have.length) adjustments.push({ label: `Builds on what you know (${path.have.join(', ')}), so ${path.learn.join(', ')} is quicker to learn`, points: 5 })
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

export function recommend(profile: IncomeProfile, ctx: FinancialContext, history?: History, catalog: readonly CatalogItem[] = OPPORTUNITY_CATALOG, evidence: (key: string) => EvidenceSummary | undefined = () => undefined): Scored[] {
  return catalog.map((c) => scoreOpportunity(c, profile, ctx, history, evidence(c.key))).sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name))
}

export type PickKind = 'start-now' | 'fastest' | 'long-term'
export interface Pick { kind: PickKind; title: string; scored: Scored; why: string }

const factor = (s: Scored, key: keyof typeof WEIGHTS) => s.factors.find((f) => f.key === key)!.value

/**
 * Most realistic first paying customer: skills you have, customers you can reach, evidence,
 * low cost and ease; 30% is your overall score.
 */
export const startNowValue = (s: Scored) =>
  (0.3 * factor(s, 'skills') + 0.2 * factor(s, 'access') + 0.15 * factor(s, 'demand') + 0.15 * factor(s, 'cost') + 0.1 * factor(s, 'ease') + 0.05 * factor(s, 'time') + 0.05 * factor(s, 'speed')) * 0.7 + (s.score / 100) * 0.3

/**
 * The three dashboard picks, always three different opportunities you aren't already pursuing.
 * "Fastest" only considers opportunities where you have at least half the skill fit, so the
 * quickest route is one you could realistically take.
 */
export function picks(ranked: readonly Scored[]): Pick[] {
  const pool = ranked.filter((r) => !r.tracked)
  if (!pool.length) return []
  const shown = new Set<Scored>()
  const take = (from: Scored[], cmp: (a: Scored, b: Scored) => number) => {
    const rest = from.filter((p) => !shown.has(p))
    const pick = [...(rest.length ? rest : pool.filter((p) => !shown.has(p)))].sort((a, b) => cmp(a, b) || b.score - a.score)[0]
    if (pick) shown.add(pick)
    return pick
  }
  const start = take(pool, (a, b) => startNowValue(b) - startNowValue(a))!
  const capable = pool.filter((p) => factor(p, 'skills') >= 0.5)
  const fastest = take(capable.length ? capable : pool, (a, b) => a.item.weeksToFirstIncome - b.item.weeksToFirstIncome)
  const longTerm = take(pool, (a, b) => longTermValue(b) - longTermValue(a))
  const out: Pick[] = [{ kind: 'start-now', title: 'Most realistic first customer', scored: start, why: whyStartNow(start) }]
  if (fastest) {
    const quicker = start.item.weeksToFirstIncome < fastest.item.weeksToFirstIncome ? ` Only “${start.item.name}” (most realistic first customer) is quicker.` : ''
    out.push({ kind: 'fastest', title: 'Fastest route to first income', scored: fastest, why: whyFastest(fastest) + quicker })
  }
  if (longTerm) out.push({ kind: 'long-term', title: 'Best long-term potential', scored: longTerm, why: whyLongTerm(longTerm) })
  return out
}

function whyStartNow(s: Scored) {
  const c = s.item
  const req = c.skills.length
  return [
    `You already have ${s.matched.length} of the ${req} core skills${s.missing.length ? ` (still to learn: ${s.missing.join(', ')})` : ''}.`,
    c.startupCostCents === 0 ? 'No money needed up front.' : `About ${formatMoney(c.startupCostCents)} to start.`,
    `${c.difficulty} difficulty, about ${c.minHoursPerWeek} hours a week.`,
    OFFERS[c.key] ? OFFERS[c.key]!.accessNote : '',
  ].filter(Boolean).join(' ')
}
function whyFastest(s: Scored) {
  const c = s.item
  return `A first payment is realistic in about ${c.weeksToFirstIncome} weeks if you work the plan (${c.incomeModel.toLowerCase()}). Check the market evidence before committing.`
}
function whyLongTerm(s: Scored) {
  const r = s.item.ratings
  return `${cap(ratingWord(r.recurring)!)} chance of repeat income and ${ratingWord(r.scalability)} room to grow beyond your own hours (${s.item.incomeModel.toLowerCase()}). Slower to start: about ${s.item.weeksToFirstIncome} weeks to first income.`
}
const cap = (t: string) => t[0]!.toUpperCase() + t.slice(1)

/** Long-term upside, but only counted as far as you can actually get it going. */
export const longTermValue = (s: Scored) => (s.item.ratings.recurring + s.item.ratings.scalability + s.item.ratings.income) / 15 * 0.6 + (s.score / 100) * 0.4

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

/** A new active opportunity from a catalogue item, with the guide's tasks as its checklist. */
export function projectFromCatalog(c: CatalogItem, startedOn?: ISODate) {
  return {
    catalogKey: c.key, name: c.name, category: c.category, ...(startedOn ? { startedOn } : {}), description: c.summary, skills: [...c.skills], startupCost: formatMoney(c.startupCostCents),
    timeCommitment: `${c.minHoursPerWeek}+ hours a week`, earningModel: c.pricing, difficulty: c.difficulty,
    firstSteps: [c.stages[0]!.tasks[0]!], status: 'not-started' as const, tasks: tasksFromGuide(c),
    estimatedCostCents: c.startupCostCents, estimatedMonthlyCents: project(c.defaults).revenue, assumptions: { ...c.defaults },
  }
}

// ── Categories and playbooks for any opportunity (catalogue or your own) ────────────────────

/** Your own ideas are matched to the closest playbook through their category. */
const CATEGORY_PLAYBOOK: Record<Category, PlaybookKey> = {
  'Admin and data services': 'business-client', 'Creative services': 'local-business',
  'Small business websites': 'local-business', 'Business automation': 'business-client', 'Custom software development': 'business-client',
  'Digital products': 'product', 'Other income': 'freelance',
}
export const categoryOf = (o: Opportunity): Category => {
  const c = catalogItem(o.catalogKey)?.category ?? o.category
  return (CATEGORIES as readonly string[]).includes(c ?? '') ? (c as Category) : 'Other income'
}
export const playbookOf = (o: Opportunity) => PLAYBOOKS[catalogItem(o.catalogKey)?.playbook ?? CATEGORY_PLAYBOOK[categoryOf(o)]]

// ── Discover filters ────────────────────────────────────────────────────────────────────────

/** Short term = a realistic first payment within 6 weeks. Digital products are always long term. */
export const isLongTerm = (c: CatalogItem) => c.category === 'Digital products' || c.weeksToFirstIncome > 6

export interface DiscoverFilters {
  category: Category | ''
  cost: '' | 'free' | 'under-500' | 'under-2000'
  difficulty: '' | CatalogItem['difficulty']
  time: '' | 'up-to-4' | 'up-to-8' | 'more'
  model: IncomeModel | ''
  horizon: '' | 'short' | 'long'
  /** Local = customers near you; international = sold online to anyone. */
  reach: '' | 'local' | 'international'
  search: string
}
export const NO_FILTERS: DiscoverFilters = { category: '', cost: '', difficulty: '', time: '', model: '', horizon: '', reach: '', search: '' }

export function matchesFilters(c: CatalogItem, f: DiscoverFilters) {
  const costMax = { '': Infinity, free: 0, 'under-500': 50_000, 'under-2000': 200_000 }[f.cost]
  const hours = c.minHoursPerWeek
  const timeOk = f.time === '' || (f.time === 'up-to-4' ? hours <= 4 : f.time === 'up-to-8' ? hours <= 8 : hours > 8)
  return (!f.category || c.category === f.category) && c.startupCostCents <= costMax && (!f.difficulty || c.difficulty === f.difficulty)
    && timeOk && (!f.model || c.incomeModel === f.model) && (!f.horizon || (f.horizon === 'long') === isLongTerm(c))
    && (!f.reach || c.reach === 'both' || c.reach === f.reach)
    && (!f.search.trim() || [c.name, c.summary, c.category, ...c.skills].join(' ').toLowerCase().includes(f.search.trim().toLowerCase()))
}

// ── Per-opportunity finances (actual money only) ────────────────────────────────────────────

const customerKey = (s: string) => s.trim().toLowerCase()

/**
 * Everything is from recorded entries linked to the opportunity, dated up to today. Outstanding
 * payments are kept apart: they become income only when marked as received.
 */
export function opportunityFinance(o: Opportunity, txs: readonly Transaction[], today: ISODate) {
  let revenue = 0, costs = 0, startupCosts = 0, namedRevenue = 0, unnamedPayments = 0
  const payments = new Map<string, number>()
  for (const t of txs) {
    if (t.opportunityId !== o.id || t.date > today) continue
    if (t.kind === 'income') {
      revenue += t.amountCents
      const name = t.customer?.trim()
      if (name) { namedRevenue += t.amountCents; payments.set(customerKey(name), (payments.get(customerKey(name)) ?? 0) + 1) } else unnamedPayments++
    } else if (t.kind === 'expense') {
      costs += t.amountCents
      if (t.startup) startupCosts += t.amountCents
    }
  }
  const outstandingItems = o.outstanding ?? []
  const customers = payments.size
  const profit = revenue - costs
  const hours = o.hoursInvested ?? 0
  return {
    revenue, costs, startupCosts, profit,
    outstanding: outstandingItems.reduce((s, x) => s + x.amountCents, 0),
    overdue: outstandingItems.filter((x) => x.dueDate && x.dueDate < today),
    customers,
    repeatCustomers: [...payments.values()].filter((n) => n > 1).length,
    unnamedPayments,
    avgPerCustomer: customers ? Math.round(namedRevenue / customers) : null,
    hours,
    profitPerHour: hours > 0 ? Math.round(profit / hours) : null,
  }
}
export type OpportunityFinance = ReturnType<typeof opportunityFinance>

// ── Dashboard ───────────────────────────────────────────────────────────────────────────────

export function dashboardSummary(opps: readonly Opportunity[], saved: readonly string[], ranked: readonly Scored[], today: ISODate) {
  const active = opps.filter((o) => isActive(o.status))
  const tasks = active.flatMap((o) => (o.tasks ?? []).map((task) => ({ task, opportunity: o })))
  const soon = addDaysISO(today, 14)
  const deadlines = [
    ...tasks.filter(({ task }) => !task.done && task.dueDate && task.dueDate <= soon).map(({ task, opportunity }) => ({ date: task.dueDate!, label: task.text, opportunity })),
    ...active.flatMap((o) => (o.outstanding ?? []).filter((x) => x.dueDate && x.dueDate <= soon).map((x) => ({ date: x.dueDate!, label: `Payment due: ${formatMoney(x.amountCents)} from ${x.customer}`, opportunity: o }))),
  ].sort((a, b) => a.date.localeCompare(b.date))
  const tracked = new Set(opps.filter((o) => o.status !== 'abandoned').map((o) => o.catalogKey))
  let outstanding = 0
  for (const o of opps) outstanding += (o.outstanding ?? []).reduce((s, x) => s + x.amountCents, 0)
  return {
    recommended: ranked.filter((r) => !r.tracked && r.score >= 55).length,
    saved: saved.filter((k) => catalogItem(k) && !tracked.has(k)).length,
    active: active.length,
    earning: opps.filter((o) => o.status === 'earning').length,
    completed: opps.filter((o) => o.status === 'completed').length,
    tasksDone: tasks.filter((t) => t.task.done).length,
    tasksRemaining: tasks.filter((t) => !t.task.done).length,
    deadlines,
    outstanding,
  }
}

// ── The single next action ──────────────────────────────────────────────────────────────────

export interface NextAction { title: string; detail: string; opportunityId?: string; catalogKey?: string }

const FOCUS_ORDER: OpportunityStatus[] = ['earning', 'in-progress', 'finding-customers', 'preparing', 'researching', 'not-started']

/**
 * One concrete next step towards the current milestone. Rules, in order: chase an overdue payment;
 * with nothing active, start the best pick (or a saved one); before the first income, move the
 * focus opportunity along its first-customer playbook; after it, find more and repeat customers.
 */
export function nextAction(input: {
  opps: readonly Opportunity[]; txs: readonly Transaction[]; saved: readonly string[]; picks: readonly Pick[]; milestone: MilestoneProgress; today: ISODate
}): NextAction | null {
  const { opps, txs, saved, milestone, today } = input
  const goal = milestone.current === null ? '' : ` (${formatMoney(milestone.remaining)} to go to ${milestone.milestones[milestone.current]!.title})`
  const active = opps.filter((o) => isActive(o.status)).sort((a, b) => FOCUS_ORDER.indexOf(a.status) - FOCUS_ORDER.indexOf(b.status) || (progress(b.tasks) ?? 0) - (progress(a.tasks) ?? 0))

  for (const o of active) {
    const late = opportunityFinance(o, txs, today).overdue[0]
    if (late) return { title: `Follow up on ${formatMoney(late.amountCents)} owed by ${late.customer}`, detail: `It was due on ${late.dueDate}. When it arrives, mark it as received in ${o.name} so it counts${goal}.`, opportunityId: o.id }
  }

  const focus = active[0]
  if (!focus) {
    const tracked = new Set(opps.map((o) => o.catalogKey))
    const savedItem = saved.map(catalogItem).find((c) => c && !tracked.has(c.key))
    if (savedItem) return { title: `Decide on “${savedItem.name}”`, detail: `You saved it for later. Open it, check the first-customer plan, and add it to My opportunities if it still fits${goal}.`, catalogKey: savedItem.key }
    const best = input.picks[0]
    if (best) return { title: `Start “${best.scored.item.name}”`, detail: `${best.title}${goal}. First step: ${best.scored.item.stages[0]!.tasks[0]}`, catalogKey: best.scored.item.key }
    return null
  }

  const f = opportunityFinance(focus, txs, today)
  if (f.revenue === 0) { const n = opportunityNextStep(focus, txs, today); return { ...n, detail: `${n.detail}${goal}` } }
  if (milestone.current === 1 && f.customers <= 1) {
    return { title: `Find your next customer for ${focus.name}`, detail: `Ask your first customer for a testimonial and one referral, and contact two new leads this week${goal}.`, opportunityId: focus.id }
  }
  if (milestone.current === 2 && f.repeatCustomers === 0 && (catalogItem(focus.catalogKey)?.ratings.recurring ?? 3) >= 3) {
    return { title: `Offer a recurring service to your ${focus.name} customers`, detail: `Repeat income is the most reliable way to reach a consistent amount each month${goal}.`, opportunityId: focus.id }
  }
  const task = nextTask(focus.tasks)
  if (task) return { title: task.text, detail: `${focus.name}${goal}.`, opportunityId: focus.id }
  return { title: `Plan the next step for ${focus.name}`, detail: `Every task is done. Add the next tasks, or record new income as it comes in${goal}.`, opportunityId: focus.id }
}

/** The next step for one opportunity: chase late payments, then work towards the first paying customer, then the checklist. */
export function opportunityNextStep(o: Opportunity, txs: readonly Transaction[], today: ISODate): NextAction {
  const f = opportunityFinance(o, txs, today)
  const late = f.overdue[0]
  if (late) return { title: `Follow up on ${formatMoney(late.amountCents)} owed by ${late.customer}`, detail: `Due ${late.dueDate}. Mark it as received when it arrives.`, opportunityId: o.id }
  const task = nextTask(o.tasks)
  if (f.revenue === 0) {
    const pb = playbookOf(o)
    const step = acquisitionStep(o.prospects)
    const won = (o.prospects ?? []).find((p) => p.stage === 'won')
    if (won) return { title: `Deliver for ${won.name} and record the payment`, detail: `Once the money is in, record it here: that is your first paying customer for ${o.name}.`, opportunityId: o.id }
    // Still setting up the service: finish the preparation stage before chasing customers.
    if (step === 0 && task && task.stage === 0 && ['not-started', 'researching', 'preparing'].includes(o.status)) {
      return { title: task.text, detail: `Preparing ${o.name}. After that, the first-customer plan starts with: ${pb.steps[0].points[0]}`, opportunityId: o.id }
    }
    const s = pb.steps[Math.min(step, 4)]!
    return { title: `${s.title} for ${o.name}`, detail: s.points[0]!, opportunityId: o.id }
  }
  if (task) return { title: task.text, detail: o.name, opportunityId: o.id }
  return { title: `Plan the next step for ${o.name}`, detail: 'Every task is done. Add your next tasks, or record new income as it comes in.', opportunityId: o.id }
}
