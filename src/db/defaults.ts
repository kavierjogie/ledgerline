import type { Category } from './schema'

// Income categories are kept for older records; income sources no longer need one.
const INCOME: [string, string, string][] = [
  ['inc-salary', 'Salary', '#1F5C45'],
  ['inc-freelance', 'Freelance work', '#3E8E6A'],
  ['inc-other', 'Other income', '#8A8F7D'],
]

// Recurring-commitment categories: [id, name, colour, essential by default]
const EXPENSE: [string, string, string, boolean][] = [
  ['exp-housing', 'Rent and housing', '#1F5C45', true],
  ['exp-utilities', 'Electricity and utilities', '#C29B2E', true],
  ['exp-internet', 'Internet', '#5A7FB0', true],
  ['exp-mobile', 'Mobile data and airtime', '#6B7FC4', true],
  ['exp-transport', 'Transport', '#2F6F8F', true],
  ['exp-insurance', 'Insurance', '#6F7F5E', true],
  ['exp-healthcare', 'Medical aid and healthcare', '#4E9A9A', true],
  ['exp-debt', 'Loan repayments', '#A63D32', true],
  ['exp-education', 'Education', '#3E8E6A', true],
  ['exp-subscriptions', 'Subscriptions', '#8E5BA8', false],
  ['exp-fitness', 'Gym and fitness', '#D08A3E', false],
  ['exp-other', 'Other', '#8A8F7D', false],
]

export function defaultCategories(at = new Date().toISOString()): Category[] {
  return [
    ...INCOME.map(([id, name, color]) => ({ id, kind: 'income' as const, name, color, isDefault: true, archived: false, createdAt: at, updatedAt: at })),
    ...EXPENSE.map(([id, name, color, essentialDefault]) => ({ id, kind: 'expense' as const, name, color, isDefault: true, essentialDefault, archived: false, createdAt: at, updatedAt: at })),
  ]
}

export const CATEGORY_COLORS = ['#1F5C45', '#3E8E6A', '#2F6F8F', '#5A7FB0', '#6B7FC4', '#8E5BA8', '#B0577F', '#C2615A', '#D08A3E', '#C29B2E', '#6F7F5E', '#4E9A9A', '#8A8F7D']
