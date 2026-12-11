import { db, newId, nowISO } from './db'
import type { Category, Opportunity, RecurringRule, Transaction } from './schema'
import { isLegacyTransaction } from '@/lib/cashflow'
import { today, type ISODate } from '@/lib/dates'

/** Write helpers. Every multi-record change runs in a single transaction (all-or-nothing). */

type Draft<T> = Omit<T, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }

function stamp<T extends object>(d: T & { id?: string }, existing?: { createdAt: string }) {
  const t = nowISO()
  return { ...d, id: d.id ?? newId(), createdAt: existing?.createdAt ?? t, updatedAt: t }
}

// ── Recurring income and expenses ───────────────────────────────────────────────────────────

/** Saves a schedule. Editing the amount updates the same record and remembers the old amount. */
export function saveRule(draft: Draft<RecurringRule>) {
  return db.transaction('rw', db.recurring, async () => {
    const existing = draft.id ? await db.recurring.get(draft.id) : undefined
    const changed = existing && existing.amountCents !== draft.amountCents
    const r = stamp(changed ? { ...draft, previousAmountCents: existing.amountCents, amountChangedOn: today() } : draft, existing) as RecurringRule
    await db.recurring.put(r)
    return r
  })
}

export const setRuleActive = (id: string, active: boolean) => db.recurring.update(id, { active, updatedAt: nowISO() })

/** Deletes a schedule and its payment confirmations (the dialog states how many). */
export function deleteRule(id: string) {
  return db.transaction('rw', db.recurring, db.transactions, async () => {
    await db.transactions.where('recurringId').equals(id).filter((t) => !!t.occurrence).delete()
    await db.recurring.delete(id)
  })
}

/** Marks one scheduled occurrence as actually paid/received. Idempotent: never creates a second confirmation. */
export function confirmOccurrence(rule: RecurringRule, occurrence: ISODate) {
  return db.transaction('rw', db.transactions, async () => {
    if (await db.transactions.where('[recurringId+occurrence]').equals([rule.id, occurrence]).count()) return
    const t = today()
    await db.transactions.add(stamp({
      kind: rule.kind, name: rule.name, amountCents: rule.amountCents, categoryId: rule.categoryId,
      date: occurrence > t ? t : occurrence, recurringId: rule.id, occurrence, essential: rule.essential,
    }) as Transaction)
  })
}

export const unconfirmOccurrence = (ruleId: string, occurrence: ISODate) =>
  db.transactions.where('[recurringId+occurrence]').equals([ruleId, occurrence]).delete()

// ── Additional income and opportunity results ───────────────────────────────────────────────

export async function saveTransaction(draft: Draft<Transaction>) {
  const existing = draft.id ? await db.transactions.get(draft.id) : undefined
  const t = stamp(draft, existing) as Transaction
  await db.transactions.put(t)
  return t
}

export const deleteTransaction = (id: string) => db.transactions.delete(id)

// ── Categories ──────────────────────────────────────────────────────────────────────────────

export async function saveCategory(draft: Draft<Category>) {
  const existing = draft.id ? await db.categories.get(draft.id) : undefined
  await db.categories.put(stamp(draft, existing) as Category)
}

/** Categories in use can only be archived, so existing records keep their meaning. */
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

// ── Opportunities ───────────────────────────────────────────────────────────────────────────

export async function saveOpportunity(draft: Draft<Opportunity>) {
  const existing = draft.id ? await db.opportunities.get(draft.id) : undefined
  const o = stamp(draft, existing) as Opportunity
  await db.opportunities.put(o)
  return o
}

/**
 * Turns an outstanding payment into received income in one transaction: the income entry is
 * created and the outstanding item removed together, so the money is never counted twice.
 */
export function receiveOutstanding(opportunityId: string, itemId: string, date: ISODate) {
  return db.transaction('rw', db.opportunities, db.transactions, async () => {
    const o = await db.opportunities.get(opportunityId)
    const item = o?.outstanding?.find((x) => x.id === itemId)
    if (!o || !item) return
    await db.transactions.add(stamp({
      kind: 'income', name: item.note || `Payment from ${item.customer}`, amountCents: item.amountCents, categoryId: '', date,
      opportunityId, customer: item.customer,
    }) as Transaction)
    await db.opportunities.put({ ...o, outstanding: o.outstanding!.filter((x) => x.id !== itemId), updatedAt: nowISO() })
  })
}

/** Linked income and costs stay (they are real money) but lose the link. */
export function deleteOpportunity(id: string) {
  return db.transaction('rw', db.opportunities, db.transactions, async () => {
    await db.transactions.where('opportunityId').equals(id).modify((t) => { delete t.opportunityId })
    await db.opportunities.delete(id)
  })
}

// ── Legacy data from removed features ───────────────────────────────────────────────────────

export const LEGACY_TABLES = ['budgets', 'goals', 'goalContributions', 'investments', 'investmentFlows', 'investmentValuations', 'balanceItems', 'balanceValuations'] as const

export async function legacyCounts() {
  const tables = Object.fromEntries(await Promise.all(LEGACY_TABLES.map(async (t) => [t, await db.table(t).count()] as const)))
  const transactions = await db.transactions.filter(isLegacyTransaction).count()
  return { transactions, ...tables } as Record<'transactions' | (typeof LEGACY_TABLES)[number], number>
}

/** Explicit, user-confirmed only: permanently removes records from the removed features. */
export function deleteLegacyData() {
  return db.transaction('rw', [db.transactions, ...LEGACY_TABLES.map((t) => db.table(t))], async () => {
    await db.transactions.filter(isLegacyTransaction).delete()
    for (const t of LEGACY_TABLES) await db.table(t).clear()
  })
}

// ── Settings ────────────────────────────────────────────────────────────────────────────────

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const s = await db.settings.get(key)
  return s === undefined ? fallback : (s.value as T)
}
export const setSetting = (key: string, value: unknown) => db.settings.put({ key, value })
