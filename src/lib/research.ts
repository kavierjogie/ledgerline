/**
 * Research → analyse. Fetches raw market evidence from the same-origin /api/research function and
 * turns it into a demand assessment with stated, testable rules. Nothing here invents evidence:
 * every number shown comes from a source response, and when there is none the opportunity is
 * labelled exploratory.
 *
 * Privacy: the request carries only the catalogue's search phrases and the country code.
 */
import { z } from 'zod'
import { countryOf, openTo } from './countries'

const listing = z.object({
  title: z.string().max(200), url: z.string().max(500).startsWith('https://'),
  company: z.string().max(120).optional(), location: z.string().max(120).optional(), posted: z.string().max(40).optional(),
})
const sourceResult = z.object({
  source: z.enum(['adzuna', 'jobicy']),
  scope: z.enum(['local', 'international']),
  query: z.string().max(60),
  status: z.enum(['ok', 'unavailable', 'error']),
  note: z.string().max(300).optional(),
  count: z.number().int().nonnegative(),
  windowDays: z.number().int().positive().max(365),
  searchUrl: z.string().max(500).startsWith('https://'),
  meanSalary: z.number().nonnegative().optional(),
  locations: z.record(z.string().max(120), z.number().int().nonnegative()).optional(),
  capped: z.boolean().optional(),
  samples: z.array(listing).max(10),
})
/** Validates both the server response and what's stored locally (settings come from backups too). */
export const researchSchema = z.object({
  country: z.string().regex(/^[A-Z]{2}$/),
  retrievedAt: z.string().refine((s) => !Number.isNaN(Date.parse(s))),
  results: z.array(sourceResult).max(12),
})
export type Research = z.infer<typeof researchSchema>
export type SourceResult = Research['results'][number]

export const SOURCES = {
  adzuna: { name: 'Adzuna job search', home: 'https://www.adzuna.com/' },
  jobicy: { name: 'Jobicy remote jobs', home: 'https://jobicy.com/' },
} as const

/** Stored in the settings table, per opportunity and country, so evidence is readable offline. */
export const researchKey = (catalogKey: string, country: string) => `research:${country}:${catalogKey}`

/** The only thing sent: search phrases and a country code. */
export function researchUrl(phrases: readonly string[], country: string) {
  const p = new URLSearchParams({ country })
  for (const q of phrases.slice(0, 3)) p.append('q', q)
  return `/api/research?${p}`
}

export class ResearchUnavailable extends Error {}

export async function fetchResearch(phrases: readonly string[], country: string, fetchFn: typeof fetch = fetch): Promise<Research> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new ResearchUnavailable('You are offline. Market research needs an internet connection; everything else keeps working.')
  let res: Response
  try {
    res = await fetchFn(researchUrl(phrases, country), { signal: AbortSignal.timeout(20_000), headers: { Accept: 'application/json' } })
  } catch {
    throw new ResearchUnavailable('The research service could not be reached. Try again later.')
  }
  if (res.status === 404) throw new ResearchUnavailable('Live research is not available on this copy of Ledgerline (the research service is not deployed here).')
  if (!res.ok) throw new ResearchUnavailable(`The research service returned an error (${res.status}). Try again later.`)
  const parsed = researchSchema.safeParse(await res.json().catch(() => null))
  if (!parsed.success) throw new ResearchUnavailable('The research service sent an unexpected response, so it was not used.')
  return parsed.data
}

// ── Analyse ─────────────────────────────────────────────────────────────────────────────────

export type DemandLevel = 'strong' | 'moderate' | 'limited' | 'none'
export type Confidence = 'high' | 'medium' | 'low'
export type Reach = 'local' | 'international' | 'both'

export interface ScopeFinding {
  scope: 'local' | 'international'
  /** null = no usable source for this scope. */
  level: DemandLevel | null
  /** Local: the largest count across phrases. International: adverts open to applicants in the user's country. */
  count: number
  total: number
  query?: string
  /** The source's page limit was reached, so `total` is a minimum. */
  capped?: boolean
  results: SourceResult[]
}

export interface DemandAssessment {
  /** No usable source for any scope that matters: treat as exploratory. */
  exploratory: boolean
  level: DemandLevel | null
  confidence: Confidence
  /** 0–1, used by the demand factor of the score. */
  value: number
  local: ScopeFinding
  international: ScopeFinding
  observations: string[]
  limitations: string[]
  retrievedAt: string
  stale: boolean
}

// ponytail: fixed thresholds on advert counts; calibrate per country once there's usage data.
const LOCAL_LEVELS: [number, DemandLevel][] = [[100, 'strong'], [25, 'moderate'], [1, 'limited'], [0, 'none']]
const REMOTE_LEVELS: [number, DemandLevel][] = [[15, 'strong'], [5, 'moderate'], [1, 'limited'], [0, 'none']]
const LEVEL_VALUE: Record<DemandLevel, number> = { strong: 1, moderate: 0.7, limited: 0.35, none: 0.1 }
const RANK: Record<DemandLevel, number> = { none: 0, limited: 1, moderate: 2, strong: 3 }
export const STALE_DAYS = 30

const levelFor = (n: number, table: [number, DemandLevel][]) => table.find(([min]) => n >= min)![1]

function scope(scopeName: 'local' | 'international', r: Research): ScopeFinding {
  const results = r.results.filter((x) => x.scope === scopeName)
  const ok = results.filter((x) => x.status === 'ok')
  if (!ok.length) return { scope: scopeName, level: null, count: 0, total: 0, results }
  const country = countryOf(r.country)
  // Phrases can overlap, so take the strongest single phrase rather than adding them up.
  const counted = ok.map((x) => ({
    x, total: x.count,
    n: scopeName === 'local' ? x.count : Object.entries(x.locations ?? {}).reduce((s, [loc, k]) => s + (openTo(loc, country) ? k : 0), 0),
  })).sort((a, b) => b.n - a.n)
  const best = counted[0]!
  return { scope: scopeName, level: levelFor(best.n, scopeName === 'local' ? LOCAL_LEVELS : REMOTE_LEVELS), count: best.n, total: best.total, query: best.x.query, capped: best.x.capped, results }
}

export function assessDemand(r: Research, reach: Reach, now = new Date()): DemandAssessment {
  const country = countryOf(r.country)
  const local = scope('local', r)
  const international = scope('international', r)
  const relevant = [local, international].filter((f) => reach === 'both' || f.scope === reach)
  const usable = relevant.filter((f) => f.level !== null)
  const level = usable.length ? usable.map((f) => f.level!).sort((a, b) => RANK[b] - RANK[a])[0]! : null
  const solid = usable.filter((f) => RANK[f.level!] >= RANK.moderate).length
  const confidence: Confidence = solid >= 2 ? 'high' : solid === 1 ? 'medium' : 'low'
  const ageDays = (now.getTime() - Date.parse(r.retrievedAt)) / 86_400_000

  const observations: string[] = []
  if (local.level !== null) observations.push(local.count
    ? `${cap(local.level)} local demand: ${local.count} job adverts in ${country.name} in the last ${local.results[0]!.windowDays} days mention “${local.query}”.`
    : `No job adverts in ${country.name} in the last ${local.results[0]!.windowDays} days mention ${phrases(local)}.`)
  if (international.level !== null) observations.push(international.total
    ? `${cap(international.level)} international demand: ${international.total}${international.capped ? ' or more' : ''} recent remote adverts match “${international.query}”, of which ${international.count} are open to applicants in ${country.name} or anywhere.`
    : `No current remote adverts mention ${phrases(international)}.`)

  const limitations = [
    'Job adverts show what employers hire for. Freelance clients and small businesses rarely advertise, so real demand for a service can be higher or lower than this suggests.',
    'Counts are adverts that mention the phrase anywhere, not confirmed paying customers.',
  ]
  if (local.results.some((x) => x.meanSalary)) limitations.push('Average advertised salaries are full-time employment pay, not what a side service or freelance job earns.')
  for (const f of relevant) for (const x of f.results) if (x.status !== 'ok') limitations.push(`${SOURCES[x.source].name} (“${x.query}”) was not used: ${x.note ?? 'unavailable'}`)
  if (reach !== 'both') limitations.push(reach === 'local' ? 'This opportunity is mainly local, so international adverts are not counted.' : 'This opportunity is mainly sold online, so local adverts are not counted.')
  if (solid === 1 && relevant.length === 2) limitations.push('Only one of the two sources shows meaningful demand, so confidence is medium.')
  const stale = ageDays > STALE_DAYS
  if (stale) limitations.push(`This evidence is ${Math.floor(ageDays)} days old. Refresh it before relying on it.`)

  return {
    exploratory: level === null, level, confidence: level === null ? 'low' : confidence,
    value: level === null ? 0 : LEVEL_VALUE[level], local, international, observations, limitations, retrievedAt: r.retrievedAt, stale,
  }
}

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1)
const phrases = (f: ScopeFinding) => [...new Set(f.results.map((x) => `“${x.query}”`))].join(' or ')
