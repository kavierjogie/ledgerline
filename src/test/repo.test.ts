import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/db/db'
import { confirmOccurrence, deleteLegacyData, deleteRule, legacyCounts, saveRule, unconfirmOccurrence } from '@/db/repo'
import { today } from '@/lib/dates'
import { stamp, tx } from './fixtures'

beforeEach(async () => {
  await db.open()
  await Promise.all(db.tables.map((t) => t.clear()))
})

const draft = { kind: 'expense' as const, name: 'Fibre', amountCents: 64_900, categoryId: 'exp-internet', frequency: 'monthly' as const, startDate: '2026-01-03', active: true, essential: true }

describe('recurring writes', () => {
  it('editing an amount updates the same record and remembers the old amount', async () => {
    const r = await saveRule(draft)
    const updated = await saveRule({ ...r, amountCents: 69_900 })
    expect(updated.id).toBe(r.id)
    expect(await db.recurring.count()).toBe(1)
    expect(updated.previousAmountCents).toBe(64_900)
    expect(updated.amountChangedOn).toBe(today())
    // Editing something else keeps the recorded change.
    const renamed = await saveRule({ ...updated, name: 'Fibre 100Mbps' })
    expect(renamed.previousAmountCents).toBe(64_900)
  })

  it('confirming the same occurrence twice creates one confirmation', async () => {
    const r = await saveRule(draft)
    await confirmOccurrence(r, '2026-12-03')
    await confirmOccurrence(r, '2026-12-03')
    expect(await db.transactions.count()).toBe(1)
    await unconfirmOccurrence(r.id, '2026-12-03')
    expect(await db.transactions.count()).toBe(0)
  })

  it('a confirmation made early is dated today, never in the future', async () => {
    const r = await saveRule(draft)
    await confirmOccurrence(r, '2999-01-03')
    expect((await db.transactions.toArray())[0]!.date).toBe(today())
  })

  it('deleting a schedule removes its confirmations but not other records', async () => {
    const r = await saveRule(draft)
    await confirmOccurrence(r, '2026-11-03')
    await db.transactions.add(tx({ kind: 'income', amountCents: 1_000, date: '2026-11-03' }))
    await deleteRule(r.id)
    expect(await db.recurring.count()).toBe(0)
    expect(await db.transactions.count()).toBe(1)
  })
})

describe('legacy data', () => {
  it('is counted and only deleted on request, leaving current records alone', async () => {
    const r = await saveRule(draft)
    await confirmOccurrence(r, '2026-11-03')
    await db.transactions.bulkAdd([
      tx({ kind: 'expense', amountCents: 45_000, date: '2026-11-05', categoryId: 'exp-groceries' }),
      tx({ kind: 'income', amountCents: 450_000, date: '2026-11-18' }),
    ])
    await db.goals.add({ id: 'g', name: 'Laptop', targetCents: 1, archived: false, ...stamp })
    expect(await legacyCounts()).toMatchObject({ transactions: 1, goals: 1, budgets: 0 })
    await deleteLegacyData()
    expect(await legacyCounts()).toMatchObject({ transactions: 0, goals: 0 })
    expect(await db.transactions.count()).toBe(2) // confirmation + additional income
    expect(await db.recurring.count()).toBe(1)
  })
})
