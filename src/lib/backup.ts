import { z } from 'zod'
import { SCHEMA_VERSION, type LedgerDB } from '@/db/db'
import { migrateV1toV2, migrateV2toV3, migrateV3toV4 } from './migrate'
import { TABLE_NAMES, TABLE_SCHEMAS, type TableName, type Transaction } from '@/db/schema'

export const BACKUP_APP = 'ledgerline'
export const MAX_BACKUP_BYTES = 50 * 1024 * 1024

type Row = Record<string, unknown>
export type BackupData = Record<TableName, Row[]>
export interface BackupFile {
  app: typeof BACKUP_APP
  schemaVersion: number
  exportedAt: string
  recordCounts: Partial<Record<TableName, number>>
  data: BackupData
}

const keyOf = (table: TableName) => (table === 'settings' ? 'key' : 'id')

/** Reads every table inside one read transaction, so the snapshot is consistent. */
export async function createBackup(db: LedgerDB): Promise<BackupFile> {
  const data = {} as BackupData
  await db.transaction('r', db.tables, async () => {
    for (const t of TABLE_NAMES) data[t] = (await db.table(t).toArray()) as Row[]
  })
  return {
    app: BACKUP_APP,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    recordCounts: Object.fromEntries(TABLE_NAMES.map((t) => [t, data[t].length])),
    data,
  }
}

export const backupRecordCount = (b: Pick<BackupFile, 'data'>) => TABLE_NAMES.filter((t) => t !== 'settings' && t !== 'backupLog').reduce((s, t) => s + (b.data[t]?.length ?? 0), 0)

/**
 * Upgrade older backup files to the current schema. Add a step here whenever SCHEMA_VERSION
 * increases, e.g. `if (v === 1) { …transform…; v = 2 }`.
 */
export function migrateBackup(raw: { schemaVersion: number; data: Record<string, unknown> }) {
  let { schemaVersion: v, data } = raw
  if (v === 1) { data = migrateV1toV2(data); v = 2 }
  if (v === 2) { data = migrateV2toV3(data); v = 3 }
  if (v === 3) { data = migrateV3toV4(data); v = 4 }
  return { ...raw, data, schemaVersion: v }
}

const envelope = z.object({
  app: z.literal(BACKUP_APP, { message: 'This is not a Ledgerline backup file.' }),
  schemaVersion: z.number().int().positive(),
  exportedAt: z.string(),
  data: z.record(z.string(), z.unknown()),
})

export type ParseResult = { ok: true; backup: BackupFile; warnings: string[] } | { ok: false; errors: string[] }

/** Validates structure, version and every record before anything touches the database. */
export function parseBackup(text: string): ParseResult {
  if (text.length > MAX_BACKUP_BYTES) return { ok: false, errors: ['The file is larger than 50 MB, which is far bigger than any real backup.'] }
  let json: unknown
  try { json = JSON.parse(text) } catch { return { ok: false, errors: ['The file is not valid JSON. It may be damaged or not a backup file.'] } }
  const env = envelope.safeParse(json)
  if (!env.success) return { ok: false, errors: env.error.issues.slice(0, 5).map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message)) }
  if (env.data.schemaVersion > SCHEMA_VERSION) {
    return { ok: false, errors: [`This backup was made by a newer version of Ledgerline (data version ${env.data.schemaVersion}; this app reads up to ${SCHEMA_VERSION}). Update the app, then try again.`] }
  }
  const migrated = migrateBackup(env.data)
  const errors: string[] = []
  const warnings: string[] = []
  const data = {} as BackupData
  for (const t of TABLE_NAMES) {
    const rows = migrated.data[t] ?? []
    const res = z.array(TABLE_SCHEMAS[t]).safeParse(rows)
    if (!res.success) {
      for (const i of res.error.issues.slice(0, 3)) errors.push(`${t}[${String(i.path[0] ?? '?')}]${i.path.length > 1 ? '.' + i.path.slice(1).map(String).join('.') : ''}: ${i.message}`)
      continue
    }
    const seen = new Set<unknown>()
    for (const r of res.data as Row[]) {
      const k = r[keyOf(t)]
      if (seen.has(k)) { errors.push(`${t}: the id ${String(k)} appears more than once.`); break }
      seen.add(k)
    }
    data[t] = res.data as Row[]
  }
  const unknown = Object.keys(migrated.data).filter((k) => !(TABLE_NAMES as string[]).includes(k))
  if (unknown.length) warnings.push(`Ignored unknown sections: ${unknown.join(', ')}.`)
  if (errors.length) return { ok: false, errors: errors.slice(0, 10) }

  // Reference checks: records pointing at things that don't exist are flagged, not silently dropped.
  const ids = (t: TableName) => new Set(data[t].map((r) => r.id))
  const cats = ids('categories')
  const orphanTx = data.transactions.filter((r) => r.kind !== 'transfer' && r.categoryId && !cats.has(r.categoryId)).length
  if (orphanTx) warnings.push(`${orphanTx} transaction(s) use a category that isn't in the backup. They will show as "Unknown category" unless that category already exists here.`)
  const goals = ids('goals')
  const orphanGc = data.goalContributions.filter((r) => !goals.has(r.goalId)).length
  if (orphanGc) warnings.push(`${orphanGc} goal contribution(s) refer to a goal that isn't in the backup.`)

  return { ok: true, backup: { app: BACKUP_APP, schemaVersion: SCHEMA_VERSION, exportedAt: env.data.exportedAt, recordCounts: Object.fromEntries(TABLE_NAMES.map((t) => [t, data[t].length])), data }, warnings }
}

export interface TableAnalysis { incoming: number; new: number; identical: number; conflicts: number; likelyDuplicates: number }
export type RestoreAnalysis = Record<TableName, TableAnalysis>

const stable = (r: Row) => JSON.stringify(Object.keys(r).sort().map((k) => [k, r[k]]))
const txFingerprint = (t: Pick<Transaction, 'kind' | 'date' | 'amountCents' | 'name'>) => `${t.kind}|${t.date}|${t.amountCents}|${t.name.trim().toLowerCase()}`

/** Compares a backup with what's already stored. Pure: takes the existing rows as input. */
export function analyseRestore(backup: BackupFile, existing: BackupData): RestoreAnalysis {
  const out = {} as RestoreAnalysis
  for (const t of TABLE_NAMES) {
    const key = keyOf(t)
    const have = new Map(existing[t].map((r) => [r[key], r]))
    const fps = t === 'transactions' ? new Set(existing.transactions.map((r) => txFingerprint(r as unknown as Transaction))) : null
    const a: TableAnalysis = { incoming: backup.data[t].length, new: 0, identical: 0, conflicts: 0, likelyDuplicates: 0 }
    for (const r of backup.data[t]) {
      const cur = have.get(r[key])
      if (cur) stable(cur) === stable(r) ? a.identical++ : a.conflicts++
      else if (fps?.has(txFingerprint(r as unknown as Transaction))) a.likelyDuplicates++
      else a.new++
    }
    out[t] = a
  }
  return out
}

export type RestoreStrategy = 'merge' | 'replace'

/**
 * Applies a validated backup inside ONE transaction across all tables: if anything fails,
 * nothing is written. Merge never overwrites an existing record.
 */
export async function applyRestore(db: LedgerDB, backup: BackupFile, strategy: RestoreStrategy, opts: { skipLikelyDuplicates: boolean } = { skipLikelyDuplicates: true }) {
  let added = 0
  await db.transaction('rw', db.tables, async () => {
    if (strategy === 'replace') {
      for (const t of TABLE_NAMES) await db.table(t).clear()
      for (const t of TABLE_NAMES) { await db.table(t).bulkAdd(backup.data[t]); added += backup.data[t].length }
      return
    }
    for (const t of TABLE_NAMES) {
      const key = keyOf(t)
      const existingKeys = new Set(await db.table(t).toCollection().primaryKeys())
      let rows = backup.data[t].filter((r) => !existingKeys.has(r[key] as string))
      if (t === 'transactions' && opts.skipLikelyDuplicates) {
        const fps = new Set(((await db.transactions.toArray()) as Transaction[]).map(txFingerprint))
        rows = rows.filter((r) => !fps.has(txFingerprint(r as unknown as Transaction)))
      }
      if (t === 'budgets') {
        // Budgets are unique per category: keep the existing one.
        const cats = new Set((await db.budgets.toArray()).map((b) => b.categoryId))
        rows = rows.filter((r) => !cats.has(r.categoryId as string))
      }
      await db.table(t).bulkAdd(rows)
      added += rows.length
    }
  })
  return { added }
}

export async function readAll(db: LedgerDB): Promise<BackupData> {
  const data = {} as BackupData
  for (const t of TABLE_NAMES) data[t] = (await db.table(t).toArray()) as Row[]
  return data
}

export async function clearAllData(db: LedgerDB) {
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) await t.clear()
  })
}
