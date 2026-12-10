import { db, newId, nowISO } from './db'
import type {
  BalanceItem, Budget, Category, Goal, Investment, InvestmentFlow, Opportunity, RecurringRule, Transaction,
} from './schema'
import { occurrenceDate, type Frequency } from '@/lib/recurring'
import { today, type ISODate } from '@/lib/dates'
import type { Cents } from '@/lib/money'

/** Write helpers. Every multi-table change runs in a single transaction (all-or-nothing). */

type Draft<T> = Omit<T, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }

function stamp<T extends object>(d: T & { id?: string }, existing?: { createdAt: string }) {
  const t = nowISO()
  return { ...d, id: d.id ?? newId(), createdAt: existing?.createdAt ?? t, updatedAt: t }
}

// ── Transactions & recurring ────────────────────────────────────────────────────────────────

export async function saveTransaction(draft: Draft<Transaction>, recurring?: Frequency) {
  return db.transaction('rw', db.transactions, db.recurring, async () => {
    const existing = draft.id ? await db.transactions.get(draft.id) : undefined
    const tx = stamp(draft, existing) as Transaction
    if (!existing && recurring && tx.kind !== 'transfer') {
      const rule = stamp({
        kind: tx.kind, name: tx.name, amountCents: tx.amountCents, categoryId: tx.categoryId,
        frequency: recurring, startDate: tx.date, nextIndex: 1, nextDueDate: occurrenceDate(tx.date, recurring, 1),
        active: true, description: tx.description, paymentMethod: tx.paymentMethod, essential: tx.essential,
      }) as RecurringRule
      await db.recurring.add(rule)
      tx.recurringId = rule.id
    }
    await db.transactions.put(tx)
    return tx
  })
}

export const deleteTransaction = (id: string) => db.transactions.delete(id)

/**
 * Record the next due occurrence of a rule as a real transaction, then advance the rule.
 * Defaults to the due date, or today if it's being paid early, so future money is never counted.
 */
export async function postRecurring(ruleId: string, amountCents?: Cents, date?: ISODate) {
  return db.transaction('rw', db.transactions, db.recurring, async () => {
    const r = await db.recurring.get(ruleId)
    if (!r) throw new Error('Recurring item not found')
    await db.transactions.add(stamp({
      kind: r.kind, name: r.name, amountCents: amountCents ?? r.amountCents, categoryId: r.categoryId,
      date: date ?? (r.nextDueDate > today() ? today() : r.nextDueDate), description: r.description, paymentMethod: r.paymentMethod, essential: r.essential,
      recurringId: r.id,
    }) as Transaction)
    await advanceRule(r)
  })
}

export async function skipRecurring(ruleId: string) {
  const r = await db.recurring.get(ruleId)
  if (r) await advanceRule(r)
}

async function advanceRule(r: RecurringRule) {
  const nextIndex = r.nextIndex + 1
  await db.recurring.update(r.id, { nextIndex, nextDueDate: occurrenceDate(r.startDate, r.frequency, nextIndex), updatedAt: nowISO() })
}

export async function updateRule(id: string, changes: Partial<Pick<RecurringRule, 'name' | 'amountCents' | 'categoryId' | 'active' | 'essential' | 'paymentMethod' | 'description'>>) {
  await db.recurring.update(id, { ...changes, updatedAt: nowISO() })
}

/** Deleting a rule keeps the transactions it already produced. */
export const deleteRule = (id: string) => db.recurring.delete(id)

// ── Categories & budgets ────────────────────────────────────────────────────────────────────

export async function saveCategory(draft: Draft<Category>) {
  const existing = draft.id ? await db.categories.get(draft.id) : undefined
  await db.categories.put(stamp(draft, existing) as Category)
}

/** Categories in use can only be archived, so historical records keep their meaning. */
export async function removeCategory(id: string): Promise<'deleted' | 'archived'> {
  return db.transaction('rw', db.categories, db.transactions, db.recurring, db.budgets, async () => {
    const used = (await db.transactions.where('categoryId').equals(id).count()) + (await db.recurring.filter((r) => r.categoryId === id).count())
    if (used > 0) {
      await db.categories.update(id, { archived: true, updatedAt: nowISO() })
      return 'archived'
    }
    await db.budgets.where('categoryId').equals(id).delete()
    await db.categories.delete(id)
    return 'deleted'
  })
}

export async function setBudget(categoryId: string, amountCents: Cents | null) {
  await db.transaction('rw', db.budgets, async () => {
    const existing = await db.budgets.where('categoryId').equals(categoryId).first()
    if (amountCents === null) {
      if (existing) await db.budgets.delete(existing.id)
      return
    }
    await db.budgets.put(stamp({ id: existing?.id, categoryId, amountCents }, existing) as Budget)
  })
}

// ── Goals ───────────────────────────────────────────────────────────────────────────────────

export async function saveGoal(draft: Draft<Goal>) {
  const existing = draft.id ? await db.goals.get(draft.id) : undefined
  const g = stamp(draft, existing) as Goal
  await db.goals.put(g)
  return g
}

export function deleteGoal(id: string) {
  return db.transaction('rw', db.goals, db.goalContributions, async () => {
    await db.goalContributions.where('goalId').equals(id).delete()
    await db.goals.delete(id)
  })
}

export const addGoalContribution = (goalId: string, amountCents: Cents, date: ISODate, note?: string) =>
  db.goalContributions.add(stamp({ goalId, amountCents, date, note }))
export const deleteGoalContribution = (id: string) => db.goalContributions.delete(id)

// ── Investments ─────────────────────────────────────────────────────────────────────────────

export async function createInvestment(draft: Draft<Investment>, initial: { amountCents: Cents; valueCents: Cents; date: ISODate }) {
  return db.transaction('rw', db.investments, db.investmentFlows, db.investmentValuations, async () => {
    const inv = stamp(draft) as Investment
    await db.investments.add(inv)
    if (initial.amountCents > 0) await db.investmentFlows.add(stamp({ investmentId: inv.id, kind: 'contribution', amountCents: initial.amountCents, date: initial.date, note: 'Initial investment' }) as InvestmentFlow)
    await db.investmentValuations.add(stamp({ investmentId: inv.id, valueCents: initial.valueCents, date: initial.date }))
    return inv
  })
}

export async function updateInvestment(id: string, changes: Partial<Pick<Investment, 'name' | 'type' | 'notes' | 'archived'>>) {
  await db.investments.update(id, { ...changes, updatedAt: nowISO() })
}

export function deleteInvestment(id: string) {
  return db.transaction('rw', db.investments, db.investmentFlows, db.investmentValuations, async () => {
    await db.investmentFlows.where('investmentId').equals(id).delete()
    await db.investmentValuations.where('investmentId').equals(id).delete()
    await db.investments.delete(id)
  })
}

export const addInvestmentFlow = (f: Draft<InvestmentFlow>) => db.investmentFlows.add(stamp(f) as InvestmentFlow)
export const deleteInvestmentFlow = (id: string) => db.investmentFlows.delete(id)
export const addValuation = (investmentId: string, valueCents: Cents, date: ISODate) =>
  db.investmentValuations.add(stamp({ investmentId, valueCents, date }))
export const deleteValuation = (id: string) => db.investmentValuations.delete(id)

// ── Assets & liabilities ────────────────────────────────────────────────────────────────────

export async function createBalanceItem(draft: Draft<BalanceItem>, valueCents: Cents, date: ISODate) {
  return db.transaction('rw', db.balanceItems, db.balanceValuations, async () => {
    const item = stamp(draft) as BalanceItem
    await db.balanceItems.add(item)
    await db.balanceValuations.add(stamp({ itemId: item.id, valueCents, date }))
  })
}
export async function updateBalanceItem(id: string, changes: Partial<Pick<BalanceItem, 'name' | 'type' | 'notes' | 'archived'>>) {
  await db.balanceItems.update(id, { ...changes, updatedAt: nowISO() })
}
export const addBalanceValuation = (itemId: string, valueCents: Cents, date: ISODate) =>
  db.balanceValuations.add(stamp({ itemId, valueCents, date }))
export function deleteBalanceItem(id: string) {
  return db.transaction('rw', db.balanceItems, db.balanceValuations, async () => {
    await db.balanceValuations.where('itemId').equals(id).delete()
    await db.balanceItems.delete(id)
  })
}

// ── Opportunities ───────────────────────────────────────────────────────────────────────────

export async function saveOpportunity(draft: Draft<Opportunity>) {
  const existing = draft.id ? await db.opportunities.get(draft.id) : undefined
  const o = stamp(draft, existing) as Opportunity
  await db.opportunities.put(o)
  return o
}

/** Linked transactions stay (they are real money) but lose the link. */
export function deleteOpportunity(id: string) {
  return db.transaction('rw', db.opportunities, db.transactions, async () => {
    await db.transactions.where('opportunityId').equals(id).modify((t) => { delete t.opportunityId })
    await db.opportunities.delete(id)
  })
}

// ── Settings ────────────────────────────────────────────────────────────────────────────────

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const s = await db.settings.get(key)
  return s === undefined ? fallback : (s.value as T)
}
export const setSetting = (key: string, value: unknown) => db.settings.put({ key, value })
