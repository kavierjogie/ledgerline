import type { Opportunity, RecurringRule, Transaction } from '@/db/schema'
import { activeRules, incomeBreakdown, monthProjection, opportunityResults, recentChanges, summarise } from './cashflow'
import { formatDate, periodContaining } from './dates'
import { formatMoney, formatPct, type Cents } from './money'
import { monthlyEquivalent } from './recurring'

/**
 * Deterministic recommendations from the data the app actually holds: recurring schedules,
 * additional income and opportunity results. No rule talks about day-to-day spending, because
 * the app doesn't record it. Each insight states the figures it used.
 */

export type InsightTone = 'warning' | 'opportunity' | 'positive' | 'info'

export interface Insight {
  id: string
  tone: InsightTone
  title: string
  /** What it means and what you could do. */
  detail: string
  /** The figures used, so every claim can be checked. */
  basis: string
  link?: { href: string; label: string }
}

export interface InsightInput {
  rules: readonly RecurringRule[]
  transactions: readonly Transaction[]
  opportunities: readonly Opportunity[]
  everydaySpending: Cents | null
  today: string
  /** Name of the highest-ranked recurring-income opportunity, used in suggestions. */
  recurringIdea?: string
}

const HIGH_COMMITMENT = 70
const NOTABLE_COMMITMENT = 50
const CONCENTRATION = 80

export function generateInsights(input: InsightInput): Insight[] {
  const { rules, transactions: txs, today } = input
  const s = summarise(rules, input.everydaySpending)
  const out: Insight[] = []
  const perMonth = (c: Cents) => `${formatMoney(c)} a month`

  if (s.monthlyIncome === 0 && s.monthlyExpenses > 0) {
    out.push({
      id: 'no-income', tone: 'info', title: 'Add your income to see your position',
      detail: 'Recurring expenses are recorded but no active income source is, so commitments can’t be compared with income yet.',
      basis: `${perMonth(s.monthlyExpenses)} of active recurring expenses; no active income sources.`,
      link: { href: '#/income', label: 'Add income' },
    })
  }

  // 1. Commitments versus income
  if (s.monthlyIncome > 0 && s.remaining < 0) {
    out.push({
      id: 'over-committed', tone: 'warning', title: `Recurring commitments exceed expected income by ${perMonth(-s.remaining)}`,
      detail: 'Before any everyday spending, the recorded commitments already need more than your regular income. Review the largest non-essential items first.',
      basis: `${perMonth(s.monthlyExpenses)} recurring expenses vs ${perMonth(s.monthlyIncome)} expected income.`,
      link: { href: '#/expenses', label: 'Review commitments' },
    })
  } else if (s.committedPct !== null && s.committedPct >= NOTABLE_COMMITMENT) {
    out.push({
      id: 'commitment-share', tone: s.committedPct >= HIGH_COMMITMENT ? 'warning' : 'info',
      title: `${formatPct(s.committedPct, 0)} of your income is committed to recurring expenses`,
      detail: `That leaves ${perMonth(s.remaining)} for everyday spending and saving. Fixed commitments are slow to change, so a high share means less room for surprises.`,
      basis: `${perMonth(s.monthlyExpenses)} recurring expenses ÷ ${perMonth(s.monthlyIncome)} expected income.`,
      link: { href: '#/expenses', label: 'Recurring expenses' },
    })
  }

  // 2. Non-essential items worth reviewing
  const optional = activeRules(rules, 'expense').filter((r) => !r.essential)
  if (optional.length >= 2) {
    const monthly = optional.reduce((t, r) => t + monthlyEquivalent(r.amountCents, r.frequency), 0)
    out.push({
      id: 'non-essential', tone: 'opportunity', title: `${optional.length} non-essential commitments could be reviewed`,
      detail: `Together they cost ${perMonth(monthly)} (${formatMoney(monthly * 12)} a year). Check which ones you still use; cancelling any one of them saves its full annual cost.`,
      basis: `Active expenses marked non-essential: ${optional.map((r) => `${r.name} (${formatMoney(monthlyEquivalent(r.amountCents, r.frequency))}/month)`).join(', ')}.`,
      link: { href: '#/expenses', label: 'Review them' },
    })
  }

  // 3. Increased commitments
  const increases = recentChanges(rules, 'expense', today).filter((c) => c.monthlyDiff > 0)
  if (increases.length) {
    const total = increases.reduce((t, c) => t + c.monthlyDiff, 0)
    out.push({
      id: 'increases', tone: 'warning', title: `Recurring expenses have increased by ${perMonth(total)}`,
      detail: `${increases.length === 1 ? 'One commitment has' : `${increases.length} commitments have`} gone up in the last 12 months. Price increases are often negotiable, or a cheaper plan may exist.`,
      basis: increases.map((c) => `${c.rule.name}: ${formatMoney(c.from)} → ${formatMoney(c.to)} on ${formatDate(c.on)}`).join('; ') + '.',
      link: { href: '#/expenses', label: 'See changes' },
    })
  }

  // 4. Payments due before income arrives this month
  const month = periodContaining(today)
  const p = monthProjection(rules, txs, month)
  if (p.income > 0 && p.lowest.amount < 0) {
    out.push({
      id: 'before-payday', tone: 'info', title: `${formatMoney(-p.lowest.amount)} falls due before income arrives`,
      detail: `Your position this month dips lowest on ${formatDate(p.lowest.date)}. Keep at least this much available at the start of the month so debit orders don't bounce.`,
      basis: `Scheduled income and payments for ${month.label}, from the 1st onwards.`,
    })
  }

  // 5. Dependence on one income source
  const shares = incomeBreakdown(rules, txs, today)
  const top = shares[0]
  if (top && top.share !== null && top.share >= CONCENTRATION && s.monthlyIncome > 0) {
    out.push({
      id: 'concentration', tone: 'opportunity', title: `${formatPct(top.share, 0)} of your income comes from ${top.name}`,
      detail: `If that source changes, everything else changes with it. ${input.recurringIdea ? `A small recurring stream such as ${input.recurringIdea.toLowerCase()} would diversify your income without taking much time each month.` : 'A small second income stream using skills you already have would reduce that risk.'}${s.remaining > 0 ? ` With ${perMonth(s.remaining)} left after commitments, a low-cost start doesn't need extra money, mainly time.` : ''}`,
      basis: `Income sources at their monthly equivalent${shares.some((x) => x.additional) ? ', plus additional income averaged over 12 months' : ''}.`,
      link: { href: '#/opportunities', label: 'Discover opportunities' },
    })
  }

  // 6. Opportunities that are actually earning
  for (const o of input.opportunities) {
    const r = opportunityResults(o.id, txs)
    if (r.revenue > 0 && r.profit > 0) {
      out.push({
        id: `opp-${o.id}`, tone: 'positive', title: `${o.name} has made ${formatMoney(r.profit)} profit`,
        detail: o.status === 'earning' ? 'It is producing real income. Consider whether a recurring offer (a monthly plan or retainer) could make it steadier.' : 'It has produced real income. Mark it as earning if it continues.',
        basis: `${formatMoney(r.revenue)} income − ${formatMoney(r.costs)} costs recorded against this opportunity.`,
        link: { href: '#/my-opportunities', label: 'My opportunities' },
      })
    }
  }

  const order: Record<InsightTone, number> = { warning: 0, opportunity: 1, info: 2, positive: 3 }
  return out.sort((a, b) => order[a.tone] - order[b.tone])
}
