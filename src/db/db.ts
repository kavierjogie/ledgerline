import Dexie, { type EntityTable } from 'dexie'
import type {
  BackupLogEntry, BalanceItem, BalanceValuation, Budget, Category, Goal, GoalContribution, Investment,
  InvestmentFlow, InvestmentValuation, Opportunity, RecurringRule, Setting, Transaction,
} from './schema'
import { defaultCategories } from './defaults'
import { migrateV1toV2, migrateV2toV3, migrateV3toV4 } from '@/lib/migrate'

export const SCHEMA_VERSION = 4
export const REAL_DB = 'ledgerline'
export const DEMO_DB = 'ledgerline-demo'

export class LedgerDB extends Dexie {
  transactions!: EntityTable<Transaction, 'id'>
  recurring!: EntityTable<RecurringRule, 'id'>
  categories!: EntityTable<Category, 'id'>
  opportunities!: EntityTable<Opportunity, 'id'>
  settings!: EntityTable<Setting, 'key'>
  backupLog!: EntityTable<BackupLogEntry, 'id'>
  // Legacy (v1) tables: no longer shown in the app, kept so existing records are never lost.
  budgets!: EntityTable<Budget, 'id'>
  goals!: EntityTable<Goal, 'id'>
  goalContributions!: EntityTable<GoalContribution, 'id'>
  investments!: EntityTable<Investment, 'id'>
  investmentFlows!: EntityTable<InvestmentFlow, 'id'>
  investmentValuations!: EntityTable<InvestmentValuation, 'id'>
  balanceItems!: EntityTable<BalanceItem, 'id'>
  balanceValuations!: EntityTable<BalanceValuation, 'id'>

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
    // v2: recurring-first model. Schedules are derived from startDate; confirmations are keyed by occurrence.
    this.version(2).stores({
      transactions: 'id, kind, date, categoryId, recurringId, opportunityId, [kind+date], [recurringId+occurrence]',
      recurring: 'id, kind',
    }).upgrade(async (tx) => {
      const m = migrateV1toV2({
        recurring: await tx.table('recurring').toArray(),
        transactions: await tx.table('transactions').toArray(),
        opportunities: await tx.table('opportunities').toArray(),
      })
      await tx.table('recurring').bulkPut(m.recurring)
      await tx.table('transactions').bulkPut(m.transactions)
      await tx.table('opportunities').bulkPut(m.opportunities)
      // Add any new default categories (e.g. mobile data, gym) without touching existing ones.
      const have = new Set(await tx.table('categories').toCollection().primaryKeys())
      await tx.table('categories').bulkAdd(defaultCategories().filter((c) => !have.has(c.id)))
    })
    // v3: opportunity execution tracker. No index changes; only the 'planning' status is renamed.
    this.version(3).stores({}).upgrade(async (tx) => {
      const m = migrateV2toV3({ opportunities: await tx.table('opportunities').toArray() })
      await tx.table('opportunities').bulkPut(m.opportunities)
    })
    // v4: income milestones, first-customer workflow, outstanding payments. No index changes.
    this.version(4).stores({}).upgrade(async (tx) => {
      const m = migrateV3toV4({ opportunities: await tx.table('opportunities').toArray() })
      await tx.table('opportunities').bulkPut(m.opportunities)
    })
    // Seed default categories on first creation only.
    let seedDemo = false
    this.on('populate', (tx) => {
      void tx.table('categories').bulkAdd(defaultCategories())
      if (name === DEMO_DB) seedDemo = true
    })
    // Only the separate demo database ever receives sample data. Loaded on demand (after creation),
    // so the opportunity catalogue it uses isn't part of the first page load for everyone.
    if (name === DEMO_DB) {
      this.on('ready', async (vip) => {
        if (!seedDemo) return
        seedDemo = false
        const data = (await import('@/lib/demo')).buildDemoData()
        await vip.transaction('rw', Object.keys(data), async () => {
          for (const [table, rows] of Object.entries(data)) await vip.table(table).bulkAdd(rows)
        })
      })
    }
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
