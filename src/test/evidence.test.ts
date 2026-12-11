import { describe, expect, it } from 'vitest'
import { evidenceItemSchema, parseEvidence, summariseEvidence, validationSteps, type EvidenceItem } from '@/lib/evidence'
import { journeyStage } from '@/lib/journey'
import { validationCounts } from '@/lib/acquisition'
import { OFFERS } from '@/lib/offers'
import { OPPORTUNITY_CATALOG } from '@/lib/opportunities'
import { assessDemand } from '@/lib/research'
import type { Prospect } from '@/db/schema'

const TODAY = '2026-12-11'
let n = 0
const ev = (p: Partial<EvidenceItem>): EvidenceItem => ({ id: `e${n++}`, category: 'freelance', scope: 'local', title: 'Request', url: 'https://example.com/1', addedOn: TODAY, ...p })
const sum = (items: EvidenceItem[], reach: 'local' | 'international' | 'both' = 'both') => summariseEvidence({ reach, items, today: TODAY, countryName: 'South Africa' })
const lead = (stage: Prospect['stage'], p: Partial<Prospect> = {}): Prospect => ({ id: `p${n++}`, name: 'Salon', stage, updatedOn: TODAY, ...p })

describe('evidence classification and confidence', () => {
  it('is insufficient with no evidence, and never invents any', () => {
    const s = sum([])
    expect(s.confidence).toBeNull()
    expect(s.value).toBeNull()
    expect(s.entries).toEqual([])
  })

  it('treats employment and market signals as indirect: limited at most', () => {
    const s = sum([ev({ category: 'employment', url: 'https://a.com/x' }), ev({ category: 'market', url: 'https://b.com/y' }), ev({ category: 'employment', url: 'https://c.com/z' })])
    expect(s.confidence).toBe('limited')
    expect(s.limitations.join(' ')).toMatch(/inferred, not shown/)
  })

  it('needs two independent websites with direct evidence for strong', () => {
    expect(sum([ev({ url: 'https://upwork.com/a' })]).confidence).toBe('moderate')
    // Same site repeated does not inflate confidence.
    expect(sum([ev({ url: 'https://www.upwork.com/a' }), ev({ url: 'https://upwork.com/b' }), ev({ url: 'https://upwork.com/c' })]).confidence).toBe('moderate')
    const strong = sum([ev({ url: 'https://upwork.com/a' }), ev({ category: 'small-business', url: 'https://maps.google.com/x' })])
    expect(strong.confidence).toBe('strong')
    expect(strong.sources.freelance).toBe(1)
  })

  it('keeps local and remote apart, and says when local evidence is missing', () => {
    const s = sum([ev({ scope: 'remote', url: 'https://a.com' }), ev({ scope: 'remote', category: 'small-business', url: 'https://b.com' })], 'local')
    expect(s.remote).toBe('strong')
    expect(s.local).toBeNull()
    expect(s.confidence).toBeNull() // remote demand is not presented as local demand
    expect(s.limitations.join(' ')).toMatch(/No local evidence for South Africa/)
    expect(sum([ev({ scope: 'remote', url: 'https://a.com' })], 'both').confidence).toBe('moderate')
  })

  it('shows but does not count outdated items, and labels advertised prices', () => {
    const s = sum([ev({ sourceDate: '2026-01-01', advertisedPrice: 'R1 500' })])
    expect(s.entries[0]!.outdated).toBe(true)
    expect(s.confidence).toBeNull()
    expect(s.limitations.join(' ')).toMatch(/not confirmed payments/)
  })

  it('turns job adverts into employment evidence only', () => {
    const a = assessDemand({ country: 'ZA', retrievedAt: `${TODAY}T08:00:00Z`, results: [{ source: 'adzuna', scope: 'local', query: 'excel', status: 'ok', count: 300, windowDays: 30, searchUrl: 'https://www.adzuna.co.za/search?q=excel', samples: [] }] }, 'both', new Date(`${TODAY}T10:00:00Z`))
    const s = summariseEvidence({ reach: 'both', research: a, today: TODAY, countryName: 'South Africa' })
    expect(s.entries.map((e) => e.category)).toEqual(['employment'])
    expect(s.confidence).toBe('limited')
    const none = assessDemand({ country: 'ZA', retrievedAt: `${TODAY}T08:00:00Z`, results: [{ source: 'adzuna', scope: 'local', query: 'excel', status: 'ok', count: 0, windowDays: 30, searchUrl: 'https://www.adzuna.co.za/search?q=excel', samples: [] }] }, 'both', new Date(`${TODAY}T10:00:00Z`))
    const empty = summariseEvidence({ reach: 'both', research: none, today: TODAY, countryName: 'South Africa' })
    expect(empty.checkedNothingFound).toBe(true)
    expect(empty.value).toBe(0.1)
  })

  it('requires an https link to the original source, and ignores invalid stored data', () => {
    expect(evidenceItemSchema.safeParse(ev({ url: 'http://x.com' })).success).toBe(false)
    expect(evidenceItemSchema.safeParse(ev({ url: 'not a link' })).success).toBe(false)
    expect(evidenceItemSchema.safeParse(ev({})).success).toBe(true)
    expect(parseEvidence([{ bad: true }])).toEqual([])
  })
})

describe('validate the demand', () => {
  const reached = (items: EvidenceItem[], prospects: Prospect[] = [], revenue = 0) => validationSteps(items, prospects, revenue).filter((s) => s.reached).map((s) => s.key)

  it('competitors existing or job adverts do not validate demand', () => {
    expect(reached([ev({ category: 'employment' })])).toEqual([])
    expect(reached([ev({ category: 'small-business' })])).toEqual(['problem'])
  })

  it('separates a problem, searching, willingness to pay and confirmed sales', () => {
    expect(reached([ev({})])).toEqual(['problem', 'searching'])
    expect(reached([ev({ advertisedPrice: 'R800' })])).toEqual(['problem', 'searching', 'paying'])
    expect(reached([], [lead('interested')])).toEqual(['problem', 'searching'])
    expect(reached([], [lead('proposal')])).toEqual(['problem', 'searching', 'paying'])
    expect(reached([], [lead('won')])).toEqual(['problem', 'searching', 'paying', 'sales'])
    expect(reached([], [], 50_000)).toEqual(['sales'])
  })

  it('tracker counts contacts, responses, interest, quotes and payments separately', () => {
    const v = validationCounts([lead('identified'), lead('identified', { contactedOn: TODAY }), lead('contacted', { response: 'Not now' }), lead('interested'), lead('proposal'), lead('won'), lead('lost')])
    expect(v).toEqual({ leads: 7, contacted: 5, responded: 4, interested: 3, quoteRequested: 2, paying: 1 })
  })
})

describe('journey to a first paying customer', () => {
  it('follows only what the user has done', () => {
    expect(journeyStage({ tracked: false, evidence: 0 })).toBe(0)
    expect(journeyStage({ tracked: false, evidence: 2 })).toBe(1)
    expect(journeyStage({ tracked: true, evidence: 0 })).toBe(1)
    expect(journeyStage({ tracked: true, evidence: 1 })).toBe(2)
    expect(journeyStage({ tracked: true, evidence: 0, prospects: [lead('contacted')] })).toBe(2)
    expect(journeyStage({ tracked: true, evidence: 0, prospects: [lead('proposal')] })).toBe(3)
    expect(journeyStage({ tracked: true, evidence: 0, revenueCents: 50_000 })).toBe(4)
    expect(journeyStage({ tracked: true, evidence: 0, revenueCents: 50_000, repeatCustomers: 1 })).toBe(5)
  })
})

describe('offers', () => {
  it('every opportunity says what the customer receives, a starter package and a recurring version', () => {
    for (const c of OPPORTUNITY_CATALOG) {
      const o = OFFERS[c.key]
      expect(o, c.key).toBeDefined()
      expect(o!.deliverable.length, c.key).toBeGreaterThan(30)
      expect(o!.starterPackage.length, c.key).toBeGreaterThan(15)
      expect(o!.recurring.length, c.key).toBeGreaterThan(10)
      expect(o!.access >= 1 && o!.access <= 5, c.key).toBe(true)
    }
    expect(Object.keys(OFFERS).length).toBe(OPPORTUNITY_CATALOG.length)
  })
})
