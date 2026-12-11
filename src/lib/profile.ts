import { useMemo } from 'react'
import { MILESTONE_REVIEWS_KEY, PROFILE_KEY, SAVED_OPPORTUNITIES_KEY, milestoneReviewsSchema, profileSchema, savedOpportunitiesSchema, type IncomeProfile, type MilestoneReviews, type SkillLevel } from '@/db/schema'
import { useSettings } from '@/hooks/data'

/**
 * Kept apart from the opportunity engine so reading the profile doesn't load the whole catalogue,
 * and out of hooks/data so the app shell doesn't load zod.
 */

const skill = (name: string, level: SkillLevel) => ({ name, level, enjoy: false, improve: false })

/** Starting profile. Levels are a cautious first guess: edit them on the Profile tab. */
export const DEFAULT_PROFILE: IncomeProfile = {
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
