import type { Budget, Goal, GoalContribution, RecurringRule, Transaction } from '@/db/schema'
import { budgetLines, byCategory, goalProgress, monthsWithData, recentCompleteMonths, totals } from './calc'
import { formatMonth, monthKey, periodContaining, shiftPeriod, today as todayFn, type ISODate, type Period } from './dates'
import { formatMoney, formatPct, pct, type Cents } from './money'
import { monthlyEquivalent } from './recurring'

/**
 * Deterministic, rule-based insights computed only from stored records. Every rule checks that
 * it has enough data before saying anything; no rule compares against a month without records.
 */

export type InsightKind = 'warning' | 'opportunity' | 'positive' | 'info'

export interface Insight {
  id: string
  kind: InsightKind
  title: string
  /** What was identified */
  what: string
  /** Why it matters */
  why: string
  /** What you could do */
  action: string
  /** Estimated impact. `actual` = already happened; `potential` = would happen if you act. */
  impact?: { monthly: Cents; annual: Cents; basis: 'actual' | 'potential' }
  /** Which data the rule used, shown so every claim can be checked. */
  basis: string
  link?: { href: string; label: string }
}

export interface InsightInput {
  transactions: readonly Transaction[]
  recurring: readonly RecurringRule[]
  budgets: readonly Budget[]
  goals: readonly Goal[]
  goalContributions: readonly GoalContribution[]
  categoryName: (id: string) => string
  /** Category ids considered subscriptions. */
  subscriptionCategoryIds: readonly string[]
  /** Override "today" (tests). */
  today?: ISODate
}

export interface InsightContext {
  month: Period
  /** Window actually analysed (whole month, or month-to-date for the current month). */
  window: { start: ISODate; end: ISODate }
  compare: { start: ISODate; end: ISODate; label: string } | null
  partial: boolean
  monthsOfData: number
}

const MIN_CHANGE_PCT = 15
const MIN_CHANGE_CENTS = 10_000 // R100

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2
}

/** Default analysis month: last complete month with data, otherwise the current month. */
export function defaultAnalysisMonth(txs: readonly Transaction[], todayISO = todayFn()): Period {
  const complete = recentCompleteMonths(txs, todayISO, 1)[0]
  const current = periodContaining(todayISO, 'month')
  const currentHasData = monthsWithData(txs).has(monthKey(todayISO))
  // Prefer the last complete month only if it's the previous month; stale months are less useful.
  if (complete && (complete.start === shiftPeriod(current, -1).start || !currentHasData)) return complete
  return current
}

export function generateInsights(input: InsightInput, month?: Period): { insights: Insight[]; context: InsightContext } {
  const t0 = input.today ?? todayFn()
  const txs = input.transactions
  const m = month ?? defaultAnalysisMonth(txs, t0)
  const have = monthsWithData(txs)
  const partial = m.start <= t0 && t0 <= m.end
  const window = { start: m.start, end: partial ? t0 : m.end }
  const prev = shiftPeriod(m, -1)
  const prevHasData = have.has(monthKey(prev.start))
  // Month-to-date compares like with like: the same day range of the previous month.
  const day = Number(window.end.slice(8))
  const prevEndDay = Math.min(day, Number(prev.end.slice(8)))
  const compare = prevHasData
    ? { start: prev.start, end: partial ? `${prev.start.slice(0, 8)}${String(prevEndDay).padStart(2, '0')}` : prev.end, label: partial ? `the same days of ${formatMonth(prev.start)}` : formatMonth(prev.start) }
    : null
  const context: InsightContext = { month: m, window, compare, partial, monthsOfData: have.size }
  const out: Insight[] = []
  if (!have.has(monthKey(m.start))) return { insights: out, context }

  const label = partial ? `${formatMonth(m.start)} so far` : formatMonth(m.start)
  const cur = totals(txs, window.start, window.end)
  const name = input.categoryName

  // ── 1. Category changes vs previous month ──────────────────────────────────────────────
  if (compare) {
    const a = byCategory(txs, 'expense', window.start, window.end)
    const b = byCategory(txs, 'expense', compare.start, compare.end)
    const rows = [...new Set([...a.keys(), ...b.keys()])].map((id) => {
      const now = a.get(id) ?? 0, before = b.get(id) ?? 0
      return { id, now, before, diff: now - before, change: pct(now - before, before) }
    })
    const basis = `Compared ${label} with ${compare.label}.`
    rows.filter((r) => r.before > 0 && r.diff >= MIN_CHANGE_CENTS && (r.change ?? 0) >= MIN_CHANGE_PCT)
      .sort((x, y) => y.diff - x.diff).slice(0, 3)
      .forEach((r) => out.push({
        id: `cat-up-${r.id}`, kind: 'warning',
        title: `${name(r.id)} spending is up ${formatPct(r.change, 0)}`,
        what: `You spent ${formatMoney(r.now)} on ${name(r.id).toLowerCase()} in ${label}, compared with ${formatMoney(r.before)} in ${compare.label}.`,
        why: `That's ${formatMoney(r.diff)} more. If it continues, it adds up to ${formatMoney(r.diff * 12)} over a year.`,
        action: `Look at the ${name(r.id).toLowerCase()} transactions for this month to see what changed, and decide whether it was a one-off.`,
        impact: { monthly: r.diff, annual: r.diff * 12, basis: 'potential' },
        basis, link: { href: '#/expenses', label: 'View expenses' },
      }))
    rows.filter((r) => r.before === 0 && r.now >= 50_000).sort((x, y) => y.now - x.now).slice(0, 2)
      .forEach((r) => out.push({
        id: `cat-new-${r.id}`, kind: 'info',
        title: `New spending on ${name(r.id).toLowerCase()}`,
        what: `You spent ${formatMoney(r.now)} on ${name(r.id).toLowerCase()} in ${label}, and nothing in ${compare.label}.`,
        why: 'New categories of spending are easy to miss when they start small.',
        action: 'Check whether this is a one-off or a new regular cost you want to budget for.',
        basis,
      }))
    rows.filter((r) => r.before > 0 && -r.diff >= MIN_CHANGE_CENTS && -(r.change ?? 0) >= MIN_CHANGE_PCT && !partial)
      .sort((x, y) => x.diff - y.diff).slice(0, 2)
      .forEach((r) => out.push({
        id: `cat-down-${r.id}`, kind: 'positive',
        title: `${name(r.id)} spending is down ${formatPct(-(r.change ?? 0), 0)}`,
        what: `You spent ${formatMoney(r.now)} on ${name(r.id).toLowerCase()} in ${label}, down from ${formatMoney(r.before)} in ${compare.label}.`,
        why: `You kept ${formatMoney(-r.diff)} that would otherwise have gone here.`,
        action: 'If this was deliberate, consider moving the difference into a savings goal so it doesn\'t get absorbed elsewhere.',
        impact: { monthly: -r.diff, annual: -r.diff * 12, basis: 'actual' },
        basis,
      }))
  }

  // ── 2. Subscriptions ───────────────────────────────────────────────────────────────────
  const subRules = input.recurring.filter((r) => r.active && r.kind === 'expense' && input.subscriptionCategoryIds.includes(r.categoryId))
  if (subRules.length) {
    const monthly = subRules.reduce((s, r) => s + monthlyEquivalent(r.amountCents, r.frequency), 0)
    const smallest = [...subRules].sort((x, y) => monthlyEquivalent(x.amountCents, x.frequency) - monthlyEquivalent(y.amountCents, y.frequency))[0]!
    out.push({
      id: 'subscriptions', kind: 'opportunity',
      title: `You spend ${formatMoney(monthly)} per month on subscriptions`,
      what: `${subRules.length} active subscription${subRules.length > 1 ? 's' : ''}: ${subRules.map((r) => `${r.name} (${formatMoney(monthlyEquivalent(r.amountCents, r.frequency))}/month)`).join(', ')}.`,
      why: `Together that's ${formatMoney(monthly * 12)} a year. Subscriptions renew automatically, so unused ones keep costing money.`,
      action: `Review each one. Cancelling only ${smallest.name} would save ${formatMoney(monthlyEquivalent(smallest.amountCents, smallest.frequency) * 12)} a year.`,
      impact: { monthly, annual: monthly * 12, basis: 'potential' },
      basis: 'From your active recurring items in subscription categories. Potential saving assumes all are cancelled.',
      link: { href: '#/transactions?tab=recurring', label: 'Manage recurring items' },
    })
  } else if (!partial) {
    const subs = txs.filter((x) => x.kind === 'expense' && input.subscriptionCategoryIds.includes(x.categoryId) && x.date >= window.start && x.date <= window.end)
    const total = subs.reduce((s, x) => s + x.amountCents, 0)
    if (total > 0) out.push({
      id: 'subscriptions', kind: 'opportunity',
      title: `You spent ${formatMoney(total)} on subscriptions in ${label}`,
      what: `${subs.length} subscription payment${subs.length > 1 ? 's' : ''} recorded.`,
      why: `At this level that's about ${formatMoney(total * 12)} a year.`,
      action: 'Mark them as recurring so they show up as commitments, and cancel any you no longer use.',
      impact: { monthly: total, annual: total * 12, basis: 'potential' },
      basis: `Subscription-category transactions in ${label}.`,
    })
  }

  // ── 3. Overall position for the month ──────────────────────────────────────────────────
  if (!partial && cur.income > 0 && cur.net < 0) {
    out.push({
      id: 'negative-month', kind: 'warning',
      title: `You spent ${formatMoney(-cur.net)} more than you earned`,
      what: `Income was ${formatMoney(cur.income)} and expenses were ${formatMoney(cur.expenses)} in ${label}.`,
      why: 'A shortfall has to come from savings or credit. Repeated shortfalls usually mean growing debt.',
      action: 'Start with the largest non-essential categories, and check whether any recurring costs can be reduced.',
      impact: { monthly: cur.net, annual: cur.net * 12, basis: 'actual' },
      basis: `Totals for ${label}.`,
    })
  }

  const priorComplete = recentCompleteMonths(txs.filter((x) => x.date < m.start), m.start, 3)
  if (!partial && priorComplete.length && cur.income > 0) {
    const avgNet = Math.round(priorComplete.reduce((s, p) => s + totals(txs, p.start, p.end).net, 0) / priorComplete.length)
    const diff = cur.net - avgNet
    if (diff >= 20_000 && cur.net > 0) out.push({
      id: 'more-available', kind: 'positive',
      title: `You had ${formatMoney(diff)} more available to save`,
      what: `Net savings in ${label} were ${formatMoney(cur.net)}, compared with an average of ${formatMoney(avgNet)} over the previous ${priorComplete.length} month${priorComplete.length > 1 ? 's' : ''}.`,
      why: 'Extra money that isn\'t given a job tends to be spent.',
      action: 'Move the extra into a savings goal or investment now.',
      impact: { monthly: diff, annual: diff * 12, basis: 'actual' },
      basis: `Compared with ${priorComplete.map((p) => formatMonth(p.start, true)).join(', ')}.`,
      link: { href: '#/goals', label: 'Savings goals' },
    })
  }

  // ── 4. Savings-rate trend (needs three complete months with income) ────────────────────
  const last3 = recentCompleteMonths(txs.filter((x) => x.date <= m.end), partial ? t0 : shiftPeriod(m, 1).start, 3).reverse()
  if (last3.length === 3) {
    const rates = last3.map((p) => totals(txs, p.start, p.end).savingsRate)
    if (rates.every((r): r is number => r !== null)) {
      const [a, b, c] = rates as [number, number, number]
      const months = last3.map((p) => formatMonth(p.start, true)).join(' → ')
      if (a < b && b < c) out.push({
        id: 'rate-up', kind: 'positive', title: 'Your savings rate has improved for three months',
        what: `Savings rate went ${formatPct(a, 0)} → ${formatPct(b, 0)} → ${formatPct(c, 0)} (${months}).`,
        why: 'A rising savings rate means a growing share of what you earn is staying with you.',
        action: 'Lock it in: raise an automatic transfer to savings to match your new rate.',
        basis: `Savings rate for ${months}.`,
      })
      else if (a > b && b > c) out.push({
        id: 'rate-down', kind: 'warning', title: 'Your savings rate has dropped for three months',
        what: `Savings rate went ${formatPct(a, 0)} → ${formatPct(b, 0)} → ${formatPct(c, 0)} (${months}).`,
        why: 'A steady decline often comes from gradual spending creep rather than one big cost.',
        action: 'Compare category spending across these months to find what has grown.',
        basis: `Savings rate for ${months}.`,
        link: { href: '#/reports', label: 'Category report' },
      })
    }
  }

  // ── 5. Non-essential spending ──────────────────────────────────────────────────────────
  if (cur.income > 0 && cur.nonEssential > 0) {
    const share = pct(cur.nonEssential, cur.income)!
    const tenth = Math.round(cur.nonEssential / 10)
    const exceedsSavings = !partial && cur.net >= 0 && cur.nonEssential > cur.net
    out.push({
      id: 'non-essential', kind: exceedsSavings ? 'warning' : 'info',
      title: exceedsSavings ? 'You spent more on non-essentials than you saved' : `Non-essential spending was ${formatPct(share, 0)} of income`,
      what: `${formatMoney(cur.nonEssential)} of ${label}'s spending was marked non-essential, ${formatPct(share, 0)} of your ${formatMoney(cur.income)} income.${exceedsSavings ? ` You saved ${formatMoney(cur.net)}.` : ''}`,
      why: 'Non-essential spending is the part you can change fastest without affecting your basic needs.',
      action: 'Pick one non-essential category and set a budget slightly below what you spent this month.',
      impact: { monthly: tenth, annual: tenth * 12, basis: 'potential' },
      basis: `Expenses marked non-essential in ${label}. Impact shows a 10% reduction, as an example.`,
      link: { href: '#/budgets', label: 'Set budgets' },
    })
  }

  // ── 6. Savings potential: matching your own best recent month ──────────────────────────
  const windowMonths = [m, shiftPeriod(m, -1), shiftPeriod(m, -2)].filter((p) => have.has(monthKey(p.start)) && !(p.start <= t0 && t0 <= p.end))
  if (windowMonths.length >= 2) {
    const nonEssentialCats = new Set(txs.filter((x) => x.kind === 'expense' && !x.essential).map((x) => x.categoryId))
    const potentials = [...nonEssentialCats].map((id) => {
      const vals = windowMonths.map((p) => txs.filter((x) => x.kind === 'expense' && !x.essential && x.categoryId === id && x.date >= p.start && x.date <= p.end).reduce((s, x) => s + x.amountCents, 0))
      const avg = Math.round(vals.reduce((s, v) => s + v, 0) / vals.length)
      return { id, min: Math.min(...vals), max: Math.max(...vals), avg, save: avg - Math.min(...vals) }
    }).filter((p) => p.min > 0 && p.save >= 20_000).sort((a, b) => b.save - a.save).slice(0, 2)
    const span = windowMonths.map((p) => formatMonth(p.start, true)).reverse().join(', ')
    potentials.forEach((p) => out.push({
      id: `potential-${p.id}`, kind: 'opportunity',
      title: `${name(p.id)}: your own best month shows what's possible`,
      what: `Non-essential ${name(p.id).toLowerCase()} spending ranged from ${formatMoney(p.min)} to ${formatMoney(p.max)} a month (${span}), averaging ${formatMoney(p.avg)}.`,
      why: 'You have already managed the lower amount, so it is a realistic target rather than a generic rule.',
      action: `Set a ${name(p.id).toLowerCase()} budget of ${formatMoney(p.min)}.`,
      impact: { monthly: p.save, annual: p.save * 12, basis: 'potential' },
      basis: `Complete months ${span}. Saving = average minus your lowest month.`,
      link: { href: '#/budgets', label: 'Set a budget' },
    }))
  }

  // ── 7. Unusual transactions ────────────────────────────────────────────────────────────
  const lookback = shiftPeriod(m, -3).start
  for (const x of txs) {
    if (x.kind !== 'expense' || x.date < window.start || x.date > window.end || x.amountCents < 50_000 || x.recurringId) continue
    const history = txs.filter((y) => y.kind === 'expense' && y.categoryId === x.categoryId && y.date >= lookback && y.date < m.start).map((y) => y.amountCents)
    if (history.length < 3) continue
    const med = median(history)
    if (x.amountCents >= med * 3) out.push({
      id: `unusual-${x.id}`, kind: 'info',
      title: `Unusually large ${name(x.categoryId).toLowerCase()} payment`,
      what: `“${x.name}” on ${x.date.split('-').reverse().join('/')} was ${formatMoney(x.amountCents)}. Your typical ${name(x.categoryId).toLowerCase()} payment over the previous three months was about ${formatMoney(Math.round(med))}.`,
      why: 'Large one-off payments can hide errors, duplicate charges or costs worth planning for next time.',
      action: 'Confirm the amount is correct. If it repeats yearly, consider a savings goal for it.',
      basis: `${history.length} earlier ${name(x.categoryId).toLowerCase()} payments since ${lookback.split('-').reverse().join('/')}.`,
    })
  }

  // ── 8. Budgets ─────────────────────────────────────────────────────────────────────────
  for (const l of budgetLines(input.budgets, txs, { ...m, end: window.end })) {
    const nm = l.categoryId === '__overall__' ? 'overall' : name(l.categoryId).toLowerCase()
    if (l.over) out.push({
      id: `budget-over-${l.categoryId}`, kind: 'warning',
      title: `Over your ${nm} budget by ${formatMoney(-l.remaining)}`,
      what: `You've spent ${formatMoney(l.spent)} against a ${formatMoney(l.budget)} ${nm} budget in ${label}.`,
      why: 'Overspending one budget usually comes out of what you planned to save.',
      action: partial ? 'Pause spending in this category for the rest of the month if you can.' : 'Either adjust the budget to something realistic or plan specific cuts for next month.',
      basis: `Budget versus actual for ${label}.`,
      link: { href: '#/budgets', label: 'Budgets' },
    })
  }

  // ── 9. Income concentration ────────────────────────────────────────────────────────────
  const incomeMonths = recentCompleteMonths(txs.filter((x) => x.kind === 'income'), partial ? t0 : shiftPeriod(m, 1).start, 3)
  if (incomeMonths.length >= 1) {
    const from = incomeMonths[incomeMonths.length - 1]!.start, to = incomeMonths[0]!.end
    const inc = byCategory(txs, 'income', from, to)
    const total = [...inc.values()].reduce((s, v) => s + v, 0)
    const top = [...inc].sort((a, b) => b[1] - a[1])[0]
    if (top && total > 0 && top[1] / total >= 0.9) out.push({
      id: 'income-concentration', kind: 'opportunity',
      title: `${formatPct(pct(top[1], total), 0)} of your income comes from one source`,
      what: `${name(top[0])} made up ${formatMoney(top[1])} of ${formatMoney(total)} income over ${incomeMonths.length} month${incomeMonths.length > 1 ? 's' : ''}.`,
      why: 'Depending on one income source means any change to it affects everything else.',
      action: 'Explore a small second income stream that uses skills you already have.',
      basis: `Income from ${formatMonth(from, true)} to ${formatMonth(to, true)}.`,
      link: { href: '#/opportunities', label: 'Income opportunities' },
    })
  }

  // ── 10. Goals ──────────────────────────────────────────────────────────────────────────
  for (const g of input.goals.filter((x) => !x.archived)) {
    const p = goalProgress(g, input.goalContributions, t0)
    if (p.status === 'behind' && p.requiredMonthly !== null) out.push({
      id: `goal-behind-${g.id}`, kind: 'warning',
      title: `“${g.name}” is behind schedule`,
      what: `You need ${formatMoney(p.requiredMonthly)} a month to reach ${formatMoney(g.targetCents)} by the target date, but have averaged ${formatMoney(p.avgMonthly3m)} over the last three months.`,
      why: 'Small shortfalls compound: the later you adjust, the larger the monthly amount becomes.',
      action: `Increase contributions by ${formatMoney(p.requiredMonthly - p.avgMonthly3m)} a month, or move the target date.`,
      basis: 'Goal contributions over the last three months.',
      link: { href: '#/goals', label: 'Goals' },
    })
    else if (p.status === 'on-track' && p.avgMonthly3m > 0) out.push({
      id: `goal-ok-${g.id}`, kind: 'positive',
      title: `“${g.name}” is on track`,
      what: `You're contributing ${formatMoney(p.avgMonthly3m)} a month on average; ${formatMoney(p.requiredMonthly ?? 0)} is needed.`,
      why: 'Consistent contributions are what make savings goals work.',
      action: 'Keep it going. If you get a raise or bonus, consider adding to it.',
      basis: 'Goal contributions over the last three months.',
    })
  }

  // ── 11. Recurring commitments ──────────────────────────────────────────────────────────
  const committed = input.recurring.filter((r) => r.active && r.kind === 'expense').reduce((s, r) => s + monthlyEquivalent(r.amountCents, r.frequency), 0)
  const incomeBase = priorComplete.length ? Math.round(priorComplete.reduce((s, p) => s + totals(txs, p.start, p.end).income, 0) / priorComplete.length) : (!partial ? cur.income : 0)
  if (committed > 0 && incomeBase > 0) out.push({
    id: 'commitments', kind: 'info',
    title: `${formatPct(pct(committed, incomeBase), 0)} of your income is committed before you spend anything`,
    what: `Your recurring expenses add up to ${formatMoney(committed)} a month, against average income of ${formatMoney(incomeBase)}.`,
    why: 'Fixed commitments are hard to change quickly, so they set how much flexibility you have each month.',
    action: 'Review the larger commitments once a year: insurance, phone and internet plans are often negotiable.',
    basis: 'Active recurring expense items, converted to monthly amounts.',
    link: { href: '#/transactions?tab=recurring', label: 'Recurring items' },
  })

  const order: Record<InsightKind, number> = { warning: 0, opportunity: 1, positive: 2, info: 3 }
  out.sort((a, b) => order[a.kind] - order[b.kind] || Math.abs(b.impact?.monthly ?? 0) - Math.abs(a.impact?.monthly ?? 0))
  return { insights: out, context }
}
