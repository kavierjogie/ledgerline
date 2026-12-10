import { describe, expect, it } from 'vitest'
import { OPPORTUNITY_CATALOG, SKILLS, rankOpportunities, skillFit } from '@/lib/opportunities'

describe('opportunity ranking', () => {
  it('scores skill fit from the share of required skills you have', () => {
    expect(skillFit(['React', 'SQL'], ['React', 'SQL']).fit).toBe(5)
    expect(skillFit(['React', 'SQL'], ['React']).fit).toBe(3)
    expect(skillFit(['React', 'SQL'], []).fit).toBe(1)
  })

  it('ranks every idea 0–100, highest first, low-cost recurring ideas near the top', () => {
    const r = rankOpportunities([...SKILLS])
    expect(r).toHaveLength(OPPORTUNITY_CATALOG.length)
    expect(r.every((x) => x.score > 0 && x.score <= 100)).toBe(true)
    expect(r.map((x) => x.score)).toEqual([...r.map((x) => x.score)].sort((a, b) => b - a))
    expect(r[0]!.item.key).toBe('site-maintenance')
    expect(r.at(-1)!.item.key).toBe('micro-saas')
  })

  it('drops ideas whose skills you lack', () => {
    const all = rankOpportunities([...SKILLS]).find((x) => x.item.key === 'ai-integration')!
    const none = rankOpportunities(['Java']).find((x) => x.item.key === 'ai-integration')!
    expect(none.score).toBeLessThan(all.score)
    expect(none.missing).toContain('AI application development')
  })

  it('every idea has the required planning fields filled in', () => {
    for (const c of OPPORTUNITY_CATALOG) {
      for (const k of ['description', 'problem', 'customer', 'firstCustomer', 'startupCost', 'pricing', 'revenue', 'time', 'firstStep'] as const) expect(c[k].length, `${c.key}.${k}`).toBeGreaterThan(0)
      expect(c.skills.length).toBeGreaterThan(0)
      expect(c.pricing).toMatch(/R\d/)
    }
  })
})
