import { occurrenceDate, type Frequency } from './recurring'

type Row = Record<string, unknown>
const rows = (data: Record<string, unknown>, k: string): Row[] => (Array.isArray(data[k]) ? (data[k] as Row[]) : [])

/**
 * Data version 1 → 2. Pure, so the IndexedDB upgrade and old-backup restore share it.
 * Nothing is deleted: only derived fields are dropped and old values are mapped.
 *  - Recurring rules: drop nextIndex/nextDueDate (dates are now derived from startDate).
 *  - Transactions posted from a rule get `occurrence` = the scheduled date they settled, so they
 *    count as confirmations (i-th posted transaction ↔ i-th occurrence, the v1 posting order).
 *  - Opportunity statuses: planned → planning, active → in-progress (earning if income is linked),
 *    completed → earning if income is linked, otherwise abandoned (noted in the record's notes).
 */
export function migrateV1toV2<T extends Record<string, unknown>>(data: T): T {
  const recurring = rows(data, 'recurring').map(({ nextIndex: _i, nextDueDate: _d, ...r }) => r)
  const ruleById = new Map(recurring.map((r) => [r.id, r]))

  const posted = new Map<unknown, Row[]>()
  for (const t of rows(data, 'transactions')) {
    if (t.recurringId && !t.occurrence && ruleById.has(t.recurringId)) posted.set(t.recurringId, [...(posted.get(t.recurringId) ?? []), t])
  }
  const occurrenceOf = new Map<Row, string>()
  for (const [ruleId, txs] of posted) {
    const r = ruleById.get(ruleId)!
    ;[...txs].sort((a, b) => String(a.date).localeCompare(String(b.date)))
      .forEach((t, i) => occurrenceOf.set(t, occurrenceDate(String(r.startDate), r.frequency as Frequency, i)))
  }
  const transactions = rows(data, 'transactions').map((t) => (occurrenceOf.has(t) ? { ...t, occurrence: occurrenceOf.get(t) } : t))

  const earning = new Set(transactions.filter((t) => t.kind === 'income' && t.opportunityId).map((t) => t.opportunityId))
  const opportunities = rows(data, 'opportunities').map((o) => {
    const hasIncome = earning.has(o.id)
    switch (o.status) {
      case 'planned': return { ...o, status: 'planning' }
      case 'active': return { ...o, status: hasIncome ? 'earning' : 'in-progress' }
      case 'completed': {
        const note = 'Earlier status: Completed.'
        return { ...o, status: hasIncome ? 'earning' : 'abandoned', notes: o.notes ? `${String(o.notes)}\n\n${note}` : note }
      }
      default: return o
    }
  })

  return { ...data, recurring, transactions, opportunities }
}

/**
 * Data version 2 → 3: the opportunity tracker gained more statuses. 'planning' is now 'preparing';
 * every other v2 status exists unchanged. New tracker fields are optional, so nothing else changes.
 */
export function migrateV2toV3<T extends Record<string, unknown>>(data: T): T {
  const opportunities = rows(data, 'opportunities').map((o) => (o.status === 'planning' ? { ...o, status: 'preparing' } : o))
  return { ...data, opportunities }
}

/**
 * Data version 3 → 4: opportunities gained a start date, outstanding payments and leads. Only
 * `startedOn` is filled in: the date the opportunity was added (its creation date).
 */
export function migrateV3toV4<T extends Record<string, unknown>>(data: T): T {
  const opportunities = rows(data, 'opportunities').map((o) =>
    o.startedOn || typeof o.createdAt !== 'string' ? o : { ...o, startedOn: o.createdAt.slice(0, 10) })
  return { ...data, opportunities }
}
