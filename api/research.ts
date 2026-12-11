/**
 * GET /api/research?country=ZA&q=excel&q=virtual%20assistant
 *
 * Same-origin Vercel function, so the app's CSP (connect-src 'self') is unchanged. It receives
 * ONLY search phrases from Ledgerline's catalogue and a country code: never skills, income,
 * expenses or anything else about the user. It returns raw evidence; the app does the analysis.
 *
 * Sources (both free):
 * - Adzuna job-search API: current job adverts in the user's country (last 30 days).
 *   Needs ADZUNA_APP_ID and ADZUNA_APP_KEY, held only here, never sent to the browser.
 * - Jobicy public API: international remote adverts, with the regions applicants may live in.
 *   No key. Its terms ask for credit with a link and links to the original adverts (the app
 *   shows both). Responses are cached at the edge for 24 h so it is called rarely.
 *   (Remotive was tried first and dropped: its free feed ignores the search and returns the
 *   same handful of jobs for every query, which would have looked like evidence but wasn't.)
 *
 * Self-contained on purpose (no imports): Vercel bundles every file in /api as its own function.
 */

type Env = Record<string, string | undefined>
type Fetch = typeof fetch

export interface Listing { title: string; company?: string; location?: string; posted?: string; url: string }
export interface SourceResult {
  source: 'adzuna' | 'jobicy'
  scope: 'local' | 'international'
  query: string
  status: 'ok' | 'unavailable' | 'error'
  note?: string
  /** Matching adverts found in the window. 0 when status isn't ok. */
  count: number
  windowDays: number
  /** A page a person can open to see the same search. */
  searchUrl: string
  /** Adzuna: mean advertised annual salary, local currency. Employment pay, not freelance rates. */
  meanSalary?: number
  /** Jobicy: how many matching adverts state each applicant-location requirement. */
  locations?: Record<string, number>
  /** The source returned its maximum page, so the real count is at least `count`. */
  capped?: boolean
  samples: Listing[]
}
export interface ResearchResponse { country: string; retrievedAt: string; results: SourceResult[] }

/** Adzuna's country sites. Only these countries have local listings. */
const ADZUNA_SITE: Record<string, string> = {
  ZA: 'www.adzuna.co.za', GB: 'www.adzuna.co.uk', US: 'www.adzuna.com', AU: 'www.adzuna.com.au', CA: 'www.adzuna.ca',
  IN: 'www.adzuna.in', NZ: 'www.adzuna.co.nz', SG: 'www.adzuna.sg', DE: 'www.adzuna.de', FR: 'www.adzuna.fr',
  NL: 'www.adzuna.nl', IT: 'www.adzuna.it', ES: 'www.adzuna.es', PL: 'www.adzuna.pl', AT: 'www.adzuna.at',
  BE: 'www.adzuna.be', CH: 'www.adzuna.ch', BR: 'www.adzuna.com.br', MX: 'www.adzuna.com.mx',
}
const LOCAL_DAYS = 30
const REMOTE_DAYS = 60
const REMOTE_MAX = 100
const QUERY = /^[a-z0-9][a-z0-9 +#.-]{1,39}$/i

const text = (v: unknown, max = 160) => (typeof v === 'string' ? v.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, max) : undefined)
const httpsUrl = (v: unknown) => (typeof v === 'string' && v.startsWith('https://') ? v.slice(0, 500) : undefined)
const json = (body: unknown, status: number, cacheSeconds: number) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': cacheSeconds ? `public, max-age=0, s-maxage=${cacheSeconds}, stale-while-revalidate=3600` : 'no-store',
    'X-Content-Type-Options': 'nosniff',
  },
})

async function getJson(fetchFn: Fetch, url: string): Promise<unknown> {
  const res = await fetchFn(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw new Error(`responded ${res.status}`)
  return res.json()
}
const failed = (e: unknown) => `Could not reach the source (${e instanceof Error ? e.message : 'unknown error'}).`

async function adzuna(fetchFn: Fetch, env: Env, country: string, query: string): Promise<SourceResult> {
  const site = ADZUNA_SITE[country]
  const base: SourceResult = {
    source: 'adzuna', scope: 'local', query, status: 'unavailable', count: 0, windowDays: LOCAL_DAYS, samples: [],
    searchUrl: `https://${site ?? 'www.adzuna.com'}/search?q=${encodeURIComponent(query)}`,
  }
  if (!site) return { ...base, note: 'No local job-listing source covers this country yet.' }
  if (!env.ADZUNA_APP_ID || !env.ADZUNA_APP_KEY) return { ...base, note: 'The local job-listing source is not configured on this server.' }
  const url = `https://api.adzuna.com/v1/api/jobs/${country.toLowerCase()}/search/1?` + new URLSearchParams({
    app_id: env.ADZUNA_APP_ID, app_key: env.ADZUNA_APP_KEY, what_phrase: query, max_days_old: String(LOCAL_DAYS), results_per_page: '5', 'content-type': 'application/json',
  })
  try {
    const d = (await getJson(fetchFn, url)) as { count?: unknown; mean?: unknown; results?: unknown }
    const rows = Array.isArray(d.results) ? d.results as Record<string, unknown>[] : []
    return {
      ...base, status: 'ok', count: typeof d.count === 'number' ? d.count : 0,
      ...(typeof d.mean === 'number' && d.mean > 0 ? { meanSalary: Math.round(d.mean) } : {}),
      samples: rows.flatMap((r) => {
        const link = httpsUrl(r.redirect_url), title = text(r.title)
        return link && title ? [{
          title, url: link, posted: text(r.created, 30),
          company: text((r.company as { display_name?: unknown } | undefined)?.display_name, 100),
          location: text((r.location as { display_name?: unknown } | undefined)?.display_name, 100),
        }] : []
      }),
    }
  } catch (e) { return { ...base, status: 'error', note: failed(e) } }
}

async function jobicy(fetchFn: Fetch, query: string, now: Date): Promise<SourceResult> {
  const base: SourceResult = {
    source: 'jobicy', scope: 'international', query, status: 'error', count: 0, windowDays: REMOTE_DAYS, samples: [],
    searchUrl: `https://jobicy.com/?s=${encodeURIComponent(query)}`,
  }
  try {
    const d = (await getJson(fetchFn, `https://jobicy.com/api/v2/remote-jobs?${new URLSearchParams({ count: String(REMOTE_MAX), tag: query })}`)) as { jobs?: unknown }
    const all = Array.isArray(d.jobs) ? d.jobs as Record<string, unknown>[] : []
    const since = now.getTime() - REMOTE_DAYS * 86_400_000
    const jobs = all.filter((j) => { const t = Date.parse(String(j.pubDate ?? '')); return Number.isFinite(t) && t >= since })
    const locations: Record<string, number> = {}
    for (const j of jobs) { const l = text(j.jobGeo, 80) || 'Not stated'; locations[l] = (locations[l] ?? 0) + 1 }
    return {
      ...base, status: 'ok', count: jobs.length, locations, ...(all.length >= REMOTE_MAX ? { capped: true } : {}),
      samples: jobs.slice(0, 5).flatMap((j) => {
        const link = httpsUrl(j.url), title = text(j.jobTitle)
        return link && title ? [{ title, url: link, company: text(j.companyName, 100), location: text(j.jobGeo, 80), posted: text(j.pubDate, 30) }] : []
      }),
    }
  } catch (e) { return { ...base, note: failed(e) } }
}

/** Validates the request strictly, so the function can't be used as an open proxy. */
export async function research(url: URL, env: Env, fetchFn: Fetch = fetch, now = new Date()): Promise<Response> {
  const country = url.searchParams.get('country') ?? ''
  const queries = [...new Set(url.searchParams.getAll('q').map((q) => q.trim().toLowerCase()))]
  const unknown = [...url.searchParams.keys()].filter((k) => k !== 'country' && k !== 'q')
  if (!/^[A-Z]{2}$/.test(country) || !queries.length || queries.length > 3 || !queries.every((q) => QUERY.test(q)) || unknown.length) {
    return json({ error: 'Expected country (2 capital letters) and 1–3 short search phrases (q), nothing else.' }, 400, 0)
  }
  const results = (await Promise.all(queries.map((q) => Promise.all([adzuna(fetchFn, env, country, q), jobicy(fetchFn, q, now)])))).flat()
  const body: ResearchResponse = { country, retrievedAt: now.toISOString(), results }
  // Cache good answers for a day; outages only briefly, so a fixed source shows up soon.
  return json(body, 200, results.some((r) => r.status === 'error') ? 300 : 86_400)
}

const env = (): Env => (globalThis as { process?: { env: Env } }).process?.env ?? {}

export function GET(request: Request) {
  return research(new URL(request.url), env())
}
