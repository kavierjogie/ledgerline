import { describe, expect, it } from 'vitest'
import { centsToDecimal, formatMoney, formatPct, parseMoney, pct } from '@/lib/money'

describe('parseMoney', () => {
  it.each([
    ['1234.56', 123456], ['1234,56', 123456], ['1 234,56', 123456], ['R1,234.56', 123456],
    ['1.234,56', 123456], ['1,000', 100000], ['0.1', 10], ['45', 4500], ['R 12 500', 1250000], ['1,000,000.5', 100000050],
  ])('%s → %i', (s, c) => expect(parseMoney(s)).toBe(c))
  it.each(['', 'abc', '-5', '1.234.5x', '12.345.6', '1.9999', '1,23,456'])('rejects %s', (s) => expect(parseMoney(s)).toBeNull())
  it('avoids float error', () => expect(parseMoney('0.29')! + parseMoney('0.01')!).toBe(30))
})

describe('formatting', () => {
  it('formats ZAR', () => expect(formatMoney(123456).replace(/\s/g, ' ')).toBe('R 1 234,56'))
  it('csv decimal', () => { expect(centsToDecimal(123456)).toBe('1234.56'); expect(centsToDecimal(-5)).toBe('-0.05') })
  it('pct handles zero base', () => { expect(pct(10, 0)).toBeNull(); expect(pct(25, 100)).toBe(25) })
})

describe('percent formatting', () => {
  it('uses the en-ZA decimal comma like amounts do', () => {
    expect(formatPct(35.714)).toBe('35,7%')
    expect(formatPct(75, 0)).toBe('75%')
    expect(formatPct(null)).toBe('—')
  })
})
