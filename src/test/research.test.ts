import { describe, expect, it, vi } from 'vitest'
import { research, type ResearchResponse } from '../../api/research'
import { assessDemand, fetchResearch, researchSchema, researchUrl, ResearchUnavailable, type Research } from '@/lib/research'
import { countryOf, openTo } from '@/lib/countries'
import { DEFAULT_PROFILE, DEMO_PROFILE, OPPORTUNITY_CATALOG, catalogItem, learningPath, picks, recommend, sameSkill, scoreOpportunity, skillMatch, type FinancialContext } from '@/lib/opportunities'
import { summariseEvidence } from '@/lib/evidence'
import { parseProfile } from '@/lib/profile'
import { firsts } from '@/lib/milestones'
import type { IncomeProfile, Opportunity } from '@/db/schema'
import { stamp, tx } from './fixtures'

const NOW = new Date('2026-12-11T10:00:00Z')
const KEYS = { ADZUNA_APP_ID: 'id', ADZUNA_APP_KEY: 'key' }
const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })
const adzunaBody = { count: 142, mean: 312000.4, results: [{ title: '<strong>Excel</strong> Administrator', redirect_url: 'https://www.adzuna.co.za/details/1', created: '2026-12-01T08:00:00Z', company: { display_name: 'Acme' }, location: { display_name: 'Durban' } }, { title: 'Bad link', redirect_url: 'javascript:alert(1)' }] }
const jobicyBody = { jobs: [
  { jobTitle: 'Data VA', url: 'https://jobicy.com/jobs/a', companyName: 'X', jobGeo: 'Anywhere', pubDate: '2026-12-05T00:00:00+00:00' },
  { jobTitle: 'US only', url: 'https://jobicy.com/jobs/b', companyName: 'Y', jobGeo: 'USA', pubDate: '2026-12-06T00:00:00+00:00' },
  { jobTitle: 'EMEA', url: 'https://jobicy.com/jobs/c', companyName: 'Z', jobGeo: 'EMEA', pubDate: '2026-11-20T00:00:00+00:00' },
  { jobTitle: 'Too old', url: 'https://jobicy.com/jobs/d', companyName: 'Z', jobGeo: 'Anywhere', pubDate: '2026-06-01T00:00:00+00:00' },
] }
const upstream = () => vi.fn(async (url: string | URL | Request) => ok(String(url).includes('adzuna') ? adzunaBody : jobicyBody))
const call = (qs: string, env: Record<string, string> = KEYS, f = upstream()) => research(new URL(`https://ledgerline.test/api/research?${qs}`), env, f as unknown as typeof fetch, NOW)

describe('research function (server)', () => {
  it('rejects anything but a country code and 1–3 short phrases, so it is not an open proxy', async () => {
    for (const qs of ['country=ZA', 'q=excel', 'country=za&q=excel', 'country=ZA&q=a&q=b&q=c&q=d', 'country=ZA&q=<script>', `country=ZA&q=${'x'.repeat(50)}`, 'country=ZA&q=excel&income=25000']) {
      expect((await call(qs)).status, qs).toBe(400)
    }
  })

  it('sends upstream only the phrase and country, and keeps the API key server-side', async () => {
    const f = upstream()
    const res = await call('country=ZA&q=excel', KEYS, f)
    const urls = f.mock.calls.map(([u]) => String(u))
    expect(urls).toHaveLength(2)
    expect(urls[0]).toContain('/jobs/za/search/1?')
    expect(urls[0]).toContain('what_phrase=excel')
    expect(urls[1]).toBe('https://jobicy.com/api/v2/remote-jobs?count=100&tag=excel')
    const text = await res.text()
    expect(text).not.toContain('app_key')
    expect(text).not.toContain('"key"')
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=86400')
  })

  it('returns validated evidence: counts, https links only, tags stripped, remote window applied', async () => {
    const body = await (await call('country=ZA&q=excel')).json() as ResearchResponse
    expect(researchSchema.safeParse(body).success).toBe(true)
    const local = body.results.find((r) => r.source === 'adzuna')!
    expect(local).toMatchObject({ status: 'ok', count: 142, meanSalary: 312000, scope: 'local' })
    expect(local.samples).toEqual([expect.objectContaining({ title: 'Excel Administrator', url: 'https://www.adzuna.co.za/details/1' })])
    const remote = body.results.find((r) => r.source === 'jobicy')!
    expect(remote.count).toBe(3) // the June advert is outside the 60-day window
    expect(remote.locations).toEqual({ Anywhere: 1, USA: 1, EMEA: 1 })
    expect(remote.capped).toBeUndefined()
  })

  it('says plainly when the local source is not configured or does not cover the country', async () => {
    const noKeys = await (await call('country=ZA&q=excel', {})).json() as ResearchResponse
    expect(noKeys.results.find((r) => r.source === 'adzuna')).toMatchObject({ status: 'unavailable', count: 0 })
    const kenya = await (await call('country=KE&q=excel')).json() as ResearchResponse
    expect(kenya.results.find((r) => r.source === 'adzuna')!.note).toMatch(/no local job-listing source/i)
  })

  it('reports an upstream failure as an error result and caches it only briefly', async () => {
    const f = vi.fn(async () => { throw new Error('timeout') })
    const res = await call('country=ZA&q=excel', KEYS, f)
    const body = await res.json() as ResearchResponse
    expect(body.results.every((r) => r.status === 'error' && r.count === 0)).toBe(true)
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=300')
  })

  it('accepts every research phrase in the catalogue', async () => {
    for (const c of OPPORTUNITY_CATALOG) {
      expect(c.research.length, c.key).toBeLessThanOrEqual(3)
      if (c.research.length) expect((await call(`country=ZA&${c.research.map((q) => `q=${encodeURIComponent(q)}`).join('&')}`)).status, c.key).toBe(200)
    }
  })
})

describe('research client', () => {
  it('builds a request with nothing but phrases and the country', () => {
    const u = new URL(researchUrl(['excel', 'spreadsheet'], 'ZA'), 'https://x.test')
    expect([...u.searchParams.keys()].sort()).toEqual(['country', 'q', 'q'])
  })

  it('turns failures into honest messages and never accepts an invalid response', async () => {
    const f = (r: Response | Error) => vi.fn(async () => { if (r instanceof Error) throw r; return r }) as unknown as typeof fetch
    await expect(fetchResearch(['excel'], 'ZA', f(new Response('', { status: 404 })))).rejects.toThrow(/not available on this copy/)
    await expect(fetchResearch(['excel'], 'ZA', f(new Response('', { status: 502 })))).rejects.toThrow(/error \(502\)/)
    await expect(fetchResearch(['excel'], 'ZA', f(new Error('offline')))).rejects.toBeInstanceOf(ResearchUnavailable)
    await expect(fetchResearch(['excel'], 'ZA', f(ok({ country: 'ZA', retrievedAt: 'x', results: [] })))).rejects.toThrow(/unexpected response/)
    await expect(fetchResearch(['excel'], 'ZA', f(ok({ country: 'ZA', retrievedAt: NOW.toISOString(), results: [{ source: 'adzuna', scope: 'local', query: 'x', status: 'ok', count: 1, windowDays: 30, searchUrl: 'http://evil.test', samples: [] }] })))).rejects.toThrow(/unexpected/)
  })
})

describe('analysis', () => {
  const r = (local: number | null, remote: Record<string, number> | null, retrievedAt = NOW.toISOString()): Research => ({
    country: 'ZA', retrievedAt,
    results: [
      local === null ? { source: 'adzuna', scope: 'local', query: 'excel', status: 'unavailable', note: 'not configured', count: 0, windowDays: 30, searchUrl: 'https://www.adzuna.co.za/search?q=excel', samples: [] }
        : { source: 'adzuna', scope: 'local', query: 'excel', status: 'ok', count: local, windowDays: 30, searchUrl: 'https://www.adzuna.co.za/search?q=excel', samples: [] },
      remote === null ? { source: 'jobicy', scope: 'international', query: 'excel', status: 'error', note: 'down', count: 0, windowDays: 60, searchUrl: 'https://jobicy.com/?s=excel', samples: [] }
        : { source: 'jobicy', scope: 'international', query: 'excel', status: 'ok', count: Object.values(remote).reduce((a, b) => a + b, 0), locations: remote, windowDays: 60, searchUrl: 'https://jobicy.com/?s=excel', samples: [] },
    ],
  })

  it('grades demand from evidence and only counts remote adverts open to the user’s country', () => {
    const a = assessDemand(r(140, { Worldwide: 10, USA: 40, Africa: 6 }), 'both', NOW)
    expect(a.local).toMatchObject({ level: 'strong', count: 140 })
    expect(a.international).toMatchObject({ level: 'strong', count: 16, total: 56 })
    expect(a.confidence).toBe('high')
    expect(a.observations.join(' ')).toMatch(/16 are open to applicants in South Africa/)
    expect(openTo('Anywhere', countryOf('ZA'))).toBe(true)
  })

  it('separates market attractiveness from what matters for the opportunity’s reach', () => {
    const evidence = r(0, { Worldwide: 30 })
    expect(assessDemand(evidence, 'local', NOW).level).toBe('none')
    expect(assessDemand(evidence, 'international', NOW).level).toBe('strong')
    expect(assessDemand(evidence, 'both', NOW).confidence).toBe('medium')
  })

  it('is exploratory when no source worked, and states why', () => {
    const a = assessDemand(r(null, null), 'both', NOW)
    expect(a).toMatchObject({ exploratory: true, level: null, value: 0, confidence: 'low' })
    expect(a.limitations.join(' ')).toMatch(/not configured/)
    expect(a.limitations.join(' ')).toMatch(/down/)
  })

  it('flags evidence older than 30 days', () => {
    expect(assessDemand(r(50, {}, '2026-10-01T00:00:00Z'), 'local', NOW).stale).toBe(true)
    expect(assessDemand(r(50, {}), 'local', NOW).stale).toBe(false)
  })

  it('matches remote location requirements by whole words', () => {
    const za = countryOf('ZA'), us = countryOf('US')
    expect(openTo('Worldwide', za)).toBe(true)
    expect(openTo('EMEA', za)).toBe(true)
    expect(openTo('USA only', za)).toBe(false)
    expect(openTo('Australia', us)).toBe(false)
    expect(openTo('USA, Canada', us)).toBe(true)
    expect(countryOf('XX').code).toBe('ZA')
  })
})

describe('recommendations use evidence and the skills people actually have', () => {
  const NO_MONEY: FinancialContext = { spareMonthlyCents: null, explanation: '' }
  const admin: IncomeProfile = { ...DEFAULT_PROFILE, skills: [{ name: 'Microsoft Excel', level: 'intermediate', enjoy: true, improve: false }, { name: 'Administration', level: 'advanced', enjoy: false, improve: false }, { name: 'Communication', level: 'intermediate', enjoy: false, improve: false }] }

  it('matches skill names by words, not exact strings', () => {
    expect(sameSkill('Excel', 'Microsoft Excel')).toBe(true)
    expect(sameSkill('HTML', 'HTML and CSS')).toBe(true)
    expect(sameSkill('R', 'React')).toBe(false)
    expect(sameSkill('Java', 'JavaScript')).toBe(false)
    expect(skillMatch(['Excel'], admin).matched).toHaveLength(1)
  })

  it('ranks admin and spreadsheet work first for someone with Excel and admin skills', () => {
    const ranked = recommend(admin, NO_MONEY)
    const top = ranked.map((s) => s.item.key)
    // Acceptance: Excel + administration + communication gets admin and data services, not developer work.
    expect(ranked.slice(0, 5).every((s) => s.item.category === 'Admin and data services')).toBe(true)
    for (const k of ['spreadsheet-systems', 'virtual-assistant']) expect(top.slice(0, 7)).toContain(k)
    expect(top.indexOf('micro-saas')).toBeGreaterThan(10)
    expect(picks(ranked)[0]!.scored.item.category).toBe('Admin and data services')
  })

  it('shows the learning path from what you know to what you need', () => {
    const path = learningPath(catalogItem('reporting-dashboards')!, admin)
    expect(path.have).toEqual(['Excel'])
    expect(path.learn).toContain('Power BI')
    expect(learningPath(catalogItem('spreadsheet-systems')!, admin)).toEqual({ have: [], learn: [] }) // nothing to learn
    const s = scoreOpportunity(catalogItem('reporting-dashboards')!, admin, NO_MONEY)
    expect(s.adjustments.some((a) => a.label.startsWith('Builds on what you know (Excel)'))).toBe(true)
  })

  it('counts job adverts only as limited (indirect) evidence, still above an unverified estimate', () => {
    const item = catalogItem('spreadsheet-systems')!
    const unverified = scoreOpportunity(item, admin, NO_MONEY)
    const demand = (s: typeof unverified) => s.factors.find((f) => f.key === 'demand')!
    expect(demand(unverified).reason).toMatch(/no evidence behind it/)
    const strong = assessDemand({ country: 'ZA', retrievedAt: NOW.toISOString(), results: [{ source: 'adzuna', scope: 'local', query: 'excel', status: 'ok', count: 300, windowDays: 30, searchUrl: 'https://www.adzuna.co.za/search?q=excel', samples: [] }] }, 'both', NOW)
    const summary = summariseEvidence({ reach: 'both', research: strong, today: NOW.toISOString().slice(0, 10), countryName: 'South Africa' })
    expect(summary.confidence).toBe('limited') // 300 job adverts are employment demand, not clients for a service
    const verified = scoreOpportunity(item, admin, NO_MONEY, undefined, summary)
    expect(demand(verified).value).toBe(0.4)
    expect(demand(verified).reason).toMatch(/Limited evidence/)
    expect(verified.score).toBeGreaterThan(unverified.score)
  })

  it('starts new users with an empty profile; older saved profiles without a country stay valid', () => {
    expect(DEFAULT_PROFILE.skills).toEqual([])
    const { country: _c, region: _r, ...old } = DEMO_PROFILE
    expect(parseProfile(old)).toEqual(old)
  })
})

describe('progress firsts', () => {
  const opp = (p: Partial<Opportunity>): Opportunity => ({ id: 'o1', name: 'x', description: '', skills: [], startupCost: '', timeCommitment: '', earningModel: '', difficulty: 'Beginner', firstSteps: [], status: 'in-progress', ...stamp, ...p })
  it('only counts what the user actually did', () => {
    expect(firsts([], [], '2026-12-11').every((f) => !f.done)).toBe(true)
    const o = opp({ status: 'earning', prospects: [{ id: 'p', name: 'Salon', stage: 'contacted', updatedOn: '2026-12-01' }] })
    const pay = (date: string) => tx({ kind: 'income', amountCents: 30_000, date, opportunityId: 'o1', customer: 'Salon' })
    const done = firsts([o], [pay('2026-12-01'), pay('2026-12-05')], '2026-12-11').filter((f) => f.done).map((f) => f.label)
    expect(done).toEqual(['Chose an opportunity to pursue', 'Contacted a potential customer', 'First paying customer', 'First R500 earned', 'First repeat customer', 'A second income stream is earning'])
  })
})
