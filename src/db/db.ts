import Dexie, { type EntityTable } from 'dexie'
import type {
  BackupLogEntry, BalanceItem, BalanceValuation, Budget, Category, Goal, GoalContribution, Investment,
  InvestmentFlow, InvestmentValuation, Opportunity, RecurringRule, Setting, Transaction,
} from './schema'
import { defaultCategories } from './defaults'
import { buildDemoData } from '@/lib/demo'

export const SCHEMA_VERSION = 1
export const REAL_DB = 'ledgerline'
export const DEMO_DB = 'ledgerline-demo'

export class LedgerDB extends Dexie {
  transactions!: EntityTable<Transaction, 'id'>
  recurring!: EntityTable<RecurringRule, 'id'>
  categories!: EntityTable<Category, 'id'>
  budgets!: EntityTable<Budget, 'id'>
  goals!: EntityTable<Goal, 'id'>
  goalContributions!: EntityTable<GoalContribution, 'id'>
  investments!: EntityTable<Investment, 'id'>
  investmentFlows!: EntityTable<InvestmentFlow, 'id'>
  investmentValuations!: EntityTable<InvestmentValuation, 'id'>
  balanceItems!: EntityTable<BalanceItem, 'id'>
  balanceValuations!: EntityTable<BalanceValuation, 'id'>
  opportunities!: EntityTable<Opportunity, 'id'>
  settings!: EntityTable<Setting, 'key'>
  backupLog!: EntityTable<BackupLogEntry, 'id'>

  constructor(name: string) {
    super(name)
    // Version history. Never edit a published version: add version(n+1) with an .upgrade() instead.
    this.version(1).stores({
      transactions: 'id, kind, date, categoryId, recurringId, opportunityId, [kind+date]',
      recurring: 'id, kind, nextDueDate',
      categories: 'id, kind, name',
      budgets: 'id, &categoryId',
      goals: 'id',
      goalContributions: 'id, goalId, date',
      investments: 'id, type',
      investmentFlows: 'id, investmentId, date',
      investmentValuations: 'id, investmentId, date',
      balanceItems: 'id, kind',
      balanceValuations: 'id, itemId, date',
      opportunities: 'id, status',
      settings: 'key',
      backupLog: 'id, createdAt',
    })
    // Seed default categories on first creation only.
    this.on('populate', (tx) => {
      void tx.table('categories').bulkAdd(defaultCategories())
      // Only the separate demo database ever receives sample data.
      if (name === DEMO_DB) {
        for (const [table, rows] of Object.entries(buildDemoData())) void tx.table(table).bulkAdd(rows)
      }
    })
  }
}

const DEMO_FLAG = 'ledgerline:demo-mode'
export const isDemoMode = () => {
  try { return localStorage.getItem(DEMO_FLAG) === '1' } catch { return false }
}
export function setDemoMode(on: boolean) {
  localStorage.setItem(DEMO_FLAG, on ? '1' : '0')
  location.reload() // simplest correct way to swap every live query to the other database
}

/** Deletes and recreates only the demo database. The real database is never touched. */
export async function resetDemoData() {
  if (db.name === DEMO_DB) db.close()
  await Dexie.delete(DEMO_DB)
  location.reload()
}

/** The active database. Real and demo data live in separate IndexedDB databases. */
export const db = new LedgerDB(typeof localStorage !== 'undefined' && isDemoMode() ? DEMO_DB : REAL_DB)

export const newId = () => crypto.randomUUID()
export const nowISO = () => new Date().toISOString()
