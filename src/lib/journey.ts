import type { Prospect } from '@/db/schema'

/**
 * Discover → Research → Validate → First customer → Repeat business → Additional income.
 * The stage comes only from what the user has actually done and recorded.
 */
export const JOURNEY = [
  { key: 'discover', title: 'Discover', question: 'What can I offer?', next: 'Choose one specific service that uses skills you already have, and add it to My opportunities.' },
  { key: 'research', title: 'Research', question: 'Is there demand?', next: 'Find real evidence: a freelance request or a business that buys this service, with its link. Check live job adverts too, but they only show employment demand.' },
  { key: 'validate', title: 'Validate', question: 'Who needs it?', next: 'List about 10 potential customers you can reach, contact them with a simple offer, and record every response.' },
  { key: 'first-customer', title: 'First customer', question: 'Will someone pay?', next: 'Someone is interested: send a clear quotation for the starter package, agree the scope and payment, then deliver.' },
  { key: 'repeat', title: 'Repeat business', question: 'Will they come back?', next: 'Ask your customer for feedback and a referral, and offer the monthly version of the service.' },
  { key: 'income', title: 'Additional income', question: 'Can I grow it?', next: 'You have repeat business. Offer the monthly package to more customers and make delivery faster with templates.' },
] as const
export type JourneyKey = (typeof JOURNEY)[number]['key']

export function journeyStage(s: { tracked: boolean; evidence: number; prospects?: readonly Prospect[]; revenueCents?: number; repeatCustomers?: number }): number {
  const prospects = s.prospects ?? []
  if ((s.revenueCents ?? 0) > 0) return (s.repeatCustomers ?? 0) > 0 ? 5 : 4
  if (prospects.some((p) => p.stage === 'interested' || p.stage === 'proposal' || p.stage === 'won')) return 3
  if (s.tracked && (s.evidence > 0 || prospects.length > 0)) return 2
  return s.tracked || s.evidence > 0 ? 1 : 0
}
