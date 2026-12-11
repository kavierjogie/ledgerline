/**
 * Demand evidence, classified by what it actually proves. Two kinds of input, never generated:
 * - live job adverts fetched by /api/research (always EMPLOYMENT demand), and
 * - items the user records themselves, each with its original link and date.
 *
 * Employment demand and market signals are INDIRECT: they show the skill or the problem matters,
 * not that anyone will pay an independent provider. Only freelance and small-business evidence
 * counts directly towards demand for a service. Confidence counts independent sources (distinct
 * websites), so the same listing site repeated never inflates it.
 */
import { z } from 'zod'
import type { Prospect } from '@/db/schema'
import { isValidISODate, type ISODate } from './dates'
import type { DemandAssessment, Reach } from './research'

export const EVIDENCE_CATEGORIES = ['employment', 'freelance', 'small-business', 'market'] as const
export type EvidenceCategory = (typeof EVIDENCE_CATEGORIES)[number]

export const CATEGORY_INFO: Record<EvidenceCategory, { label: string; examples: string; shows: string; doesNotShow: string; direct: boolean }> = {
  employment: {
    label: 'Employment demand', examples: 'Job adverts, recruitment listings',
    shows: 'Employers are hiring staff with this skill.',
    doesNotShow: 'It does not show that anyone will pay an independent provider for a service. 20 adverts for Excel skills are not 20 businesses wanting their spreadsheets fixed.',
    direct: false,
  },
  freelance: {
    label: 'Freelance demand', examples: 'Freelance projects, client requests, contract listings',
    shows: 'Clients are actively looking for an independent provider to do this work.',
    doesNotShow: 'Posted budgets are what clients offer, not what they paid. A request elsewhere does not mean a business near you needs it.',
    direct: true,
  },
  'small-business': {
    label: 'Small-business demand', examples: 'Providers already selling this service, businesses asking for help or outsourcing the task',
    shows: 'Businesses buy or outsource this kind of work, so buyers exist.',
    doesNotShow: 'Competitors existing does not prove there is room for you, or that a particular business needs it.',
    direct: true,
  },
  market: {
    label: 'Market signals', examples: 'Industry reports, search trends, business surveys',
    shows: 'The underlying problem or trend exists.',
    doesNotShow: 'It does not show that any particular customer will pay you.',
    direct: false,
  },
}

const https = z.string().max(500).refine((s) => { try { return new URL(s).protocol === 'https:' } catch { return false } }, 'Enter the full https:// link to the original source')
const isoDate = z.string().refine(isValidISODate, 'Expected a YYYY-MM-DD date')

/** One piece of evidence the user found. The link is required: no link, no evidence. */
export const evidenceItemSchema = z.object({
  id: z.string().min(1).max(100),
  category: z.enum(EVIDENCE_CATEGORIES),
  /** Local = customers in the user's country; remote = anywhere online. */
  scope: z.enum(['local', 'remote']),
  title: z.string().trim().min(1, 'Describe what you found').max(200),
  url: https,
  /** The date on the listing or report, when it shows one. */
  sourceDate: isoDate.optional(),
  addedOn: isoDate,
  /** Price or budget exactly as advertised. An advertised figure, never a confirmed payment. */
  advertisedPrice: z.string().max(80).optional(),
  note: z.string().max(500).optional(),
})
export type EvidenceItem = z.infer<typeof evidenceItemSchema>
export const evidenceListSchema = z.array(evidenceItemSchema).max(100)

/** Stored in settings per catalogue opportunity, so it works before and after you start pursuing it. */
export const evidenceKey = (catalogKey: string) => `evidence:${catalogKey}`
export const parseEvidence = (v: unknown): EvidenceItem[] => { const r = evidenceListSchema.safeParse(v); return r.success ? r.data : [] }

/** Older than this, a listing is likely filled or gone: shown, but not counted. */
export const OUTDATED_DAYS = 180

export type Confidence = 'strong' | 'moderate' | 'limited'
export const CONFIDENCE_INFO: Record<Confidence | 'insufficient', { label: string; meaning: string }> = {
  strong: { label: 'Strong evidence', meaning: 'Several independent sources directly show customers wanting this service.' },
  moderate: { label: 'Moderate evidence', meaning: 'One independent source directly supports demand; more is needed.' },
  limited: { label: 'Limited evidence', meaning: 'Demand is inferred from indirect evidence (job adverts or market signals) only.' },
  insufficient: { label: 'Insufficient evidence', meaning: 'Nothing found yet supports demand. Treat it as an untested idea.' },
}
const CONF_VALUE: Record<Confidence, number> = { strong: 1, moderate: 0.7, limited: 0.4 }
const CONF_RANK: Record<Confidence, number> = { limited: 1, moderate: 2, strong: 3 }

/** A row the UI can show for any evidence, with where it came from. */
export interface EvidenceEntry {
  category: EvidenceCategory
  scope: 'local' | 'remote'
  title: string
  url: string
  host: string
  date?: string
  origin: 'job-adverts' | 'you'
  advertisedPrice?: string
  outdated: boolean
  id?: string
}

export interface EvidenceSummary {
  entries: EvidenceEntry[]
  /** Independent sources (distinct websites) per category, counting only current entries. */
  sources: Record<EvidenceCategory, number>
  local: Confidence | null
  remote: Confidence | null
  /** For the opportunity's reach. null = insufficient. */
  confidence: Confidence | null
  /** Live job adverts were checked but found nothing relevant, and nothing else was recorded. */
  checkedNothingFound: boolean
  /** 0–1 for the score's demand factor; null = no evidence, fall back to the labelled estimate. */
  value: number | null
  limitations: string[]
}

export const hostOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url } }
const daysBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000

/** Live job adverts become employment entries: one per source that actually found adverts. */
function jobAdEntries(a: DemandAssessment): EvidenceEntry[] {
  const out: EvidenceEntry[] = []
  const date = a.retrievedAt.slice(0, 10)
  const best = (f: DemandAssessment['local']) => f.results.find((r) => r.status === 'ok' && r.query === f.query)
  const l = best(a.local)
  if (l && a.local.count > 0) out.push({ category: 'employment', scope: 'local', title: `${a.local.count} job adverts mention “${a.local.query}” (last ${l.windowDays} days)`, url: l.searchUrl, host: hostOf(l.searchUrl), date, origin: 'job-adverts', outdated: a.stale })
  const r = best(a.international)
  if (r && a.international.count > 0) out.push({ category: 'employment', scope: 'remote', title: `${a.international.count} remote job adverts for “${a.international.query}” are open to applicants in your country`, url: r.searchUrl, host: hostOf(r.searchUrl), date, origin: 'job-adverts', outdated: a.stale })
  return out
}

function confidenceFor(entries: EvidenceEntry[]): Confidence | null {
  const current = entries.filter((e) => !e.outdated)
  const direct = new Set(current.filter((e) => CATEGORY_INFO[e.category].direct).map((e) => e.host)).size
  if (direct >= 2) return 'strong'
  if (direct === 1) return 'moderate'
  return current.length ? 'limited' : null
}

export function summariseEvidence(input: { reach: Reach; research?: DemandAssessment; items?: readonly EvidenceItem[]; today: ISODate; countryName: string }): EvidenceSummary {
  const { reach, research, today, countryName } = input
  const items = input.items ?? []
  const entries: EvidenceEntry[] = [
    ...(research ? jobAdEntries(research) : []),
    ...items.map((i): EvidenceEntry => ({
      id: i.id, category: i.category, scope: i.scope, title: i.title, url: i.url, host: hostOf(i.url), date: i.sourceDate ?? i.addedOn, origin: 'you', advertisedPrice: i.advertisedPrice,
      outdated: daysBetween(i.sourceDate ?? i.addedOn, today) > OUTDATED_DAYS,
    })),
  ]
  const sources = Object.fromEntries(EVIDENCE_CATEGORIES.map((c) => [c, new Set(entries.filter((e) => e.category === c && !e.outdated).map((e) => e.host)).size])) as Record<EvidenceCategory, number>
  const local = confidenceFor(entries.filter((e) => e.scope === 'local'))
  const remote = confidenceFor(entries.filter((e) => e.scope === 'remote'))
  const relevant = [reach !== 'international' ? local : null, reach !== 'local' ? remote : null].filter((c): c is Confidence => c !== null)
  const confidence = relevant.sort((a, b) => CONF_RANK[b] - CONF_RANK[a])[0] ?? null
  const checkedNothingFound = !!research && !entries.length

  const limitations: string[] = []
  const directCount = sources.freelance + sources['small-business']
  if (!directCount) limitations.push('No freelance or small-business evidence yet, so demand for an independent service is inferred, not shown.')
  if (entries.some((e) => e.category === 'employment')) limitations.push(CATEGORY_INFO.employment.doesNotShow)
  if (reach !== 'international' && !local) limitations.push(`No local evidence for ${countryName}. Remote or international evidence does not show demand near you.`)
  if (reach === 'local' && remote) limitations.push('Remote evidence is listed but not counted: this service is mainly sold to customers near you.')
  if (reach === 'international' && local) limitations.push('Local evidence is listed but not counted: this service is mainly sold online.')
  const old = entries.filter((e) => e.outdated).length
  if (old) limitations.push(`${old} item${old === 1 ? ' is' : 's are'} out of date (older than ${OUTDATED_DAYS} days, or job adverts not refreshed for 30 days) and not counted.`)
  if (entries.some((e) => e.advertisedPrice)) limitations.push('Prices and budgets are as advertised. They are not confirmed payments.')
  if (confidence === 'strong' || confidence === 'moderate') limitations.push('Evidence that others buy this does not prove that a specific customer will buy from you. Only your own conversations and sales can show that.')

  return {
    entries, sources, local, remote, confidence, checkedNothingFound, limitations,
    value: confidence ? CONF_VALUE[confidence] : checkedNothingFound ? 0.1 : null,
  }
}

// ── Validate the demand: four different things, never confused ───────────────────────────

export interface ValidationStep { key: 'problem' | 'searching' | 'paying' | 'sales'; label: string; reached: boolean; basis: string }

const INTEREST: Prospect['stage'][] = ['interested', 'proposal', 'won']

/**
 * What has been shown so far, from the user's evidence, their own leads and recorded income.
 * Competitors existing or job adverts never count as validation on their own.
 */
export function validationSteps(items: readonly EvidenceItem[], prospects: readonly Prospect[] = [], revenueCents = 0): ValidationStep[] {
  const n = (c: EvidenceCategory) => items.filter((i) => i.category === c).length
  const interested = prospects.filter((p) => INTEREST.includes(p.stage)).length
  const quotes = prospects.filter((p) => p.stage === 'proposal' || p.stage === 'won').length
  const won = prospects.filter((p) => p.stage === 'won').length
  const budgets = items.filter((i) => i.category === 'freelance' && i.advertisedPrice).length
  const plural = (k: number, w: string) => `${k} ${w}${k === 1 ? '' : 's'}`
  const problem = n('small-business') + n('market') + n('freelance')
  return [
    { key: 'problem', label: 'A problem exists', reached: problem > 0 || interested > 0,
      basis: problem || interested ? [problem ? `${plural(problem, 'evidence item')} you recorded` : '', interested ? `${plural(interested, 'lead')} described the problem` : ''].filter(Boolean).join('; ') : 'Not shown yet. Job adverts alone don’t count here.' },
    { key: 'searching', label: 'Customers are looking for a solution', reached: n('freelance') > 0 || interested > 0,
      basis: n('freelance') || interested ? [n('freelance') ? `${plural(n('freelance'), 'client request')} found` : '', interested ? `${plural(interested, 'lead')} expressed interest` : ''].filter(Boolean).join('; ') : 'Not shown yet. Look for real client requests, or contact potential customers.' },
    { key: 'paying', label: 'Customers are willing to pay', reached: quotes > 0 || budgets > 0,
      basis: quotes || budgets ? [quotes ? `${plural(quotes, 'lead')} asked for a quotation` : '', budgets ? `${plural(budgets, 'request')} with an advertised budget (not a confirmed payment)` : ''].filter(Boolean).join('; ') : 'Not shown yet. A request for a quotation is the first real sign.' },
    { key: 'sales', label: 'Confirmed sales', reached: won > 0 || revenueCents > 0,
      basis: won || revenueCents ? 'You have a paying customer. This is the only proof that counts fully.' : 'None yet.' },
  ]
}
