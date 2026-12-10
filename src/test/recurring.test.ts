import { describe, expect, it } from 'vitest'
import { monthlyEquivalent, occurrenceDate, occurrencesUntil } from '@/lib/recurring'

describe('recurring', () => {
  it('month-end does not drift', () => {
    expect(occurrenceDate('2026-01-31', 'monthly', 1)).toBe('2026-02-28')
    expect(occurrenceDate('2026-01-31', 'monthly', 2)).toBe('2026-03-31')
  })
  it('weekly / fortnightly / quarterly / yearly', () => {
    expect(occurrenceDate('2026-01-01', 'weekly', 2)).toBe('2026-01-15')
    expect(occurrenceDate('2026-01-01', 'fortnightly', 1)).toBe('2026-01-15')
    expect(occurrenceDate('2026-01-15', 'quarterly', 1)).toBe('2026-04-15')
    expect(occurrenceDate('2024-02-29', 'yearly', 1)).toBe('2025-02-28')
  })
  it('lists occurrences up to a date', () => {
    expect(occurrencesUntil('2026-01-10', 'monthly', 1, '2026-04-09').map((o) => o.date)).toEqual(['2026-02-10', '2026-03-10'])
  })
  it('monthly equivalents', () => {
    expect(monthlyEquivalent(10000, 'weekly')).toBe(43333)
    expect(monthlyEquivalent(10000, 'fortnightly')).toBe(21667)
    expect(monthlyEquivalent(30000, 'quarterly')).toBe(10000)
    expect(monthlyEquivalent(120000, 'yearly')).toBe(10000)
  })
})
