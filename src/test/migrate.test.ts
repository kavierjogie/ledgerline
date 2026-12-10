import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'
import { LedgerDB } from '@/db/db'
import { migrateV1toV2 } from '@/lib/migrate'
import { parseBackup } from '@/lib/backup'
import { stamp } from './fixtures'

/** A realistic v1 dataset: a posted salary rule, a skipped-free rent rule, day-to-day spending, goals. */
const v1 = () => ({
  recurring: [
    { id: 'sal', kind: 'income', name: 'Salary', amountCents: 1_850_000, categoryId: 'inc-salary', frequency: 'monthly', startDate: '2026-09-25', nextIndex: 3, nextDueDate: '2026-12-25', active: true, ...stamp },
  ],
  transactions: [
    { id: 't2', kind: 'income', name: 'Salary', amountCents: 1_850_000, categoryId: 'inc-salary', date: '2026-10-25', recurringId: 'sal', ...stamp },
    { id: 't1', kind: 'income', name: 'Salary', amountCents: 1_850_000, categoryId: 'inc-salary', date: '2026-09-25', recurringId: 'sal', ...stamp },
    { id: 't3', kind: 'income', name: 'Salary', amountCents: 1_850_000, categoryId: 'inc-salary', date: '2026-11-24', recurringId: 'sal', ...stamp }, // posted a day early
    { id: 'g1', kind: 'expense', name: 'Checkers', amountCents: 45_000, categoryId: 'exp-groceries', date: '2026-11-05', essential: true, ...stamp },
    { id: 'f1', kind: 'income', name: 'Website', amountCents: 450_000, categoryId: 'inc-freelance', date: '2026-11-18', opportunityId: 'o-active', ...stamp },
  ],
  opportunities: [
    { id: 'o-active', status: 'active', notes: undefined },
    { id: 'o-planned', status: 'planned' },
    { id: 'o-done', status: 'completed', notes: 'Finished.' },
  ],
  goals: [{ id: 'goal', name: 'Laptop', targetCents: 2_000_000, archived: false, ...stamp }],
})

describe('v1 → v2 data migration', () => {
  it('drops derived rule fields, maps confirmations to scheduled dates and keeps everything else', () => {
    const m = migrateV1toV2(v1())
    expect(m.recurring[0]).not.toHaveProperty('nextIndex')
    expect(m.recurring[0]).not.toHaveProperty('nextDueDate')
    const occ = Object.fromEntries((m.transactions as { id: string; occurrence?: string }[]).map((t) => [t.id, t.occurrence]))
    expect(occ).toEqual({ t1: '2026-09-25', t2: '2026-10-25', t3: '2026-11-25', g1: undefined, f1: undefined })
    expect(m.transactions).toHaveLength(5)
    expect(m.goals).toEqual(v1().goals)
  })

  it('maps opportunity statuses without losing meaning', () => {
    const o = Object.fromEntries((migrateV1toV2(v1()).opportunities as { id: string; status: string; notes?: string }[]).map((x) => [x.id, x]))
    expect(o['o-active']!.status).toBe('earning') // it has linked income
    expect(o['o-planned']!.status).toBe('planning')
    expect(o['o-done']!.status).toBe('abandoned')
    expect(o['o-done']!.notes).toBe('Finished.\n\nEarlier status: Completed.')
  })

  it('is idempotent', () => {
    const once = migrateV1toV2(v1())
    expect(migrateV1toV2(once)).toEqual(once)
  })
})

describe('IndexedDB upgrade', () => {
  const name = `upgrade-${Math.random()}`
  afterEach(async () => { await Dexie.delete(name) })

  it('upgrades a real v1 database in place, keeping every record', async () => {
    // Create the database exactly as v1 of the app did.
    const old = new Dexie(name)
    old.version(1).stores({
      transactions: 'id, kind, date, categoryId, recurringId, opportunityId, [kind+date]', recurring: 'id, kind, nextDueDate',
      categories: 'id, kind, name', budgets: 'id, &categoryId', goals: 'id', goalContributions: 'id, goalId, date', investments: 'id, type',
      investmentFlows: 'id, investmentId, date', investmentValuations: 'id, investmentId, date', balanceItems: 'id, kind',
      balanceValuations: 'id, itemId, date', opportunities: 'id, status', settings: 'key', backupLog: 'id, createdAt',
    })
    const data = v1()
    await old.table('recurring').bulkAdd(data.recurring)
    await old.table('transactions').bulkAdd(data.transactions)
    await old.table('goals').bulkAdd(data.goals)
    await old.table('categories').add({ id: 'exp-groceries', kind: 'expense', name: 'Groceries', color: '#3E8E6A', isDefault: true, archived: false, ...stamp })
    old.close()

    const db = new LedgerDB(name)
    await db.open()
    expect(db.verno).toBe(2)
    expect(await db.transactions.count()).toBe(5)
    expect(await db.goals.count()).toBe(1)
    expect((await db.recurring.get('sal'))).not.toHaveProperty('nextDueDate')
    expect(await db.transactions.where('[recurringId+occurrence]').equals(['sal', '2026-11-25']).count()).toBe(1)
    expect(await db.categories.get('exp-groceries')).toBeDefined() // existing kept
    expect(await db.categories.get('exp-mobile')).toBeDefined() // new default added
    db.close()
  })
})

describe('restoring an old backup', () => {
  it('migrates a v1 backup file before validating it', () => {
    const { goals, ...rest } = v1()
    const opportunities = rest.opportunities.map((o) => ({ ...o, name: o.id, description: '', skills: [], startupCost: '', timeCommitment: '', earningModel: '', difficulty: 'Beginner', firstSteps: [], ...stamp }))
    const r = parseBackup(JSON.stringify({ app: 'ledgerline', schemaVersion: 1, exportedAt: '2026-11-30T00:00:00.000Z', data: { ...rest, opportunities, goals } }))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.backup.schemaVersion).toBe(2)
    expect(r.backup.data.transactions.find((t) => t.id === 't3')!.occurrence).toBe('2026-11-25')
    expect(r.backup.data.opportunities.map((o) => o.status)).toEqual(['earning', 'planning', 'abandoned'])
  })
})
