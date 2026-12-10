import type { BalanceItem, BalanceValuation, Budget, Goal, GoalContribution, InvestmentFlow, InvestmentValuation, Transaction } from '@/db/schema'
import { OVERALL_BUDGET } from '@/db/schema'
import { addMonthsISO, inRange, lastMonths, monthKey, monthsUntil, periodContaining, type ISODate, type Period } from './dates'
import { pct, type Cents } from './money'

/** Pure financial calculations. Integer cents in, integer cents out. Transfers never count as income or expense. */

export interface Totals {
  income: Cents
  expenses: Cents
  net: Cents
  savingsRate: number | null
  essential: Cents
  nonEssential: Cents
  count: number
}

export function totals(txs: readonly Transaction[], start: ISODate, end: ISODate): Totals {
  let income = 0, expenses = 0, essential = 0, count = 0
  for (const t of txs) {
    if (!inRange(t.date, start, end) || t.kind === 'transfer') continue
    count++
    if (t.kind === 'income') income += t.amountCents
    else {
      expenses += t.amountCents
      if (t.essential) essential += t.amountCents
    }
  }
  const net = income - expenses
  return { income, expenses, net, savingsRate: pct(net, income), essential, nonEssential: expenses - essential, count }
}

export function byCategory(txs: readonly Transaction[], kind: 'income' | 'expense', start: ISODate, end: ISODate) {
  const m = new Map<string, Cents>()
  for (const t of txs) if (t.kind === kind && inRange(t.date, start, end)) m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + t.amountCents)
  return m
}

export interface MonthRow { key: string; period: Period; income: Cents; expenses: Cents; net: Cents; savingsRate: number | null; count: number }

export function monthlySeries(txs: readonly Transaction[], months: Period[]): MonthRow[] {
  return months.map((p) => {
    const t = totals(txs, p.start, p.end)
    return { key: monthKey(p.start), period: p, income: t.income, expenses: t.expenses, net: t.net, savingsRate: t.savingsRate, count: t.count }
  })
}

/** Months (YYYY-MM) that contain at least one income/expense record. */
export function monthsWithData(txs: readonly Transaction[]) {
  const s = new Set<string>()
  for (const t of txs) if (t.kind !== 'transfer') s.add(monthKey(t.date))
  return s
}

/** The most recent `n` complete months (before the current month) that have data, newest first. */
export function recentCompleteMonths(txs: readonly Transaction[], todayISO: ISODate, n = 3): Period[] {
  const have = monthsWithData(txs)
  const out: Period[] = []
  const current = monthKey(todayISO)
  const keys = [...have].filter((k) => k < current).sort().reverse()
  for (const k of keys.slice(0, n)) out.push(periodContaining(`${k}-01`, 'month'))
  return out
}

// ── Budgets ─────────────────────────────────────────────────────────────────────────────────

export interface BudgetLine { categoryId: string; budget: Cents; spent: Cents; remaining: Cents; usedPct: number | null; over: boolean }

export function budgetLines(budgets: readonly Budget[], txs: readonly Transaction[], month: Period): BudgetLine[] {
  const spentBy = byCategory(txs, 'expense', month.start, month.end)
  const totalSpent = [...spentBy.values()].reduce((a, b) => a + b, 0)
  return budgets.map((b) => {
    const spent = b.categoryId === OVERALL_BUDGET ? totalSpent : spentBy.get(b.categoryId) ?? 0
    const remaining = b.amountCents - spent
    return { categoryId: b.categoryId, budget: b.amountCents, spent, remaining, usedPct: pct(spent, b.amountCents), over: remaining < 0 }
  })
}

export interface SavingsCapacity { months: Period[]; avgIncome: Cents; avgExpenses: Cents; avgSurplus: Cents; minSurplus: Cents; avgEssential: Cents }

/** What the user has actually been able to save, based on recent complete months. null if no history. */
export function savingsCapacity(txs: readonly Transaction[], todayISO: ISODate, n = 3): SavingsCapacity | null {
  const months = recentCompleteMonths(txs, todayISO, n)
  if (months.length === 0) return null
  const rows = months.map((p) => totals(txs, p.start, p.end))
  const avg = (f: (t: Totals) => number) => Math.round(rows.reduce((a, t) => a + f(t), 0) / rows.length)
  return {
    months,
    avgIncome: avg((t) => t.income),
    avgExpenses: avg((t) => t.expenses),
    avgSurplus: avg((t) => t.net),
    minSurplus: Math.min(...rows.map((t) => t.net)),
    avgEssential: avg((t) => t.essential),
  }
}

// ── Investments ─────────────────────────────────────────────────────────────────────────────

/** Latest record with date ≤ asOf (ties broken by createdAt so a same-day correction wins). */
export function latestAsOf<T extends { date: ISODate; createdAt: string }>(rows: readonly T[], asOf?: ISODate): T | undefined {
  let best: T | undefined
  for (const r of rows) {
    if (asOf && r.date > asOf) continue
    if (!best || r.date > best.date || (r.date === best.date && r.createdAt > best.createdAt)) best = r
  }
  return best
}

export interface InvestmentSummary {
  contributions: Cents
  withdrawals: Cents
  netContributions: Cents
  currentValue: Cents
  valuationDate: ISODate | null
  totalGain: Cents
  realisedGain: Cents
  unrealisedGain: Cents
  returnPct: number | null
}

export function investmentSummary(flows: readonly InvestmentFlow[], valuations: readonly InvestmentValuation[], asOf?: ISODate): InvestmentSummary {
  let contributions = 0, withdrawals = 0, realisedGain = 0
  for (const f of flows) {
    if (asOf && f.date > asOf) continue
    if (f.kind === 'contribution') contributions += f.amountCents
    else {
      withdrawals += f.amountCents
      realisedGain += f.realisedGainCents ?? 0
    }
  }
  const v = latestAsOf(valuations, asOf)
  const currentValue = v?.valueCents ?? 0
  const netContributions = contributions - withdrawals
  const totalGain = currentValue - netContributions
  return {
    contributions, withdrawals, netContributions, currentValue, valuationDate: v?.date ?? null,
    totalGain, realisedGain, unrealisedGain: totalGain - realisedGain,
    returnPct: netContributions > 0 ? (totalGain / netContributions) * 100 : null,
  }
}

export function portfolioSummary(investmentIds: readonly string[], flows: readonly InvestmentFlow[], valuations: readonly InvestmentValuation[], asOf?: ISODate) {
  const per = investmentIds.map((id) => ({
    id,
    ...investmentSummary(flows.filter((f) => f.investmentId === id), valuations.filter((v) => v.investmentId === id), asOf),
  }))
  const sum = (k: 'contributions' | 'withdrawals' | 'netContributions' | 'currentValue' | 'totalGain' | 'realisedGain' | 'unrealisedGain') =>
    per.reduce((a, p) => a + p[k], 0)
  const netContributions = sum('netContributions')
  const totalGain = sum('totalGain')
  return {
    per,
    contributions: sum('contributions'),
    withdrawals: sum('withdrawals'),
    netContributions,
    currentValue: sum('currentValue'),
    totalGain,
    realisedGain: sum('realisedGain'),
    unrealisedGain: sum('unrealisedGain'),
    returnPct: netContributions > 0 ? (totalGain / netContributions) * 100 : null,
  }
}

// ── Net worth ───────────────────────────────────────────────────────────────────────────────

export function netWorthAt(
  asOf: ISODate,
  items: readonly BalanceItem[],
  balanceValuations: readonly BalanceValuation[],
  investmentIds: readonly string[],
  investmentValuations: readonly InvestmentValuation[],
) {
  let assets = 0, liabilities = 0
  for (const item of items) {
    const v = latestAsOf(balanceValuations.filter((b) => b.itemId === item.id), asOf)
    if (!v) continue
    if (item.kind === 'asset') assets += v.valueCents
    else liabilities += v.valueCents
  }
  let investments = 0
  for (const id of investmentIds) investments += latestAsOf(investmentValuations.filter((v) => v.investmentId === id), asOf)?.valueCents ?? 0
  return { assets, investments, liabilities, netWorth: assets + investments - liabilities }
}

// ── Goals ───────────────────────────────────────────────────────────────────────────────────

export interface GoalProgress {
  saved: Cents
  remaining: Cents
  progressPct: number
  monthsLeft: number | null
  requiredMonthly: Cents | null
  avgMonthly3m: Cents
  projectedDate: ISODate | null
  status: 'complete' | 'on-track' | 'behind' | 'no-deadline' | 'overdue'
}

export function goalProgress(goal: Goal, contributions: readonly GoalContribution[], todayISO: ISODate): GoalProgress {
  const mine = contributions.filter((c) => c.goalId === goal.id)
  const saved = Math.max(0, mine.reduce((a, c) => a + c.amountCents, 0))
  const remaining = Math.max(0, goal.targetCents - saved)
  const progressPct = Math.min(100, (saved / goal.targetCents) * 100)

  // Average net contributions over the last 3 calendar months (including this one), or fewer
  // if the first contribution is more recent, so a new goal isn't judged on months it didn't exist.
  const window = lastMonths(todayISO, 3)
  const from = window[0]!.start
  const recent = mine.filter((c) => c.date >= from && c.date <= todayISO).reduce((a, c) => a + c.amountCents, 0)
  const first = mine.reduce<string | null>((m, c) => (m === null || c.date < m ? c.date : m), null)
  const span = first ? Math.min(3, Math.max(1, window.filter((p) => p.end >= first).length)) : 3
  const avgMonthly3m = Math.round(recent / span)

  const projectedDate = remaining === 0 ? todayISO : avgMonthly3m > 0 ? addMonthsISO(todayISO, Math.ceil(remaining / avgMonthly3m)) : null

  if (remaining === 0) return { saved, remaining, progressPct, monthsLeft: 0, requiredMonthly: 0, avgMonthly3m, projectedDate, status: 'complete' }
  if (!goal.targetDate) return { saved, remaining, progressPct, monthsLeft: null, requiredMonthly: null, avgMonthly3m, projectedDate, status: 'no-deadline' }
  if (goal.targetDate < todayISO) return { saved, remaining, progressPct, monthsLeft: 0, requiredMonthly: remaining, avgMonthly3m, projectedDate, status: 'overdue' }
  const monthsLeft = monthsUntil(todayISO, goal.targetDate)
  const requiredMonthly = Math.ceil(remaining / monthsLeft)
  return { saved, remaining, progressPct, monthsLeft, requiredMonthly, avgMonthly3m, projectedDate, status: avgMonthly3m >= requiredMonthly ? 'on-track' : 'behind' }
}
