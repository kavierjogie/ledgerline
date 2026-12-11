import { useMemo } from 'react'
import { MILESTONE_REVIEWS_KEY, PROFILE_KEY, SAVED_OPPORTUNITIES_KEY, milestoneReviewsSchema, profileSchema, savedOpportunitiesSchema, type IncomeProfile, type MilestoneReviews, type SkillLevel } from '@/db/schema'
import { useSettings } from '@/hooks/data'
import { setSetting } from '@/db/repo'
import { DEFAULT_COUNTRY, countryOf } from './countries'
import { evidenceKey, parseEvidence, summariseEvidence, type EvidenceItem, type EvidenceSummary } from './evidence'
import { today } from './dates'
import { assessDemand, fetchResearch, researchKey, researchSchema, type DemandAssessment, type Reach, type Research } from './research'

/**
 * Kept apart from the opportunity engine so reading the profile doesn't load the whole catalogue,
 * and out of hooks/data so the app shell doesn't load zod.
 */

const skill = (name: string, level: SkillLevel) => ({ name, level, enjoy: false, improve: false })

/** A new user's starting point: nothing assumed. Discover asks for skills and country first. */
export const DEFAULT_PROFILE: IncomeProfile = {
  skills: [], experience: [], certifications: [], projects: [], services: [], avoid: [],
  hoursPerWeek: 5, workModes: [], startupBudgetCents: 50_000, country: 'ZA',
}

/** Sample profile (a software developer) used by demo mode and tests. Never applied to real data. */
export const DEMO_PROFILE: IncomeProfile = {
  skills: [
    skill('HTML and CSS', 'advanced'), skill('JavaScript', 'intermediate'), skill('TypeScript', 'intermediate'),
    skill('React', 'intermediate'), skill('Next.js', 'intermediate'), skill('Full-stack web development', 'intermediate'),
    skill('API integrations', 'intermediate'), skill('AI application development and integrations', 'intermediate'),
    skill('Supabase', 'intermediate'), skill('SQL', 'intermediate'), skill('Python', 'intermediate'), skill('Java', 'intermediate'),
    skill('C#', 'intermediate'), skill('.NET', 'beginner'), skill('Git and GitHub', 'intermediate'), skill('Power BI', 'beginner'),
    skill('R', 'beginner'), skill('Statistics', 'intermediate'),
  ],
  experience: [
    'BSc in Computer Science and Statistics',
    'Honours in Computer Science and Information Systems',
    "Developing software skills through CAPACITI's Demand Academy",
    'Built and deployed independent web applications',
    'Hackathons and collaborative development',
    'Integrated AI APIs into applications',
    'Databases and application architecture',
  ],
  certifications: [],
  projects: [
    { name: 'WatchTrack', description: 'Privacy-first entertainment tracking web app' },
    { name: 'SafeArrival', description: 'Tourism safety and transport solution' },
    { name: 'Smart Pantry', description: 'AI-powered food assistant' },
    { name: 'Ledgerline', description: 'Offline-first personal finance web app' },
    { name: 'Fanout', description: 'AI-powered application' },
  ],
  services: ['Websites', 'Web applications', 'Automation', 'AI integrations'],
  avoid: [],
  hoursPerWeek: 8,
  workModes: ['remote', 'freelance', 'local', 'online'],
  startupBudgetCents: 100_000,
  country: 'ZA',
  region: 'Cape Town',
}

/** Settings values are untrusted (they come from backups too): fall back to the default if invalid. */
export function parseProfile(v: unknown): IncomeProfile {
  const r = profileSchema.safeParse(v)
  return r.success ? r.data : DEFAULT_PROFILE
}

/** The income profile that drives opportunity recommendations. Default until the user edits it. */
export function useProfile(): IncomeProfile {
  const v = useSettings()?.[PROFILE_KEY]
  return useMemo(() => parseProfile(v), [v])
}

const NONE: string[] = []
const NO_REVIEWS: MilestoneReviews = {}

/** Catalogue keys saved for later in Discover. */
export function useSavedOpportunities(): string[] {
  const v = useSettings()?.[SAVED_OPPORTUNITIES_KEY]
  return useMemo(() => { const r = savedOpportunitiesSchema.safeParse(v); return r.success ? r.data : NONE }, [v])
}

/** Reflections written when a milestone is completed, keyed by the milestone target in cents. */
export function useMilestoneReviews(): MilestoneReviews {
  const v = useSettings()?.[MILESTONE_REVIEWS_KEY]
  return useMemo(() => { const r = milestoneReviewsSchema.safeParse(v); return r.success ? r.data : NO_REVIEWS }, [v])
}

/** Validates before writing, so an invalid profile never reaches the database. Returns an error message or null. */
export async function saveProfile(p: IncomeProfile): Promise<string | null> {
  const r = profileSchema.safeParse(p)
  if (!r.success) return r.error.issues[0]?.message ?? 'Invalid profile'
  await setSetting(PROFILE_KEY, r.data)
  return null
}

export const profileCountry = (p: IncomeProfile) => p.country ?? DEFAULT_COUNTRY

/** Stored market research for one country, by catalogue key. Invalid stored values are ignored. */
export function useResearch(country: string): Map<string, Research> {
  const settings = useSettings()
  return useMemo(() => {
    const out = new Map<string, Research>()
    const prefix = researchKey('', country)
    for (const [k, v] of Object.entries(settings ?? {})) {
      if (!k.startsWith(prefix)) continue
      const r = researchSchema.safeParse(v)
      if (r.success && r.data.country === country) out.set(k.slice(prefix.length), r.data)
    }
    return out
  }, [settings, country])
}

/** Evidence the user recorded, by catalogue key. Invalid stored values are ignored. */
export function useFoundEvidence(): Map<string, EvidenceItem[]> {
  const settings = useSettings()
  return useMemo(() => {
    const out = new Map<string, EvidenceItem[]>()
    const prefix = evidenceKey('')
    for (const [k, v] of Object.entries(settings ?? {})) if (k.startsWith(prefix)) out.set(k.slice(prefix.length), parseEvidence(v))
    return out
  }, [settings])
}

/** Job-advert assessments plus the classified summary of all evidence, per catalogue item. */
export function useEvidence(country: string, items: readonly { key: string; reach: Reach }[]) {
  const research = useResearch(country)
  const found = useFoundEvidence()
  return useMemo(() => {
    const assessments = new Map<string, DemandAssessment>()
    const summaries = new Map<string, EvidenceSummary>()
    const t = today(), countryName = countryOf(country).name
    for (const i of items) {
      const r = research.get(i.key)
      const a = r ? assessDemand(r, i.reach) : undefined
      if (a) assessments.set(i.key, a)
      const mine = found.get(i.key)
      if (a || mine?.length) summaries.set(i.key, summariseEvidence({ reach: i.reach, research: a, items: mine, today: t, countryName }))
    }
    return { research, assessments, found, summaries }
  }, [research, found, items, country])
}

/** Adds, replaces or removes the user's own evidence for one opportunity. */
export const saveFoundEvidence = (catalogKey: string, items: EvidenceItem[]) => setSetting(evidenceKey(catalogKey), items)

/** Fetches live evidence for one catalogue item and stores it locally. Throws ResearchUnavailable. */
export async function runResearch(item: { key: string; research: readonly string[] }, country: string) {
  const r = await fetchResearch(item.research, country)
  await setSetting(researchKey(item.key, country), r)
  return r
}
