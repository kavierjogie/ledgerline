import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { History, LineChart, Minus, Pencil, Plus, RefreshCw, Scale, Trash2 } from 'lucide-react'
import { Amount, EmptyState, MoneyInput, PageHeader, Stat } from '@/components/common'
import { Badge, Button, Card, CardBody, CardHeader, Field, Input, NativeSelect, Segmented, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } from '@/components/ui'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { BarList, MoneyLineChart } from '@/components/charts'
import { useBalanceItems, useBalanceValuations, useInvestmentFlows, useInvestments, useInvestmentValuations } from '@/hooks/data'
import { latestAsOf, netWorthAt, portfolioSummary } from '@/lib/calc'
import { formatDate, formatMonth, isValidISODate, lastMonths, today } from '@/lib/dates'
import { formatMoney, formatPct, type Cents } from '@/lib/money'
import { hashParam } from '@/lib/store'
import { cn } from '@/lib/utils'
import {
  addBalanceValuation, addInvestmentFlow, addValuation, createBalanceItem, createInvestment, deleteBalanceItem, deleteInvestment,
  deleteInvestmentFlow, deleteValuation, updateBalanceItem, updateInvestment,
} from '@/db/repo'
import { ASSET_TYPES, INVESTMENT_TYPES, LIABILITY_TYPES, type BalanceItem, type Investment, type InvestmentType } from '@/db/schema'

export default function Investments() {
  return (
    <>
      <PageHeader title="Investments & net worth" description="Manually tracked holdings, assets and debts. Values are what you enter, not live market prices." />
      <Tabs defaultValue={hashParam('tab') === 'networth' ? 'networth' : 'portfolio'}>
        <TabsList>
          <TabsTrigger value="portfolio">Investment portfolio</TabsTrigger>
          <TabsTrigger value="networth">Assets, debts & net worth</TabsTrigger>
        </TabsList>
        <TabsContent value="portfolio"><Portfolio /></TabsContent>
        <TabsContent value="networth"><NetWorth /></TabsContent>
      </Tabs>
    </>
  )
}

// ── Portfolio ───────────────────────────────────────────────────────────────────────────────

type Modal =
  | { type: 'new' }
  | { type: 'edit'; inv: Investment }
  | { type: 'flow'; inv: Investment; kind: 'contribution' | 'withdrawal' }
  | { type: 'value'; inv: Investment }
  | { type: 'history'; inv: Investment }
  | { type: 'delete'; inv: Investment }

function Portfolio() {
  const investments = useInvestments()
  const flows = useInvestmentFlows()
  const vals = useInvestmentValuations()
  const [modal, setModal] = useState<Modal | null>(null)
  const close = () => setModal(null)

  const active = investments.filter((i) => !i.archived)
  const ids = active.map((i) => i.id)
  const p = useMemo(() => portfolioSummary(ids, flows, vals), [ids.join(), flows, vals]) // eslint-disable-line react-hooks/exhaustive-deps
  const per = new Map(p.per.map((x) => [x.id, x]))
  const trend = useMemo(() => lastMonths(today(), 12).map((m) => ({ label: formatMonth(m.start, true), value: portfolioSummary(ids, flows, vals, m.end > today() ? today() : m.end).currentValue })), [ids.join(), flows, vals]) // eslint-disable-line react-hooks/exhaustive-deps
  const allocation = useMemo(() => {
    const m = new Map<InvestmentType, Cents>()
    for (const i of active) m.set(i.type, (m.get(i.type) ?? 0) + (per.get(i.id)?.currentValue ?? 0))
    return [...m].filter(([, v]) => v > 0).map(([type, cents]) => ({ key: type, name: type, cents }))
  }, [active, per])

  if (investments.length === 0) {
    return (
      <>
        <EmptyState icon={LineChart} title="No investments tracked yet" action={<Button onClick={() => setModal({ type: 'new' })}><Plus />Add an investment</Button>}>
          Add ETFs, unit trusts, a tax-free savings account, crypto or fixed deposits. You'll record what you put in and update the value when you check your statements.
        </EmptyState>
        <InvestmentModals modal={modal} close={close} />
      </>
    )
  }

  return (
    <>
      <div className="mb-4 flex justify-end"><Button onClick={() => setModal({ type: 'new' })}><Plus />Add investment</Button></div>
      <Card className="mb-6">
        <CardBody className="grid grid-cols-2 gap-6 pt-5 lg:grid-cols-5">
          <Stat label="Current value" value={<Amount cents={p.currentValue} />} sub="Latest values you entered" />
          <Stat label="Net contributions" value={<Amount cents={p.netContributions} />} sub={`${formatMoney(p.contributions)} in − ${formatMoney(p.withdrawals)} out`} />
          <Stat label="Total gain / loss" value={<Amount cents={p.totalGain} tone="auto" signed />} sub={<>Return {formatPct(p.returnPct)}</>} />
          <Stat label="Unrealised" value={<Amount cents={p.unrealisedGain} tone="auto" signed />} sub="On paper, still invested" />
          <Stat label="Realised" value={<Amount cents={p.realisedGain} tone="auto" signed />} sub="Recorded on withdrawals" />
        </CardBody>
      </Card>

      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Portfolio value" description="Month-end value from your recorded valuations" />
          <CardBody><MoneyLineChart label="Portfolio value" data={trend} /></CardBody>
        </Card>
        <Card>
          <CardHeader title="Allocation by type" description="Share of current value" />
          <CardBody><BarList items={allocation} emptyText="No current values recorded." /></CardBody>
        </Card>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-border text-left text-xs text-muted">
            <tr>
              <th className="px-4 py-2 font-medium">Investment</th>
              <th className="px-4 py-2 text-right font-medium">Net contributed</th>
              <th className="px-4 py-2 text-right font-medium">Current value</th>
              <th className="px-4 py-2 text-right font-medium">Gain / loss</th>
              <th className="px-4 py-2 text-right font-medium">Return</th>
              <th className="px-4 py-2"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {investments.map((inv) => {
              const s = per.get(inv.id) ?? portfolioSummary([inv.id], flows, vals).per[0]!
              return (
                <tr key={inv.id} className={cn(inv.archived && 'opacity-60')}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{inv.name} {inv.archived ? <Badge>Archived</Badge> : null}</p>
                    <p className="text-xs text-muted">{inv.type}</p>
                  </td>
                  <td className="px-4 py-3 text-right"><Amount cents={s.netContributions} /></td>
                  <td className="px-4 py-3 text-right"><Amount cents={s.currentValue} /><p className="text-xs text-muted num">{s.valuationDate ? `as of ${formatDate(s.valuationDate)}` : 'no value yet'}</p></td>
                  <td className="px-4 py-3 text-right"><Amount cents={s.totalGain} tone="auto" signed /></td>
                  <td className={cn('px-4 py-3 text-right num', (s.returnPct ?? 0) < 0 ? 'text-negative' : (s.returnPct ?? 0) > 0 ? 'text-positive' : '')}>{formatPct(s.returnPct)}</td>
                  <td className="px-2 py-2">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="outline" onClick={() => setModal({ type: 'value', inv })}><RefreshCw />Update value</Button>
                      <Button size="icon-sm" variant="ghost" aria-label={`Add contribution to ${inv.name}`} title="Add contribution" onClick={() => setModal({ type: 'flow', inv, kind: 'contribution' })}><Plus /></Button>
                      <Button size="icon-sm" variant="ghost" aria-label={`Record withdrawal from ${inv.name}`} title="Record withdrawal" onClick={() => setModal({ type: 'flow', inv, kind: 'withdrawal' })}><Minus /></Button>
                      <Button size="icon-sm" variant="ghost" aria-label={`History for ${inv.name}`} title="History" onClick={() => setModal({ type: 'history', inv })}><History /></Button>
                      <Button size="icon-sm" variant="ghost" aria-label={`Edit ${inv.name}`} title="Edit" onClick={() => setModal({ type: 'edit', inv })}><Pencil /></Button>
                      <Button size="icon-sm" variant="ghost" aria-label={`Delete ${inv.name}`} title="Delete" onClick={() => setModal({ type: 'delete', inv })}><Trash2 /></Button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted">Return = (current value − net contributions) ÷ net contributions. Money you put into investments is a transfer of your savings, not an expense, so don't also record it as an expense.</p>
      <InvestmentModals modal={modal} close={close} />
    </>
  )
}

function InvestmentModals({ modal, close }: { modal: Modal | null; close: () => void }) {
  const flows = useInvestmentFlows()
  const vals = useInvestmentValuations()
  const [name, setName] = useState('')
  const [type, setType] = useState<InvestmentType>('ETFs')
  const [notes, setNotes] = useState('')
  const [amount, setAmount] = useState<Cents | null>(null)
  const [value, setValue] = useState<Cents | null>(null)
  const [gain, setGain] = useState<Cents | null>(null)
  const [gainSign, setGainSign] = useState<'profit' | 'loss'>('profit')
  const [date, setDate] = useState(today())
  const [tried, setTried] = useState(false)
  const [key, setKey] = useState<Modal | null>(null)
  if (modal !== key) {
    setKey(modal)
    setTried(false); setDate(today()); setAmount(null); setGain(null); setGainSign('profit')
    const inv = modal && 'inv' in modal ? modal.inv : undefined
    setName(inv?.name ?? ''); setType(inv?.type ?? 'ETFs'); setNotes(inv?.notes ?? '')
    setValue(modal?.type === 'value' && inv ? latestAsOf(vals.filter((v) => v.investmentId === inv.id))?.valueCents ?? null : null)
  }
  if (!modal) return null
  const dateOk = isValidISODate(date)
  const footer = (label: string, onClick: () => void, disabled = false) => <><Button variant="outline" onClick={close}>Cancel</Button><Button disabled={disabled} onClick={onClick}>{label}</Button></>

  if (modal.type === 'new' || modal.type === 'edit') {
    const isNew = modal.type === 'new'
    const valid = !!name.trim() && dateOk && (!isNew || (amount !== null && amount >= 0))
    const submit = async () => {
      setTried(true)
      if (!valid) return
      if (isNew) await createInvestment({ name: name.trim(), type, notes: notes.trim() || undefined, archived: false }, { amountCents: amount!, valueCents: value ?? amount!, date })
      else await updateInvestment(modal.inv.id, { name: name.trim(), type, notes: notes.trim() || undefined })
      toast.success(isNew ? 'Investment added' : 'Investment updated')
      close()
    }
    return (
      <Dialog open onOpenChange={(o) => !o && close()} title={isNew ? 'Add investment' : 'Edit investment'} footer={footer(isNew ? 'Add investment' : 'Save changes', submit)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="i-name" className="sm:col-span-2" error={tried && !name.trim() ? 'Name the investment' : undefined}><Input id="i-name" value={name} maxLength={80} placeholder="e.g. Satrix MSCI World ETF" onChange={(e) => setName(e.target.value)} autoFocus /></Field>
          <Field label="Type" htmlFor="i-type"><NativeSelect id="i-type" value={type} onChange={(e) => setType(e.target.value as InvestmentType)}>{INVESTMENT_TYPES.map((t) => <option key={t}>{t}</option>)}</NativeSelect></Field>
          {isNew ? <>
            <Field label="Purchase date" htmlFor="i-date"><Input id="i-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label="Amount invested" htmlFor="i-amt" error={tried && amount === null ? 'Enter the amount you put in' : undefined}><MoneyInput id="i-amt" value={amount} allowZero onChange={setAmount} /></Field>
            <Field label="Current value" htmlFor="i-val" hint="Leave empty to use the amount invested"><MoneyInput id="i-val" value={value} allowZero onChange={setValue} /></Field>
          </> : null}
          <Field label="Notes (optional)" htmlFor="i-notes" className="sm:col-span-2"><Textarea id="i-notes" rows={2} value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} /></Field>
          {!isNew ? (
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" checked={modal.inv.archived} onChange={async (e) => { await updateInvestment(modal.inv.id, { archived: e.target.checked }); toast.success(e.target.checked ? 'Archived: excluded from totals' : 'Restored'); close() }} />
              Archived (sold or closed; excluded from portfolio totals and net worth)
            </label>
          ) : null}
        </div>
      </Dialog>
    )
  }

  if (modal.type === 'flow') {
    const w = modal.kind === 'withdrawal'
    const valid = !!amount && dateOk
    const submit = async () => {
      if (!valid) return
      await addInvestmentFlow({ investmentId: modal.inv.id, kind: modal.kind, amountCents: amount!, date, note: notes.trim() || undefined, realisedGainCents: w && gain ? (gainSign === 'loss' ? -gain : gain) : undefined })
      toast.success(w ? 'Withdrawal recorded' : 'Contribution recorded')
      close()
    }
    return (
      <Dialog open onOpenChange={(o) => !o && close()} size="sm" title={`${w ? 'Withdraw from' : 'Contribute to'} ${modal.inv.name}`}
        description={w ? 'Remember to update the value afterwards so returns stay accurate.' : 'Money you add to this investment. Update the value too if it changed.'}
        footer={footer(w ? 'Record withdrawal' : 'Record contribution', submit, !valid)}>
        <div className="grid gap-4">
          <Field label="Amount" htmlFor="f-amt"><MoneyInput id="f-amt" value={amount} onChange={setAmount} /></Field>
          <Field label="Date" htmlFor="f-date"><Input id="f-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          {w ? (
            <Field label="Realised gain or loss (optional)" htmlFor="f-gain" hint="The part of this withdrawal that was profit (or loss), from your statement.">
              <div className="grid gap-2">
                <Segmented label="Gain or loss" value={gainSign} onChange={setGainSign} options={[{ value: 'profit', label: 'Profit' }, { value: 'loss', label: 'Loss' }]} />
                <MoneyInput id="f-gain" value={gain} allowZero onChange={setGain} />
              </div>
            </Field>
          ) : null}
          <Field label="Note (optional)" htmlFor="f-note"><Input id="f-note" value={notes} maxLength={300} onChange={(e) => setNotes(e.target.value)} /></Field>
        </div>
      </Dialog>
    )
  }

  if (modal.type === 'value') {
    const valid = value !== null && dateOk
    const submit = async () => {
      if (!valid) return
      await addValuation(modal.inv.id, value!, date)
      toast.success('Value updated')
      close()
    }
    return (
      <Dialog open onOpenChange={(o) => !o && close()} size="sm" title={`Update value: ${modal.inv.name}`} description="Enter the value from your latest statement or app. Each update is kept, so you can see the trend." footer={footer('Save value', submit, !valid)}>
        <div className="grid gap-4">
          <Field label="Current value" htmlFor="v-amt"><MoneyInput id="v-amt" value={value} allowZero onChange={setValue} /></Field>
          <Field label="Value as of" htmlFor="v-date"><Input id="v-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        </div>
      </Dialog>
    )
  }

  if (modal.type === 'history') {
    const rows = [
      ...flows.filter((f) => f.investmentId === modal.inv.id).map((f) => ({ id: f.id, date: f.date, label: f.kind === 'contribution' ? 'Contribution' : `Withdrawal${f.realisedGainCents ? ` (realised ${formatMoney(f.realisedGainCents, { signed: true })})` : ''}`, cents: f.kind === 'contribution' ? f.amountCents : -f.amountCents, note: f.note, del: () => deleteInvestmentFlow(f.id) })),
      ...vals.filter((v) => v.investmentId === modal.inv.id).map((v) => ({ id: v.id, date: v.date, label: 'Valuation', cents: v.valueCents, note: undefined, del: () => deleteValuation(v.id), valuation: true })),
    ].sort((a, b) => b.date.localeCompare(a.date))
    return (
      <Dialog open onOpenChange={(o) => !o && close()} size="lg" title={`History: ${modal.inv.name}`} footer={<Button variant="outline" onClick={close}>Close</Button>}>
        {rows.length === 0 ? <p className="text-sm text-muted">No history.</p> : (
          <ul className="divide-y divide-border">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2 text-sm">
                <span className="w-24 text-muted num">{formatDate(r.date)}</span>
                <span className="flex-1">{r.label}{r.note ? <span className="text-muted"> · {r.note}</span> : null}</span>
                {'valuation' in r ? <Amount cents={r.cents} /> : <Amount cents={r.cents} tone="auto" signed />}
                <Button size="icon-sm" variant="ghost" aria-label="Delete entry" onClick={async () => { await r.del(); toast.success('Entry deleted') }}><Trash2 /></Button>
              </li>
            ))}
          </ul>
        )}
      </Dialog>
    )
  }

  return (
    <ConfirmDialog open onOpenChange={(o) => !o && close()} title={`Delete ${modal.inv.name}?`} description="All contributions, withdrawals and valuations for this investment are removed permanently. To keep history for a sold investment, archive it instead (Edit → Archived)."
      confirmLabel="Delete investment" onConfirm={async () => { await deleteInvestment(modal.inv.id); toast.success('Investment deleted'); close() }} />
  )
}

// ── Net worth ───────────────────────────────────────────────────────────────────────────────

function NetWorth() {
  const items = useBalanceItems()
  const bv = useBalanceValuations()
  const investments = useInvestments()
  const iv = useInvestmentValuations()
  const [adding, setAdding] = useState<'asset' | 'liability' | null>(null)
  const [updating, setUpdating] = useState<BalanceItem | null>(null)
  const [editing, setEditing] = useState<BalanceItem | null>(null)
  const [toDelete, setToDelete] = useState<BalanceItem | null>(null)

  const live = items // archived items stay in net worth so history remains accurate; set the value to 0 once paid off or sold
  const invIds = investments.filter((i) => !i.archived).map((i) => i.id)
  const now = netWorthAt(today(), live, bv, invIds, iv)
  const trend = useMemo(() => lastMonths(today(), 12).map((m) => ({ label: formatMonth(m.start, true), value: netWorthAt(m.end > today() ? today() : m.end, live, bv, invIds, iv).netWorth })), [live, bv, invIds.join(), iv]) // eslint-disable-line react-hooks/exhaustive-deps

  const list = (kind: 'asset' | 'liability') => {
    const rows = items.filter((i) => i.kind === kind).sort((a, b) => Number(a.archived) - Number(b.archived))
    return (
      <Card>
        <CardHeader title={kind === 'asset' ? 'Assets' : 'Liabilities (debts)'} description={kind === 'asset' ? 'Bank balances, property, vehicles. Investments are added automatically.' : 'Credit cards, loans and accounts you owe on.'}
          action={<Button size="sm" variant="outline" onClick={() => setAdding(kind)}><Plus />Add</Button>} />
        <CardBody className="pt-1">
          {rows.length === 0 ? <p className="py-6 text-center text-sm text-muted">None added.</p> : (
            <ul className="divide-y divide-border">
              {rows.map((i) => {
                const v = latestAsOf(bv.filter((x) => x.itemId === i.id))
                return (
                  <li key={i.id} className={cn('flex flex-wrap items-center gap-3 py-2.5', i.archived && 'opacity-60')}>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{i.name} {i.archived ? <Badge>Archived</Badge> : null}</p>
                      <p className="text-xs text-muted">{i.type}{v ? ` · updated ${formatDate(v.date)}` : ''}</p>
                    </div>
                    <Amount cents={v?.valueCents ?? 0} className="text-sm font-medium" />
                    <div className="flex gap-1">
                      <Button size="icon-sm" variant="ghost" aria-label={`Update value of ${i.name}`} title="Update value" onClick={() => setUpdating(i)}><RefreshCw /></Button>
                      <Button size="icon-sm" variant="ghost" aria-label={`Edit ${i.name}`} title="Edit" onClick={() => setEditing(i)}><Pencil /></Button>
                      <Button size="icon-sm" variant="ghost" aria-label={`Delete ${i.name}`} title="Delete" onClick={() => setToDelete(i)}><Trash2 /></Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </CardBody>
      </Card>
    )
  }

  return (
    <>
      <Card className="mb-6">
        <CardBody className="grid grid-cols-2 gap-6 pt-5 lg:grid-cols-4">
          <Stat label="Net worth" value={<Amount cents={now.netWorth} tone={now.netWorth < 0 ? 'auto' : 'none'} />} sub="Assets + investments − liabilities" />
          <Stat label="Assets" value={<Amount cents={now.assets} />} />
          <Stat label="Investments" value={<Amount cents={now.investments} />} sub="From your portfolio" />
          <Stat label="Liabilities" value={<Amount cents={now.liabilities} />} />
        </CardBody>
      </Card>
      {items.length === 0 && invIds.length === 0 ? (
        <EmptyState className="mb-6" icon={Scale} title="Add what you own and what you owe">Start with your bank account balances and any debts. Update the values every month or so to build a net worth trend.</EmptyState>
      ) : (
        <Card className="mb-6">
          <CardHeader title="Net worth trend" description="Month-end, from your recorded values" />
          <CardBody><MoneyLineChart label="Net worth" data={trend} /></CardBody>
        </Card>
      )}
      <div className="grid gap-6 lg:grid-cols-2">{list('asset')}{list('liability')}</div>
      <BalanceModals adding={adding} updating={updating} editing={editing} close={() => { setAdding(null); setUpdating(null); setEditing(null) }} />
      <ConfirmDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)} title={`Delete ${toDelete?.name}?`} description="Its value history is removed and past net worth figures will change. If you've paid it off or sold it, update its value to R0 instead so your history stays accurate."
        confirmLabel="Delete" onConfirm={async () => { if (toDelete) { await deleteBalanceItem(toDelete.id); toast.success('Deleted') } setToDelete(null) }} />
    </>
  )
}

function BalanceModals({ adding, updating, editing, close }: { adding: 'asset' | 'liability' | null; updating: BalanceItem | null; editing: BalanceItem | null; close: () => void }) {
  const [name, setName] = useState('')
  const [type, setType] = useState<BalanceItem['type']>('Cash & bank')
  const [value, setValue] = useState<Cents | null>(null)
  const [date, setDate] = useState(today())
  const [notes, setNotes] = useState('')
  const [k, setK] = useState<unknown>(null)
  const cur = adding ?? updating ?? editing
  if (cur !== k) {
    setK(cur)
    const it = updating ?? editing
    setName(it?.name ?? ''); setType(it?.type ?? (adding === 'liability' ? 'Credit card' : 'Cash & bank')); setValue(null); setDate(today()); setNotes(it?.notes ?? '')
  }
  const btns = (label: string, fn: () => void, ok: boolean) => <><Button variant="outline" onClick={close}>Cancel</Button><Button disabled={!ok} onClick={fn}>{label}</Button></>
  if (adding) {
    const types = adding === 'asset' ? ASSET_TYPES : LIABILITY_TYPES
    const ok = !!name.trim() && value !== null && isValidISODate(date)
    return (
      <Dialog open onOpenChange={(o) => !o && close()} title={adding === 'asset' ? 'Add asset' : 'Add liability'}
        footer={btns(adding === 'asset' ? 'Add asset' : 'Add liability', async () => { await createBalanceItem({ kind: adding, name: name.trim(), type, notes: notes.trim() || undefined, archived: false }, value!, date); toast.success('Added'); close() }, ok)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="b-name" className="sm:col-span-2"><Input id="b-name" value={name} maxLength={80} placeholder={adding === 'asset' ? 'e.g. Cheque account' : 'e.g. Credit card'} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
          <Field label="Type" htmlFor="b-type"><NativeSelect id="b-type" value={type} onChange={(e) => setType(e.target.value as BalanceItem['type'])}>{types.map((t) => <option key={t}>{t}</option>)}</NativeSelect></Field>
          <Field label={adding === 'asset' ? 'Current value' : 'Amount owed'} htmlFor="b-val"><MoneyInput id="b-val" value={value} allowZero onChange={setValue} /></Field>
          <Field label="As of" htmlFor="b-date"><Input id="b-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Notes (optional)" htmlFor="b-notes" className="sm:col-span-2"><Textarea id="b-notes" rows={2} value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} /></Field>
        </div>
      </Dialog>
    )
  }
  if (updating) {
    const ok = value !== null && isValidISODate(date)
    return (
      <Dialog open onOpenChange={(o) => !o && close()} size="sm" title={`Update ${updating.name}`} description="Each update is kept for your net worth history."
        footer={btns('Save value', async () => { await addBalanceValuation(updating.id, value!, date); toast.success('Value updated'); close() }, ok)}>
        <div className="grid gap-4">
          <Field label={updating.kind === 'asset' ? 'Current value' : 'Amount owed'} htmlFor="u-val"><MoneyInput id="u-val" value={value} allowZero onChange={setValue} /></Field>
          <Field label="As of" htmlFor="u-date"><Input id="u-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        </div>
      </Dialog>
    )
  }
  if (editing) {
    const types = editing.kind === 'asset' ? ASSET_TYPES : LIABILITY_TYPES
    return (
      <Dialog open onOpenChange={(o) => !o && close()} title={`Edit ${editing.name}`}
        footer={btns('Save changes', async () => { await updateBalanceItem(editing.id, { name: name.trim(), type, notes: notes.trim() || undefined }); toast.success('Saved'); close() }, !!name.trim())}>
        <div className="grid gap-4">
          <Field label="Name" htmlFor="e-name"><Input id="e-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Type" htmlFor="e-type"><NativeSelect id="e-type" value={type} onChange={(e) => setType(e.target.value as BalanceItem['type'])}>{types.map((t) => <option key={t}>{t}</option>)}</NativeSelect></Field>
          <Field label="Notes" htmlFor="e-notes"><Textarea id="e-notes" rows={2} value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} /></Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={editing.archived} onChange={async (e) => { await updateBalanceItem(editing.id, { archived: e.target.checked }); toast.success(e.target.checked ? 'Archived' : 'Restored'); close() }} />
            Archived (moves it to the bottom; update the value to R0 first if it's paid off or sold)
          </label>
        </div>
      </Dialog>
    )
  }
  return null
}
