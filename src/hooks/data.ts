import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db } from '@/db/db'
import type { Category } from '@/db/schema'
import { SKILLS, type Skill } from '@/lib/opportunities'
import type { Cents } from '@/lib/money'

/** Live queries: components re-render automatically whenever IndexedDB changes. */

const EMPTY: never[] = []

export const useTransactions = () => useLiveQuery(() => db.transactions.orderBy('date').reverse().toArray(), []) ?? EMPTY
export const useRecurring = () => useLiveQuery(() => db.recurring.toArray(), []) ?? EMPTY
export const useOpportunities = () => useLiveQuery(() => db.opportunities.toArray(), []) ?? EMPTY
export const useBackupLog = () => useLiveQuery(() => db.backupLog.orderBy('createdAt').reverse().toArray(), []) ?? EMPTY

/** Settings as a key → value map. `undefined` while loading. */
export function useSettings() {
  const rows = useLiveQuery(() => db.settings.toArray(), [])
  return useMemo(() => (rows ? Object.fromEntries(rows.map((r) => [r.key, r.value])) as Record<string, unknown> : undefined), [rows])
}

/** The user's own estimate of monthly everyday spending (groceries, fuel…), or null if not set. */
export function useEverydaySpending(): Cents | null {
  const v = useSettings()?.everydaySpendingCents
  return typeof v === 'number' ? v : null
}

/** Skills used to rank income opportunities. Defaults to all listed skills. */
export function useSkills(): Skill[] {
  const v = useSettings()?.skills
  return Array.isArray(v) ? (v.filter((s) => (SKILLS as readonly string[]).includes(s)) as Skill[]) : [...SKILLS]
}

export function useCategories() {
  const cats = useLiveQuery(() => db.categories.orderBy('name').toArray(), []) ?? (EMPTY as Category[])
  return useMemo(() => {
    const byId = new Map(cats.map((c) => [c.id, c]))
    return {
      all: cats,
      byId,
      expense: cats.filter((c) => c.kind === 'expense'),
      name: (id: string) => byId.get(id)?.name ?? 'Uncategorised',
      color: (id: string) => byId.get(id)?.color ?? '#8A8F7D',
    }
  }, [cats])
}
export type CategoryLookup = ReturnType<typeof useCategories>

/** Records that matter for backup reminders. */
export const useRecordCount = () =>
  useLiveQuery(async () => (await db.recurring.count()) + (await db.transactions.count()) + (await db.opportunities.count()), [])
