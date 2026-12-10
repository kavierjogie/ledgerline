import type { RecurringRule, Transaction } from '@/db/schema'

let n = 0
const T = '2026-01-01T00:00:00.000Z'
export const stamp = { createdAt: T, updatedAt: T }

export function tx(p: Partial<Transaction> & Pick<Transaction, 'kind' | 'amountCents' | 'date'>): Transaction {
  return { id: `t${++n}`, name: p.kind, categoryId: '', ...stamp, ...p }
}

export function rule(p: Partial<RecurringRule> & Pick<RecurringRule, 'kind' | 'amountCents'>): RecurringRule {
  return { id: `r${++n}`, name: p.kind === 'income' ? 'Salary' : 'Expense', categoryId: p.kind === 'income' ? '' : 'exp-other', frequency: 'monthly', startDate: '2026-01-01', active: true, essential: p.kind === 'expense' ? true : undefined, ...stamp, ...p }
}
