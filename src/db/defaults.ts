import type { Category } from './schema'

const INCOME: [string, string, string][] = [
  ['inc-salary', 'Salary', '#1F5C45'],
  ['inc-freelance', 'Freelance work', '#3E8E6A'],
  ['inc-business', 'Business income', '#5A9F80'],
  ['inc-investment', 'Investment income', '#2F6F8F'],
  ['inc-interest', 'Interest', '#4F86A3'],
  ['inc-other', 'Other income', '#8A8F7D'],
]

// [id, name, colour, essential by default]
const EXPENSE: [string, string, string, boolean][] = [
  ['exp-housing', 'Housing', '#1F5C45', true],
  ['exp-groceries', 'Groceries', '#3E8E6A', true],
  ['exp-transport', 'Transport', '#2F6F8F', true],
  ['exp-utilities', 'Electricity and utilities', '#C29B2E', true],
  ['exp-internet', 'Internet and phone', '#5A7FB0', true],
  ['exp-subscriptions', 'Subscriptions', '#8E5BA8', false],
  ['exp-entertainment', 'Entertainment', '#C2615A', false],
  ['exp-eating-out', 'Eating out', '#D08A3E', false],
  ['exp-shopping', 'Shopping', '#B0577F', false],
  ['exp-healthcare', 'Healthcare', '#4E9A9A', true],
  ['exp-education', 'Education', '#6B7FC4', true],
  ['exp-insurance', 'Insurance', '#6F7F5E', true],
  ['exp-debt', 'Debt repayments', '#A63D32', true],
  ['exp-other', 'Other', '#8A8F7D', false],
]

export function defaultCategories(at = new Date().toISOString()): Category[] {
  return [
    ...INCOME.map(([id, name, color]) => ({ id, kind: 'income' as const, name, color, isDefault: true, archived: false, createdAt: at, updatedAt: at })),
    ...EXPENSE.map(([id, name, color, essentialDefault]) => ({ id, kind: 'expense' as const, name, color, isDefault: true, essentialDefault, archived: false, createdAt: at, updatedAt: at })),
  ]
}

export const CATEGORY_COLORS = ['#1F5C45', '#3E8E6A', '#2F6F8F', '#5A7FB0', '#6B7FC4', '#8E5BA8', '#B0577F', '#C2615A', '#D08A3E', '#C29B2E', '#6F7F5E', '#4E9A9A', '#8A8F7D']
