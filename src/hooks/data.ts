import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo } from 'react'
import { db } from '@/db/db'
import type { Category } from '@/db/schema'
import { setCurrency } from '@/lib/money'

/** Live queries: components re-render automatically whenever IndexedDB changes. */

const EMPTY: never[] = []

export const useTransactions = () => useLiveQuery(() => db.transactions.orderBy('date').reverse().toArray(), []) ?? EMPTY
export const useRecurring = () => useLiveQuery(() => db.recurring.orderBy('nextDueDate').toArray(), []) ?? EMPTY
export const useBudgets = () => useLiveQuery(() => db.budgets.toArray(), []) ?? EMPTY
export const useGoals = () => useLiveQuery(() => db.goals.toArray(), []) ?? EMPTY
export const useGoalContributions = () => useLiveQuery(() => db.goalContributions.orderBy('date').reverse().toArray(), []) ?? EMPTY
export const useInvestments = () => useLiveQuery(() => db.investments.toArray(), []) ?? EMPTY
export const useInvestmentFlows = () => useLiveQuery(() => db.investmentFlows.orderBy('date').reverse().toArray(), []) ?? EMPTY
export const useInvestmentValuations = () => useLiveQuery(() => db.investmentValuations.orderBy('date').reverse().toArray(), []) ?? EMPTY
export const useBalanceItems = () => useLiveQuery(() => db.balanceItems.toArray(), []) ?? EMPTY
export const useBalanceValuations = () => useLiveQuery(() => db.balanceValuations.orderBy('date').reverse().toArray(), []) ?? EMPTY
export const useOpportunities = () => useLiveQuery(() => db.opportunities.toArray(), []) ?? EMPTY
export const useBackupLog = () => useLiveQuery(() => db.backupLog.orderBy('createdAt').reverse().toArray(), []) ?? EMPTY

/** Settings as a key → value map. `undefined` while loading. */
export function useSettings() {
  const rows = useLiveQuery(() => db.settings.toArray(), [])
  return useMemo(() => (rows ? Object.fromEntries(rows.map((r) => [r.key, r.value])) as Record<string, unknown> : undefined), [rows])
}

/** Keeps the money formatter in sync with the currency setting. */
export function useCurrencySync() {
  const s = useSettings()
  const code = typeof s?.currency === 'string' ? s.currency : 'ZAR'
  useEffect(() => setCurrency(code), [code])
  setCurrency(code) // also apply synchronously for this render
  return code
}

export function useCategories() {
  const cats = useLiveQuery(() => db.categories.orderBy('name').toArray(), []) ?? (EMPTY as Category[])
  return useMemo(() => {
    const byId = new Map(cats.map((c) => [c.id, c]))
    return {
      all: cats,
      byId,
      income: cats.filter((c) => c.kind === 'income'),
      expense: cats.filter((c) => c.kind === 'expense'),
      name: (id: string) => (id ? byId.get(id)?.name ?? 'Unknown category' : 'Transfer'),
      color: (id: string) => byId.get(id)?.color ?? '#8A8F7D',
    }
  }, [cats])
}
export type CategoryLookup = ReturnType<typeof useCategories>

/** Total record count, used for backup reminders and empty states. */
export const useRecordCount = () =>
  useLiveQuery(async () => {
    const counts = await Promise.all([db.transactions.count(), db.goals.count(), db.investments.count(), db.balanceItems.count(), db.opportunities.count(), db.budgets.count()])
    return counts.reduce((a, b) => a + b, 0)
  }, [])
