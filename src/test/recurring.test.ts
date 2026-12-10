import { describe, expect, it } from 'vitest'
import { annualAmount, firstOccurrenceFrom, monthlyEquivalent, occurrenceDate, occurrencesBetween } from '@/lib/recurring'

describe('occurrence dates', () => {
  it('month-end does not drift', () => {
    expect(occurrenceDate('2026-01-31', 'monthly', 1)).toBe('2026-02-28')
    expect(occurrenceDate('2026-01-31', 'monthly', 2)).toBe('2026-03-31')
  })
  it('weekly, fortnightly, quarterly and annual steps', () => {
    expect(occurrenceDate('2026-01-01', 'weekly', 2)).toBe('2026-01-15')
    expect(occurrenceDate('2026-01-01', 'fortnightly', 1)).toBe('2026-01-15')
    expect(occurrenceDate('2026-01-15', 'quarterly', 1)).toBe('2026-04-15')
    expect(occurrenceDate('2024-02-29', 'yearly', 1)).toBe('2025-02-28')
    expect(occurrenceDate('2024-02-29', 'yearly', 4)).toBe('2028-02-29')
  })
  it('finds the next occurrence on or after a date, even years later', () => {
    expect(firstOccurrenceFrom('2026-12-20', 'monthly', '2026-12-10').date).toBe('2026-12-20') // future start
    expect(firstOccurrenceFrom('2026-01-25', 'monthly', '2026-12-10').date).toBe('2026-12-25')
    expect(firstOccurrenceFrom('2026-01-25', 'monthly', '2026-12-25').date).toBe('2026-12-25') // same day counts
    expect(firstOccurrenceFrom('2020-01-06', 'weekly', '2026-12-10').date).toBe('2026-12-14') // a Monday
    expect(firstOccurrenceFrom('2020-01-31', 'quarterly', '2026-12-10').date).toBe('2027-01-31')
    expect(firstOccurrenceFrom('2016-02-29', 'yearly', '2026-12-10').date).toBe('2027-02-28')
  })
  it('lists occurrences in a range, inclusive', () => {
    expect(occurrencesBetween('2026-01-10', 'monthly', '2026-02-10', '2026-04-10')).toEqual(['2026-02-10', '2026-03-10', '2026-04-10'])
    expect(occurrencesBetween('2026-12-01', 'weekly', '2026-12-01', '2026-12-31')).toHaveLength(5)
    expect(occurrencesBetween('2026-11-15', 'quarterly', '2026-12-01', '2026-12-31')).toEqual([])
  })
})

describe('monthly and annual equivalents', () => {
  it('matches the worked examples', () => {
    expect(monthlyEquivalent(10_000, 'weekly')).toBe(43_333) // R100 weekly ≈ R433.33
    expect(monthlyEquivalent(50_000, 'monthly')).toBe(50_000) // R500
    expect(monthlyEquivalent(120_000, 'quarterly')).toBe(40_000) // R1 200 quarterly = R400
    expect(monthlyEquivalent(60_000, 'yearly')).toBe(5_000) // R600 annually = R50
    expect(monthlyEquivalent(10_000, 'fortnightly')).toBe(21_667)
  })
  it('annual totals are exact integers', () => {
    expect(annualAmount(10_000, 'weekly')).toBe(520_000)
    expect(annualAmount(10_000, 'fortnightly')).toBe(260_000)
    expect(annualAmount(50_000, 'monthly')).toBe(600_000)
    expect(annualAmount(120_000, 'quarterly')).toBe(480_000)
    expect(annualAmount(60_000, 'yearly')).toBe(60_000)
  })
})
