import type { Prospect, ProspectStage } from '@/db/schema'
import type { PlaybookKey } from './opportunityCatalog'

/**
 * First-customer playbooks. Each one is adapted to who the buyer is and how you reach them, and
 * every step is a research suggestion: Ledgerline never invents leads, contact details or demand.
 * The only leads it shows are the ones the user records (prospects).
 */

export interface AcquisitionStep { title: string; points: string[] }
export interface Playbook {
  label: string
  /** Five steps: identify, research, prepare an offer, contact, convert. */
  steps: [AcquisitionStep, AcquisitionStep, AcquisitionStep, AcquisitionStep, AcquisitionStep]
  channels: string[]
  followUp: string
  interested: string
  proposal: string
}

const PROPOSAL = (what: string, price: string) => `Proposal for [Customer name]

The problem: [what you learned in research, in their words].
What I will do: ${what}
Not included: [list anything you will not do].
Timeline: [start date] to [delivery date], with a check-in on [date].
Price: ${price}
Payment: 50% before I start, 50% on delivery. [Payment method / EFT details sent separately]
After delivery: [support period, e.g. 14 days of fixes], then [optional monthly plan].

If this looks right, reply "accepted" and I'll send the deposit invoice.
[Your name] · [Phone]`

export const PLAYBOOKS: Record<PlaybookKey, Playbook> = {
  'local-business': {
    label: 'Local businesses and households',
    steps: [
      { title: 'Identify potential customers', points: [
        'Search Google Maps for one business type in your area and note who visibly has the problem you solve (for example no website, weak photos, a page that rarely posts, or admin they complain about).',
        'Look for signs of a real need: many reviews but no way to book or enquire, out-of-date prices or hours, “not secure” warnings.',
        'A good prospect is busy (reviews, activity) and visibly losing enquiries. Skip businesses that look inactive.',
        'Use only contact details the business publishes itself. Never buy or scrape personal data (POPIA).',
      ] },
      { title: 'Research the customer', points: [
        'Read their reviews and social posts: what do customers praise or complain about?',
        'Write down one specific problem you could fix (for example “no online booking, so clients phone during appointments”).',
        'Note how your service would help in their terms: more bookings, fewer calls, looking trustworthy.',
        'Record this as research notes on the lead below.',
      ] },
      { title: 'Prepare an offer', points: [
        'Define one small, fixed package with a clear price, rather than “anything you need”.',
        'Explain the value in one sentence the owner would say, not technical terms.',
        'Have two examples ready on your phone: past work or realistic samples you built.',
      ] },
      { title: 'Contact the customer', points: [
        'Use the business’s own published email or WhatsApp number, or visit in a quiet hour.',
        'Send the first message (in this guide), personalised with the problem you found.',
        'Follow up once after 4–5 days with the follow-up message. Stop after two follow-ups.',
        'When someone is interested, reply the same day and suggest a 15-minute call or visit.',
      ] },
      { title: 'Convert the customer', points: [
        'After the call, send a one-page proposal with scope, price and payment terms.',
        'Agree in writing what is and isn’t included, then take a deposit before starting.',
        'Deliver on time, show them how it works, then invoice the balance and ask for a referral.',
      ] },
    ],
    channels: ['The business’s published email address', 'The WhatsApp Business number they publish', 'A short in-person visit at a quiet time', 'Referrals from people you know'],
    followUp: `Hi [Owner name], just following up on my message from [day] about [Business name]. I put together a quick example of what [the fix, e.g. an online booking page] could look like: [link]. Happy to show you in 10 minutes whenever suits you. If now isn't the right time, no problem at all.
[Your name]`,
    interested: `Thanks [Owner name], great to hear from you! Could we do a 15-minute call or visit on [day/time] or [day/time]? I'll ask a few questions about [Business name] and show you two examples, and then send you a fixed price in writing. No obligation.`,
    proposal: PROPOSAL('[pages/features or service], set up and tested on your phone, ready for your customers.', 'R[amount] once-off (or R[amount] per month for the plan).'),
  },
  'business-client': {
    label: 'Businesses and teams',
    steps: [
      { title: 'Identify potential customers', points: [
        'Pick one industry or role you understand (for example practices, agencies, logistics firms, startups).',
        'Look for visible signs of the problem: job ads for admin staff, “email us your form” processes, PDF order forms, complaints about slow responses in reviews.',
        'Start with your own network: former colleagues, lecturers, friends who work in small companies.',
        'A good prospect has a repeated manual task, a decision-maker you can reach, and a budget (they pay staff or tools for it now).',
      ] },
      { title: 'Research the customer', points: [
        'Map their current process from what is public (forms, booking flow, ordering) and from a short conversation.',
        'Estimate the cost of the problem: hours per week × people, missed enquiries, errors.',
        'Write down the one workflow you would improve first, and what “done” would look like.',
      ] },
      { title: 'Prepare an offer', points: [
        'Turn the workflow into a small, fixed-scope first project (one automation, one report, one tool).',
        'Prepare a short demo: a recorded walkthrough of something similar you built, or a mock-up using sample data.',
        'Price on the value (hours saved per month) and your effort; keep the first project small enough to finish in 2–4 weeks.',
      ] },
      { title: 'Contact the customer', points: [
        'Contact the decision-maker by email or LinkedIn with the first message in this guide.',
        'Lead with their problem and the estimated time saved, not the technology.',
        'Follow up once after 5 days; offer the demo as a 15-minute call.',
        'When interested, ask 3 questions: who uses it, what tools they use now, what a good result would be.',
      ] },
      { title: 'Convert the customer', points: [
        'Send a proposal with the problem, the deliverable, exclusions, timeline and price.',
        'Agree payment terms (deposit and balance) and who gives you access to which systems.',
        'Deliver, measure the before and after, and propose a monthly support or next-phase agreement.',
      ] },
    ],
    channels: ['Email to the decision-maker', 'LinkedIn message', 'Introductions from your network', 'Local business or startup communities'],
    followUp: `Hi [Name], following up on my note about [process, e.g. your enquiry forms]. I recorded a 2-minute example of how a similar workflow can [result, e.g. log every enquiry and reply automatically]: [link]. If it's useful, I can show how it would work for [Company] in a 15-minute call.
[Your name]`,
    interested: `Thanks [Name]. To make sure I suggest the right thing, could we have a 15-minute call on [day/time]? I'd like to understand who does [task] today, which tools you use and what a good result would look like. I'll then send a fixed-scope proposal.`,
    proposal: PROPOSAL('[the specific workflow/tool], tested with your real data, with a short handover guide for your team.', 'R[amount] fixed price for this first phase.'),
  },
  learner: {
    label: 'Students and individual learners',
    steps: [
      { title: 'Identify potential customers', points: [
        'Decide exactly which modules or topics you can teach well (course codes help).',
        'Where students look for help: university and bootcamp notice boards and groups (check the rules first), tutoring platforms, people you know who are studying.',
        'A good prospect has a specific course, a deadline or test coming up, and is struggling with something you know well.',
      ] },
      { title: 'Research the customer', points: [
        'Ask what they are studying, what they find hard, and when their tests or deadlines are.',
        'Check the course outline or past questions if they share them.',
        'Note their level and goal (pass, distinction, job readiness) on the lead.',
      ] },
      { title: 'Prepare an offer', points: [
        'Offer sessions of a fixed length and price, plus a discounted bundle of 4.',
        'Prepare one short worked example or exercise for the topic they mentioned.',
        'State your rules: you help them learn; you don’t do graded work for them. Agree a cancellation rule.',
      ] },
      { title: 'Contact the customer', points: [
        'Post a short, factual notice where it is allowed, with topics, price and how to book.',
        'Reply to enquiries the same day with two possible session times.',
        'Offer a short first session or a free 15-minute consultation to check fit.',
      ] },
      { title: 'Convert the customer', points: [
        'Confirm topic, time, price and payment (before the session or bundle up front).',
        'After the first session, send a short summary and suggest the next topic.',
        'Ask satisfied students for a review and to tell classmates.',
      ] },
    ],
    channels: ['Tutoring platforms', 'University or bootcamp notice boards (where allowed)', 'Study groups and classmates of current students', 'Your own network'],
    followUp: `Hi [Name], just checking in about [course/topic]. Your [test/deadline] is on [date], so if you'd like to go through [topic] before then I have [day/time] or [day/time] open. Let me know what works.`,
    interested: `Great, happy to help with [topic]! Sessions are [length] for R[price] (or 4 for R[bundle price]). I have [day/time] or [day/time]. Could you send me the part of the course you're stuck on so I can prepare?`,
    proposal: `Session plan for [Name]
Topic: [course/topic]
Sessions: [number] × [length], [online/in person]
Price: R[price] per session, or R[bundle] for 4, paid before each session / up front.
Cancellation: at least [24] hours' notice, otherwise the session is charged.
Note: I help you understand and practise; graded work stays your own.`,
  },
  freelance: {
    label: 'Freelance and contract clients',
    steps: [
      { title: 'Identify potential customers', points: [
        'Choose one niche you can deliver quickly (for example React + Supabase fixes).',
        'Look where clients post small, clear jobs: one freelance platform, developer communities’ job channels, agencies that outsource overflow work.',
        'A good job has a clear scope, a realistic budget and a client with a history of paying.',
      ] },
      { title: 'Research the customer', points: [
        'Read the job carefully and check the client’s history and reviews.',
        'Identify the real problem behind the request and any risks (unclear scope, unrealistic deadline).',
        'Note questions you would need answered before quoting.',
      ] },
      { title: 'Prepare an offer', points: [
        'Create a short profile focused on your niche, with 2–3 relevant projects and live links.',
        'Prepare a reusable proposal that you personalise in the first two lines for each job.',
        'Quote a fixed price for small jobs; start slightly lower until you have reviews, but not below what makes it worth your time.',
      ] },
      { title: 'Contact the customer', points: [
        'Apply to a few well-matched jobs each week rather than many poor ones.',
        'Open with how you would solve their specific problem and a similar thing you built.',
        'Message agencies you know directly with the first message in this guide.',
      ] },
      { title: 'Convert the customer', points: [
        'Confirm scope, milestones and acceptance criteria in writing (on the platform if you use one).',
        'Deliver early, communicate progress, and ask for a review on completion.',
        'Offer follow-up work or a small monthly retainer to good clients.',
      ] },
    ],
    channels: ['One freelance platform', 'Developer community job channels', 'Agencies that outsource overflow work', 'Your professional network'],
    followUp: `Hi [Name], following up on my proposal for [job]. I've had another look and I'd suggest [specific approach or question]. I'm available to start on [date] and could deliver the first milestone by [date].`,
    interested: `Thanks for getting back to me. Before I confirm the price, could you share [access/details needed] and confirm what "done" looks like for [deliverable]? I'll then send a fixed quote with milestones.`,
    proposal: PROPOSAL('[deliverable] with [tests/documentation], delivered in [number] milestones.', 'R[amount] fixed, split across milestones.'),
  },
  product: {
    label: 'Product buyers online',
    steps: [
      { title: 'Identify potential customers', points: [
        'Choose who the product is for in one sentence (for example “solo developers starting a Next.js + Supabase app”).',
        'Find where they gather and ask questions: forums, subreddits, Discord servers, newsletters (follow each community’s rules).',
        'Collect the exact problems they describe; these are your demand signals, not guarantees.',
      ] },
      { title: 'Research the customer', points: [
        'Look at similar products: price, reviews, what buyers complain is missing.',
        'Ask 5–10 people in your audience what they would pay to skip the problem.',
        'Record each conversation as a lead with what you learned.',
      ] },
      { title: 'Prepare an offer', points: [
        'Validate before building much: a landing page with a waitlist, a free version, or pre-orders.',
        'Decide the price, licence and what is included; keep the first version small.',
        'Prepare a live demo and a short video showing the result.',
      ] },
      { title: 'Contact the customer', points: [
        'Share genuinely useful content (a tutorial, a free version) where self-promotion is allowed.',
        'Email your waitlist when the product is ready, with a launch discount and a deadline.',
        'Reply to every question publicly; it builds trust for the next buyers.',
      ] },
      { title: 'Convert the customer', points: [
        'Make buying simple: one page, one price table, automatic delivery.',
        'Ask first buyers for feedback and a testimonial; fix what confuses them.',
        'Track visitors, sign-ups and sales to see which channel works, then do more of it.',
      ] },
    ],
    channels: ['Developer communities (where allowed)', 'Your own posts on LinkedIn or X', 'A free version on GitHub', 'A waitlist or newsletter'],
    followUp: `Hi [Name], thanks again for telling me about [problem] last week. I've built an early version of [product] that [result]. Would you like early access at the launch price of R[price]? Your feedback would shape what I add next.`,
    interested: `Thanks for your interest in [product]! Here's the demo: [link]. The launch price is R[price] until [date], and it includes [what's included]. If you have any questions about whether it fits your project, just reply.`,
    proposal: `[Product] — what you get
For: [who it's for]
Includes: [features], [documentation], [updates for X months]
Licence: [single project / unlimited projects]
Price: R[price] once-off (launch price until [date])
Support: questions answered within [48] hours by email.`,
  },
}

export const PROSPECT_STAGE_LABEL: Record<ProspectStage, string> = {
  identified: 'Identified', researched: 'Researched', contacted: 'Contacted', interested: 'Interested', proposal: 'Asked for a quote', won: 'Paying customer', lost: 'Not now',
}

/**
 * Which of the five playbook steps you are on (0–4), from your furthest lead; 5 once a lead has
 * become a paying customer. Lost leads don't count as progress.
 */
export function acquisitionStep(prospects: readonly Prospect[] = []): number {
  const rank: Record<ProspectStage, number> = { identified: 1, researched: 2, contacted: 3, interested: 4, proposal: 4, won: 5, lost: 0 }
  return prospects.reduce((m, p) => Math.max(m, rank[p.stage]), 0)
}

export function pipeline(prospects: readonly Prospect[] = []) {
  const count = (s: ProspectStage) => prospects.filter((p) => p.stage === s).length
  return { total: prospects.length, open: prospects.filter((p) => p.stage !== 'won' && p.stage !== 'lost').length, won: count('won'), lost: count('lost') }
}

/**
 * The validation tracker's totals, from the user's own leads. Interest, quotation requests and
 * paying customers are counted separately: interest is not a sale.
 */
export function validationCounts(prospects: readonly Prospect[] = []) {
  const at = (...s: ProspectStage[]) => prospects.filter((p) => s.includes(p.stage)).length
  return {
    leads: prospects.length,
    contacted: prospects.filter((p) => p.contactedOn || ['contacted', 'interested', 'proposal', 'won'].includes(p.stage)).length,
    responded: prospects.filter((p) => p.response?.trim() || ['interested', 'proposal', 'won'].includes(p.stage)).length,
    interested: at('interested', 'proposal', 'won'),
    quoteRequested: at('proposal', 'won'),
    paying: at('won'),
  }
}
