import type { Transaction } from '@/db/schema'

let n = 0
const T = '2026-01-01T00:00:00.000Z'
export function tx(p: Partial<Transaction> & Pick<Transaction, 'kind' | 'amountCents' | 'date'>): Transaction {
  return { id: `t${++n}`, name: p.kind, categoryId: p.kind === 'income' ? 'inc-salary' : 'exp-other', createdAt: T, updatedAt: T, ...p }
}
export const stamp = { createdAt: T, updatedAt: T }
