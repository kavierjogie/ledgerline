/** All money is integer cents. Never store or sum floats. */
export type Cents = number

let currencyCode = 'ZAR'
const formatters = new Map<string, Intl.NumberFormat>()

export function setCurrency(code: string) {
  currencyCode = code
}
export function getCurrency() {
  return currencyCode
}

function formatter(compact: boolean) {
  const key = `${currencyCode}:${compact}`
  let f = formatters.get(key)
  if (!f) {
    f = new Intl.NumberFormat('en-ZA', {
      style: 'currency',
      currency: currencyCode,
      ...(compact ? { notation: 'compact', maximumFractionDigits: 1 } : {}),
    })
    formatters.set(key, f)
  }
  return f
}

/** R 1 234,56 (en-ZA convention). */
export function formatMoney(cents: Cents, opts: { compact?: boolean; signed?: boolean } = {}) {
  const s = formatter(!!opts.compact).format(cents / 100)
  return opts.signed && cents > 0 ? `+${s}` : s
}

/**
 * Parse user input into cents. Accepts "1234.56", "1234,56", "1 234,56", "R1,234.56", "1.234,56".
 * Returns null for anything that isn't a valid non-negative amount with ≤ 2 decimals.
 */
export function parseMoney(input: string): Cents | null {
  let s = input.trim().replace(/^R\s*/i, '').replace(/[\s ']/g, '')
  if (!s || s.startsWith('-')) return null
  const lastDot = s.lastIndexOf('.')
  const lastComma = s.lastIndexOf(',')
  if (lastDot >= 0 && lastComma >= 0) {
    // Both present: the last one is the decimal separator.
    const dec = lastDot > lastComma ? '.' : ','
    const thou = dec === '.' ? ',' : '.'
    const [intPart = '', frac = ''] = s.split(dec)
    if (s.split(dec).length !== 2 || !validGroups(intPart.split(thou))) return null
    s = `${intPart.split(thou).join('')}.${frac}`
  } else if (lastComma >= 0 || lastDot >= 0) {
    const sep = lastComma >= 0 ? ',' : '.'
    const parts = s.split(sep)
    const tail = parts[parts.length - 1] ?? ''
    // A single separator followed by exactly 3 digits (or repeated separators) = thousands.
    if (parts.length > 2 || tail.length === 3) {
      if (!validGroups(parts)) return null
      s = parts.join('')
    }
    else s = parts.join('.')
  }
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null
  const [whole, frac = ''] = s.split('.')
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, '0'))
  return Number.isSafeInteger(cents) ? cents : null
}

/** Thousands groups: first group 1–3 digits, the rest exactly 3. */
function validGroups(groups: string[]) {
  return groups.length === 1 || (/^\d{1,3}$/.test(groups[0] ?? '') && groups.slice(1).every((g) => /^\d{3}$/.test(g)))
}

/** For pre-filling inputs: 123456 → "1234.56" */
export function centsToInput(cents: Cents) {
  return (cents / 100).toFixed(2)
}

/** CSV-friendly plain decimal: 123456 → "1234.56", -5 → "-0.05" */
export function centsToDecimal(cents: Cents) {
  const sign = cents < 0 ? '-' : ''
  const a = Math.abs(cents)
  return `${sign}${Math.floor(a / 100)}.${String(a % 100).padStart(2, '0')}`
}

export function sumCents(values: Iterable<Cents>) {
  let t = 0
  for (const v of values) t += v
  return t
}

/** Percentage as a float for display only. null when the base is 0. */
export function pct(part: Cents, whole: Cents): number | null {
  return whole === 0 ? null : (part / whole) * 100
}

export function formatPct(p: number | null, digits = 1) {
  return p === null || !Number.isFinite(p) ? '—' : `${p.toFixed(digits)}%`
}
