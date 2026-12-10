import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LedgerDB } from '@/db/db'
import { analyseRestore, applyRestore, createBackup, parseBackup, readAll } from '@/lib/backup'
import { stamp } from './fixtures'
import type { Transaction } from '@/db/schema'

let db: LedgerDB
let n = 0
const t = (over: Partial<Transaction> = {}): Transaction => ({ id: `tx-${++n}`, kind: 'expense', name: 'Checkers', amountCents: 45_000, categoryId: 'exp-groceries', date: '2026-11-05', essential: true, ...stamp, ...over })

beforeEach(async () => { db = new LedgerDB(`test-${Math.random()}`); await db.open() })
afterEach(async () => { await db.delete() })

describe('backup round trip', () => {
  it('exports and re-imports every table', async () => {
    await db.transactions.bulkAdd([t(), t({ kind: 'income', name: 'Salary', categoryId: 'inc-salary', amountCents: 2_000_000 })])
    await db.goals.add({ id: 'g1', name: 'Laptop', targetCents: 2_000_000, archived: false, ...stamp })
    await db.goalContributions.add({ id: 'c1', goalId: 'g1', amountCents: 50_000, date: '2026-11-01', ...stamp })
    const backup = await createBackup(db)
    const text = JSON.stringify(backup)
    const parsed = parseBackup(text)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return

    const other = new LedgerDB(`test-${Math.random()}`)
    await other.open()
    await applyRestore(other, parsed.backup, 'replace')
    const a = await readAll(db), b = await readAll(other)
    expect(b.transactions).toEqual(a.transactions)
    expect(b.goalContributions).toEqual(a.goalContributions)
    expect(b.categories.length).toBe(a.categories.length)
    await other.delete()
  })
})

describe('validation', () => {
  it('rejects malformed JSON, foreign files and newer versions', () => {
    expect(parseBackup('{oops').ok).toBe(false)
    expect(parseBackup(JSON.stringify({ app: 'other', schemaVersion: 1, exportedAt: 'x', data: {} })).ok).toBe(false)
    const r = parseBackup(JSON.stringify({ app: 'ledgerline', schemaVersion: 99, exportedAt: 'x', data: {} }))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors[0]).toMatch(/newer version/)
  })
  it('rejects invalid records with a useful message', () => {
    const r = parseBackup(JSON.stringify({ app: 'ledgerline', schemaVersion: 1, exportedAt: 'x', data: { transactions: [{ ...t(), amountCents: 12.5 }] } }))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors[0]).toMatch(/transactions\[0\]\.amountCents/)
  })
  it('rejects duplicated ids inside the file', () => {
    const x = t()
    const r = parseBackup(JSON.stringify({ app: 'ledgerline', schemaVersion: 1, exportedAt: 'x', data: { transactions: [x, x] } }))
    expect(r.ok).toBe(false)
  })
})

describe('restore', () => {
  it('detects identical, conflicting, likely-duplicate and new records', async () => {
    const same = t(), changed = t(), dupe = t({ name: 'Woolworths', amountCents: 9_900 })
    await db.transactions.bulkAdd([same, changed, dupe])
    const backup = await createBackup(db)
    backup.data.transactions = [same, { ...changed, amountCents: 1 }, { ...dupe, id: 'other-id' }, t({ id: 'brand-new', name: 'Fuel' })]
    const parsed = parseBackup(JSON.stringify(backup))
    if (!parsed.ok) throw new Error(parsed.errors.join())
    const a = analyseRestore(parsed.backup, await readAll(db)).transactions
    expect(a).toEqual({ incoming: 4, identical: 1, conflicts: 1, likelyDuplicates: 1, new: 1 })
  })

  it('merge never overwrites existing records', async () => {
    const mine = t({ amountCents: 100 })
    await db.transactions.add(mine)
    const backup = await createBackup(db)
    backup.data.transactions = [{ ...mine, amountCents: 999 }, t({ id: 'fresh', name: 'Fuel' })]
    const parsed = parseBackup(JSON.stringify(backup))
    if (!parsed.ok) throw new Error()
    const { added } = await applyRestore(db, parsed.backup, 'merge')
    expect((await db.transactions.get(mine.id))!.amountCents).toBe(100)
    expect(await db.transactions.get('fresh')).toBeDefined()
    expect(added).toBeGreaterThanOrEqual(1)
  })

  it('is all-or-nothing when a write fails', async () => {
    await db.transactions.add(t({ id: 'keep' }))
    const backup = await createBackup(db)
    // Simulate a failure mid-restore: two budgets for the same category violate the unique index.
    backup.data.budgets = [
      { id: 'b1', categoryId: 'exp-groceries', amountCents: 1, ...stamp },
      { id: 'b2', categoryId: 'exp-groceries', amountCents: 2, ...stamp },
    ]
    await expect(applyRestore(db, backup, 'replace')).rejects.toBeTruthy()
    expect(await db.transactions.get('keep')).toBeDefined() // the clear() was rolled back
    expect(await db.budgets.count()).toBe(0)
  })
})
