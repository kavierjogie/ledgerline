import type { Transaction } from '@/db/schema'
import { centsToDecimal } from './money'

type Cell = string | number | boolean | null | undefined

/** RFC 4180 CSV. Cells starting with = + - @ are prefixed with ' to stop spreadsheet formula injection. */
export function toCSV(rows: Cell[][]): string {
  const esc = (v: Cell) => {
    if (v === null || v === undefined) return ''
    let s = String(v)
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s) && !/^-\d+(\.\d+)?$/.test(s)) s = `'${s}`
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return '﻿' + rows.map((r) => r.map(esc).join(',')).join('\r\n')
}

export function transactionsCSV(txs: readonly Transaction[], categoryName: (id: string) => string, opportunityName: (id?: string) => string = () => '') {
  const header = ['Date', 'Type', 'Name', 'Category', 'Amount (signed)', 'Payment method', 'Essential', 'Recurring', 'Income opportunity', 'Transfer from', 'Transfer to', 'Description']
  const rows = [...txs]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((t) => [
      t.date,
      t.kind,
      t.name,
      t.kind === 'transfer' ? '' : categoryName(t.categoryId),
      centsToDecimal(t.kind === 'expense' ? -t.amountCents : t.amountCents),
      t.paymentMethod ?? '',
      t.kind === 'expense' ? (t.essential ? 'yes' : 'no') : '',
      t.recurringId ? 'yes' : 'no',
      opportunityName(t.opportunityId),
      t.transferFrom ?? '',
      t.transferTo ?? '',
      t.description ?? '',
    ])
  return toCSV([header, ...rows])
}
