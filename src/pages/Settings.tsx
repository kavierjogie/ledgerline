import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { AlertTriangle, Archive, Download, FlaskConical, HardDrive, Pencil, Plus, RotateCcw, Trash2, Upload } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CategoryDot, MoneyInput, PageHeader, Row } from '@/components/common'
import { Badge, Button, Card, CardBody, CardHeader, Field, Input, NativeSelect, Segmented, Switch } from '@/components/ui'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { useBackupLog, useCategories, useEverydaySpending, useRecordCount, useSettings } from '@/hooks/data'
import { db, isDemoMode, newId, nowISO, resetDemoData, setDemoMode, SCHEMA_VERSION } from '@/db/db'
import { deleteLegacyData, legacyCounts, removeCategory, saveCategory, setSetting } from '@/db/repo'
import { CATEGORY_COLORS } from '@/db/defaults'
import type { Category } from '@/db/schema'
import { analyseRestore, applyRestore, backupRecordCount, clearAllData, createBackup, parseBackup, readAll, type BackupFile, type RestoreAnalysis, type RestoreStrategy } from '@/lib/backup'
import { formatTimestamp } from '@/lib/dates'
import { formatMoney, type Cents } from '@/lib/money'
import { getTheme, setTheme, type Theme } from '@/lib/store'
import { downloadText } from '@/lib/utils'
import { differenceInCalendarDays } from 'date-fns'
import { COUNTRIES } from '@/lib/countries'
import { profileCountry, saveProfile, useProfile } from '@/lib/profile'

/** Downloads a full JSON backup and records it. Shared by the backup button and pre-delete safety exports. */
export async function downloadBackup() {
  const backup = await createBackup(db)
  const stampStr = nowISO().slice(0, 16).replace(/[:T]/g, '-')
  downloadText(`ledgerline-${isDemoMode() ? 'DEMO-' : ''}backup-${stampStr}.json`, JSON.stringify(backup, null, 2), 'application/json')
  await db.transaction('rw', db.settings, db.backupLog, async () => {
    await setSetting('lastBackupAt', backup.exportedAt)
    await db.backupLog.add({ id: newId(), createdAt: backup.exportedAt, kind: 'json', recordCount: backupRecordCount(backup) })
  })
  toast.success('Backup downloaded. Keep it somewhere other than this device, like cloud storage or email to yourself.')
}

export default function Settings() {
  return (
    <>
      <PageHeader title="Settings" description="Backups, your estimates, categories and preferences." />
      <div className="grid gap-6">
        <BackupSection />
        <PlanningSection />
        <LocationSection />
        <CategoriesSection />
        <PreferencesSection />
        <PrivacySection />
        <DemoSection />
        <LegacySection />
        <DangerSection />
        <AboutSection />
      </div>
    </>
  )
}

function BackupSection() {
  const settings = useSettings()
  const log = useBackupLog()
  const fileRef = useRef<HTMLInputElement>(null)
  const [restore, setRestore] = useState<{ backup: BackupFile; warnings: string[]; analysis: RestoreAnalysis; fileName: string } | null>(null)
  const [errors, setErrors] = useState<string[] | null>(null)

  const last = typeof settings?.lastBackupAt === 'string' ? settings.lastBackupAt : null
  const age = last ? differenceInCalendarDays(new Date(), new Date(last)) : null
  const reminder = typeof settings?.backupReminderDays === 'number' ? settings.backupReminderDays : 14

  async function onFile(f: File | undefined) {
    if (!f) return
    if (fileRef.current) fileRef.current.value = ''
    const text = await f.text()
    const res = parseBackup(text)
    if (!res.ok) { setErrors(res.errors); return }
    setRestore({ backup: res.backup, warnings: res.warnings, analysis: analyseRestore(res.backup, await readAll(db)), fileName: f.name })
  }

  return (
    <Card>
      <CardHeader title="Backup and restore" description="Your data exists only in this browser. A backup file is the only way to recover it or move it to another device." />
      <CardBody>
        <div className={`mb-4 flex items-start gap-3 rounded-md p-3 text-sm ${age === null || age >= reminder ? 'bg-warning-soft' : 'bg-accent-soft/60'}`}>
          <HardDrive className="mt-0.5 size-4 shrink-0" />
          <p>{last ? <>Last backup: <strong>{formatTimestamp(last)}</strong> ({age === 0 ? 'today' : `${age} day${age === 1 ? '' : 's'} ago`}).</> : <strong>You haven't made a backup yet.</strong>} Clearing browser data, resetting your browser or losing this device deletes everything not backed up.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void downloadBackup()}><Download />Download full backup (JSON)</Button>
          <Button variant="outline" onClick={() => fileRef.current?.click()}><Upload />Restore from backup…</Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
        </div>
        <div className="mt-5 grid gap-6 md:grid-cols-2">
          <Field label="Backup reminder" htmlFor="reminder" hint="Shows a banner when your last backup is older than this.">
            <NativeSelect id="reminder" value={String(reminder)} onChange={async (e) => { await setSetting('backupReminderDays', Number(e.target.value)); toast.success('Reminder updated') }}>
              <option value="7">Every 7 days</option><option value="14">Every 14 days</option><option value="30">Every 30 days</option><option value="0">Off</option>
            </NativeSelect>
          </Field>
          <div>
            <p className="text-[13px] font-medium">Recent backups</p>
            {log.length === 0 ? <p className="mt-1 text-sm text-muted">None yet.</p> : (
              <ul className="mt-1 text-sm">{log.slice(0, 5).map((l) => <li key={l.id} className="flex justify-between py-0.5"><span>{formatTimestamp(l.createdAt)}</span><span className="text-muted">{l.recordCount} records</span></li>)}</ul>
            )}
          </div>
        </div>
      </CardBody>

      <Dialog open={!!errors} onOpenChange={(o) => !o && setErrors(null)} title="This backup can't be restored" description="Nothing was changed. The file didn't pass validation:" footer={<Button onClick={() => setErrors(null)}>OK</Button>}>
        <ul className="list-disc space-y-1 pl-5 text-sm">{errors?.map((e) => <li key={e} className="break-words">{e}</li>)}</ul>
      </Dialog>
      {restore ? <RestoreDialog {...restore} onClose={() => setRestore(null)} /> : null}
    </Card>
  )
}

function RestoreDialog({ backup, warnings, analysis, fileName, onClose }: { backup: BackupFile; warnings: string[]; analysis: RestoreAnalysis; fileName: string; onClose: () => void }) {
  const [strategy, setStrategy] = useState<RestoreStrategy>('merge')
  const [skipDupes, setSkipDupes] = useState(true)
  const [confirmText, setConfirmText] = useState('')
  const [busy, setBusy] = useState(false)
  const existingCount = useRecordCount() ?? 0
  const rows = (Object.entries(analysis) as [string, RestoreAnalysis[keyof RestoreAnalysis]][]).filter(([t, a]) => a.incoming > 0 && t !== 'backupLog')
  const totals = rows.reduce((s, [, a]) => ({ new: s.new + a.new, conflicts: s.conflicts + a.conflicts, dupes: s.dupes + a.likelyDuplicates }), { new: 0, conflicts: 0, dupes: 0 })
  const canApply = strategy === 'merge' || confirmText.trim().toUpperCase() === 'REPLACE'

  async function apply() {
    setBusy(true)
    try {
      const { added } = await applyRestore(db, backup, strategy, { skipLikelyDuplicates: skipDupes })
      toast.success(strategy === 'replace' ? `Restored ${added} records. Previous data was replaced.` : `Merged: ${added} new records added. Existing records were kept unchanged.`)
      onClose()
    } catch (e) {
      toast.error(`Restore failed and nothing was changed: ${(e as Error).message}`)
    } finally { setBusy(false) }
  }

  const label = (t: string) => t.replace(/([A-Z])/g, ' $1').toLowerCase()
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} size="lg" title="Review restore" description={<>{fileName} · exported {formatTimestamp(backup.exportedAt)} · {backupRecordCount(backup)} records</>}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button variant={strategy === 'replace' ? 'destructive' : 'default'} disabled={!canApply || busy} onClick={apply}>{strategy === 'replace' ? 'Replace all data' : 'Merge into my data'}</Button></>}>
      <div className="grid gap-4 text-sm">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="text-left text-xs text-muted"><tr><th className="pb-1 font-medium">Data</th><th className="pb-1 text-right font-medium">In file</th><th className="pb-1 text-right font-medium">New</th><th className="pb-1 text-right font-medium">Already here</th><th className="pb-1 text-right font-medium">Conflicts</th><th className="pb-1 text-right font-medium">Likely duplicates</th></tr></thead>
            <tbody className="divide-y divide-border num">
              {rows.map(([t, a]) => <tr key={t}><td className="py-1 capitalize">{label(t)}</td><td className="text-right">{a.incoming}</td><td className="text-right">{a.new}</td><td className="text-right text-muted">{a.identical}</td><td className="text-right">{a.conflicts || '—'}</td><td className="text-right">{a.likelyDuplicates || '—'}</td></tr>)}
            </tbody>
          </table>
        </div>
        {warnings.map((w) => <p key={w} className="flex gap-2 rounded-md bg-warning-soft p-2 text-warning"><AlertTriangle className="mt-0.5 size-4 shrink-0" />{w}</p>)}
        <Segmented label="Restore strategy" value={strategy} onChange={setStrategy} options={[{ value: 'merge', label: 'Merge (safe)' }, { value: 'replace', label: 'Replace everything' }]} />
        {strategy === 'merge' ? (
          <div className="grid gap-2">
            <p>Adds <strong>{totals.new}</strong> new records. Records already here are never changed{totals.conflicts ? <>; the <strong>{totals.conflicts}</strong> conflicting records keep your current version</> : null}.</p>
            {totals.dupes ? (
              <label className="flex items-center gap-2"><Switch checked={skipDupes} onCheckedChange={setSkipDupes} aria-label="Skip likely duplicates" />Skip {totals.dupes} likely duplicate transaction{totals.dupes > 1 ? 's' : ''} (same date, amount, name and type as one you already have)</label>
            ) : null}
          </div>
        ) : (
          <div className="grid gap-3 rounded-md border border-negative/40 bg-negative-soft/50 p-3">
            <p><strong>All {existingCount} records currently stored will be deleted</strong> and replaced with the file's contents. Download a backup of your current data first if there's any chance you'll need it.</p>
            <div><Button size="sm" variant="outline" onClick={() => void downloadBackup()}><Download />Download current data first</Button></div>
            <Field label='Type "REPLACE" to confirm' htmlFor="confirm-replace"><Input id="confirm-replace" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" /></Field>
          </div>
        )}
      </div>
    </Dialog>
  )
}

function PrivacySection() {
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [usage, setUsage] = useState<string | null>(null)
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted)
    void navigator.storage?.estimate?.().then((e) => setUsage(e.usage !== undefined ? `${(e.usage / 1024 / 1024).toFixed(1)} MB` : null))
  }, [])
  return (
    <Card>
      <CardHeader title="Where your data lives" />
      <CardBody className="grid gap-2 text-sm">
        <p>All records are stored in this browser's IndexedDB on this device. The app makes no network requests with your financial data, has no account, no analytics and no cloud database.</p>
        <ul className="list-disc space-y-1 pl-5 text-muted">
          <li>It does <strong className="text-foreground">not</strong> sync between devices or browsers. Data on your laptop and phone are separate. Use backups to move data.</li>
          <li>Each web address has its own storage: the app on localhost and the deployed site don't share data.</li>
          <li>It never asks for bank details or passwords and does <strong className="text-foreground">not</strong> connect to your bank. Everything is typed in by you.</li>
          <li>Backups are JSON files you download and keep yourself. Ledgerline never uploads them anywhere.</li>
          <li>The only network request with any content is <strong className="text-foreground">market research</strong>, and only when you ask for it: it sends an opportunity’s search phrases (like “excel”) and your country code to Ledgerline’s own research service on this site. Never your skills, area, income, expenses or notes. Results are saved here so they stay readable offline.</li>
          <li>It is <strong className="text-foreground">not encrypted</strong>. Anyone with access to this browser profile can read it.</li>
          <li>You're responsible for backups. Clearing site data or losing the device without one means the data is gone.</li>
        </ul>
        <div className="mt-2 grid gap-x-8 border-t border-border pt-2 sm:grid-cols-2">
          <Row label="Persistent storage">{persisted === null ? 'Unknown' : persisted ? <Badge tone="positive">Granted</Badge> : <Badge tone="warning">Not granted</Badge>}</Row>
          <Row label="Space used">{usage ?? 'Unknown'}</Row>
        </div>
        {persisted === false ? (
          <p className="text-xs text-muted">Without persistent storage the browser may clear data under storage pressure. Installing the app (browser menu → Install / Add to Home Screen) usually grants it. <button className="text-accent underline cursor-pointer" onClick={async () => { const ok = await navigator.storage?.persist?.(); setPersisted(!!ok); toast[ok ? 'success' : 'message'](ok ? 'Persistent storage granted' : 'The browser declined. Installing the app usually helps.') }}>Request again</button></p>
        ) : null}
      </CardBody>
    </Card>
  )
}

function CategoriesSection() {
  const cats = useCategories()
  const [editing, setEditing] = useState<Partial<Category> | null>(null)
  const [toRemove, setToRemove] = useState<Category | null>(null)
  const list = (kind: 'expense') => (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[13px] font-medium">Expense categories</p>
        <Button size="sm" variant="outline" onClick={() => setEditing({ kind, color: CATEGORY_COLORS[0], essentialDefault: false })}><Plus />Add</Button>
      </div>
      <ul className="divide-y divide-border rounded-md border border-border">
        {cats.expense.map((c) => (
          <li key={c.id} className={`flex items-center gap-2 px-3 py-1.5 text-sm ${c.archived ? 'opacity-60' : ''}`}>
            <CategoryDot color={c.color} />
            <span className="flex-1">{c.name}</span>
            {c.archived ? <Badge>Archived</Badge> : null}
            {c.essentialDefault ? <Badge>Essential</Badge> : null}
            <Button size="icon-sm" variant="ghost" aria-label={`Edit ${c.name}`} onClick={() => setEditing(c)}><Pencil /></Button>
            {c.archived
              ? <Button size="icon-sm" variant="ghost" aria-label={`Restore ${c.name}`} title="Restore" onClick={() => saveCategory({ ...c, archived: false })}><RotateCcw /></Button>
              : <Button size="icon-sm" variant="ghost" aria-label={`Remove ${c.name}`} title="Remove" onClick={() => setToRemove(c)}><Archive /></Button>}
          </li>
        ))}
      </ul>
    </div>
  )
  const valid = !!editing?.name?.trim()
  return (
    <Card>
      <CardHeader title="Expense categories" description="Used to group recurring expenses. Categories in use are archived rather than deleted." />
      <CardBody className="max-w-xl">{list('expense')}</CardBody>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} size="sm" title={editing?.id ? 'Edit category' : 'New category'}
        footer={<><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button disabled={!valid} onClick={async () => {
          if (!editing || !valid) return
          await saveCategory({ id: editing.id, kind: editing.kind!, name: editing.name!.trim(), color: editing.color ?? CATEGORY_COLORS[0]!, isDefault: editing.isDefault ?? false, essentialDefault: editing.essentialDefault, archived: editing.archived ?? false })
          toast.success('Category saved'); setEditing(null)
        }}>Save category</Button></>}>
        <div className="grid gap-4">
          <Field label="Name" htmlFor="cat-name"><Input id="cat-name" maxLength={60} value={editing?.name ?? ''} onChange={(e) => setEditing((c) => ({ ...c, name: e.target.value }))} autoFocus /></Field>
          <div>
            <p className="mb-1.5 text-[13px] font-medium">Colour</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Colour">
              {CATEGORY_COLORS.map((col) => (
                <button key={col} type="button" role="radio" aria-checked={editing?.color === col} aria-label={col} onClick={() => setEditing((c) => ({ ...c, color: col }))}
                  className={`size-7 rounded-full border-2 cursor-pointer ${editing?.color === col ? 'border-foreground' : 'border-transparent'}`} style={{ background: col }} />
              ))}
            </div>
          </div>
          {editing?.kind === 'expense' ? (
            <label className="flex items-center justify-between gap-3 text-sm">Essential by default<Switch checked={!!editing.essentialDefault} onCheckedChange={(v) => setEditing((c) => ({ ...c, essentialDefault: v }))} aria-label="Essential by default" /></label>
          ) : null}
        </div>
      </Dialog>
      <ConfirmDialog open={!!toRemove} onOpenChange={(o) => !o && setToRemove(null)} destructive={false} title={`Remove “${toRemove?.name}”?`}
        description="If any records use it, it will be archived (hidden from new entries, history kept). Otherwise it's deleted along with its budget."
        confirmLabel="Remove category" onConfirm={async () => { if (toRemove) { const r = await removeCategory(toRemove.id); toast.success(r === 'archived' ? 'Category archived (it has records)' : 'Category deleted') } setToRemove(null) }} />
    </Card>
  )
}

/** Country lives in the opportunity profile; it's here too because people look for it in Settings. */
function LocationSection() {
  const profile = useProfile()
  return (
    <Card>
      <CardHeader title="Your country" description="Used to research local demand for income opportunities. International remote work is always included. Only the country code is sent for research, never your financial data." />
      <CardBody className="max-w-xs">
        <NativeSelect aria-label="Country" value={profileCountry(profile)} onChange={async (e) => { const err = await saveProfile({ ...profile, country: e.target.value }); if (err) toast.error(err); else toast.success('Country saved') }}>
          {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </NativeSelect>
      </CardBody>
    </Card>
  )
}

function PreferencesSection() {
  const [theme, setThemeState] = useState<Theme>(getTheme())
  return (
    <Card>
      <CardHeader title="Appearance" description="Amounts are always in South African rand (ZAR), dates as DD/MM/YYYY, in Africa/Johannesburg time." />
      <CardBody>
        <Field label="Theme">
          <Segmented label="Theme" value={theme} onChange={(t) => { setTheme(t); setThemeState(t) }} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }]} />
        </Field>
      </CardBody>
    </Card>
  )
}

function PlanningSection() {
  const current = useEverydaySpending()
  const [value, setValue] = useState<Cents | null>(current)
  const [k, setK] = useState(current)
  if (k !== current) { setK(current); setValue(current) }
  return (
    <Card>
      <CardHeader title="Everyday spending estimate" description="Ledgerline doesn't track day-to-day purchases. One rough monthly figure for groceries, fuel, eating out and similar lets the dashboard estimate how much you could save." />
      <CardBody className="flex flex-wrap items-end gap-3">
        <Field label="Estimated everyday spending per month" htmlFor="everyday" className="w-64" hint={current === null ? 'Not set: savings capacity shows as “—”.' : `Currently ${formatMoney(current)}.`}>
          <MoneyInput id="everyday" value={value} allowZero onChange={setValue} />
        </Field>
        <Button disabled={value === null || value === current} onClick={async () => { await setSetting('everydaySpendingCents', value); toast.success('Estimate saved') }}>Save estimate</Button>
        {current !== null ? <Button variant="ghost" onClick={async () => { await db.settings.delete('everydaySpendingCents'); setValue(null); toast.success('Estimate cleared') }}>Clear</Button> : null}
      </CardBody>
    </Card>
  )
}

function LegacySection() {
  const counts = useLiveQuery(legacyCounts, [])
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  if (!counts) return null
  const LABELS: Record<keyof typeof counts, string> = {
    transactions: 'Day-to-day transactions and transfers', budgets: 'Budgets', goals: 'Savings goals', goalContributions: 'Goal contributions',
    investments: 'Investments', investmentFlows: 'Investment contributions and withdrawals', investmentValuations: 'Investment valuations',
    balanceItems: 'Assets and debts', balanceValuations: 'Asset and debt values',
  }
  const rows = (Object.keys(LABELS) as (keyof typeof counts)[]).filter((k) => counts[k] > 0)
  const total = rows.reduce((s, k) => s + counts[k], 0)
  if (total === 0) return null
  return (
    <Card>
      <CardHeader title="Data from removed features" description="Ledgerline no longer tracks individual transactions, budgets, goals, investments or net worth. Your existing records are kept untouched and included in every backup, but they aren't shown or used in any calculation." />
      <CardBody>
        <ul className="grid gap-x-8 text-sm sm:grid-cols-2">{rows.map((k) => <Row key={k} label={LABELS[k]}>{counts[k]}</Row>)}</ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void downloadBackup()}><Download />Download a backup with this data</Button>
          <Button variant="ghost" className="text-negative" onClick={() => { setText(''); setOpen(true) }}><Trash2 />Delete these records…</Button>
        </div>
      </CardBody>
      <ConfirmDialog open={open} onOpenChange={setOpen} title="Delete data from removed features?" confirmLabel="Delete permanently" confirmDisabled={text.trim().toUpperCase() !== 'DELETE'}
        description={<>This permanently removes <strong>{total} records</strong> listed above. Your income, recurring expenses, confirmations, additional income and opportunities are not affected. Only a backup file can bring them back.</>}
        onConfirm={async () => { await deleteLegacyData(); toast.success(`${total} older records deleted`); setOpen(false) }}>
        <div className="grid gap-3">
          <Button variant="outline" onClick={() => void downloadBackup()}><Download />Download a backup first</Button>
          <Field label='Type "DELETE" to confirm' htmlFor="confirm-legacy"><Input id="confirm-legacy" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" /></Field>
        </div>
      </ConfirmDialog>
    </Card>
  )
}

function DemoSection() {
  const demo = isDemoMode()
  return (
    <Card>
      <CardHeader title="Demo mode" description="Explore the app with realistic sample data, kept in a completely separate database from your real records." />
      <CardBody className="flex flex-wrap gap-2">
        {demo ? <>
          <Button onClick={() => setDemoMode(false)}>Exit demo and return to my data</Button>
          <Button variant="outline" onClick={() => void resetDemoData()}><RotateCcw />Reset demo data</Button>
        </> : <Button variant="outline" onClick={() => setDemoMode(true)}><FlaskConical />Open demo mode</Button>}
      </CardBody>
    </Card>
  )
}

function DangerSection() {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const count = useRecordCount() ?? 0
  return (
    <Card className="border-negative/40">
      <CardHeader title="Clear all data" description={isDemoMode() ? 'Clears the demo database only.' : 'Permanently deletes every record in this browser: income, recurring expenses, opportunities, categories and settings.'} />
      <CardBody>
        <Button variant="destructive" onClick={() => { setText(''); setOpen(true) }}><Trash2 />Clear all data…</Button>
      </CardBody>
      <ConfirmDialog open={open} onOpenChange={setOpen} title="Delete all data permanently?" confirmLabel="Delete everything" confirmDisabled={text.trim().toUpperCase() !== 'DELETE'}
        description={<>This removes <strong>{count} records</strong> from this browser and can't be undone. Only a backup file can bring them back.</>}
        onConfirm={async () => {
          await clearAllData(db)
          // Restore the default categories so the app stays usable.
          const { defaultCategories } = await import('@/db/defaults')
          await db.categories.bulkAdd(defaultCategories())
          toast.success('All data deleted')
        }}>
        <div className="grid gap-3">
          <Button variant="outline" onClick={() => void downloadBackup()}><Download />Download a backup first</Button>
          <Field label='Type "DELETE" to confirm' htmlFor="confirm-delete"><Input id="confirm-delete" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" /></Field>
        </div>
      </ConfirmDialog>
    </Card>
  )
}

function AboutSection() {
  return (
    <Card>
      <CardHeader title="About Ledgerline" />
      <CardBody className="grid gap-x-8 text-sm sm:grid-cols-2">
        <Row label="Version">{__APP_VERSION__}</Row>
        <Row label="Data version">{SCHEMA_VERSION}</Row>
        <Row label="Storage">IndexedDB (Dexie.js), this browser only</Row>
        <Row label="Time zone">Africa/Johannesburg</Row>
        <Row label="Built by">Kavier Jogie</Row>
        <Row label="Source code"><a className="text-accent underline" href="https://github.com/kavierjogie/ledgerline" target="_blank" rel="noreferrer noopener">GitHub</a></Row>
        <p className="mt-2 text-muted sm:col-span-2">Ledgerline is a free, open-source personal finance tool. There is no company, account or server behind it: the site only serves the app's files. Questions, bugs or security issues: <a className="text-accent underline" href="https://github.com/kavierjogie/ledgerline/issues" target="_blank" rel="noreferrer noopener">open an issue on GitHub</a>.</p>
        <p className="mt-2 text-muted sm:col-span-2">Recommendations are rule-based calculations on your own records, not financial advice. Opportunity figures are estimates, not guaranteed earnings.</p>
      </CardBody>
    </Card>
  )
}
