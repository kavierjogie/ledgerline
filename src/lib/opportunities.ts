/**
 * Income opportunities for one developer working alongside a full-time job. Prices and revenue
 * are rough South African market ranges (2026) to plan with, not promises. Revenue is money in
 * before costs and tax; profit is what's left after them.
 */

export const SKILLS = [
  'Java', 'C#', 'JavaScript', 'TypeScript', 'React', 'Next.js', 'Python', 'SQL', 'Full-stack development',
  'API integrations', 'Supabase', 'IndexedDB', 'AI application development', 'Business process automation',
  'GitHub and deployment', 'Software prototyping', 'AI development tools',
] as const
export type Skill = (typeof SKILLS)[number]

export type Level = 'Low' | 'Medium' | 'High'

/** 1–5, higher is better for the user. Skill fit is calculated from the user's skills. */
export interface Scores { investment: number; speed: number; profit: number; ease: number; sideFit: number; recurring: number }

export interface CatalogItem {
  key: string
  name: string
  description: string
  problem: string
  customer: string
  skills: Skill[]
  otherSkills: string[]
  firstCustomer: string
  startupCost: string
  pricing: string
  revenue: string
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced'
  time: string
  recurring: Level
  firstStep: string
  scores: Scores
}

export const CRITERIA: { key: keyof Scores | 'skillFit'; label: string; weight: number }[] = [
  { key: 'skillFit', label: 'Uses skills you already have', weight: 2 },
  { key: 'investment', label: 'Low initial investment', weight: 1 },
  { key: 'speed', label: 'Quick to get started', weight: 1.5 },
  { key: 'profit', label: 'Potential profitability', weight: 1.5 },
  { key: 'ease', label: 'Low difficulty', weight: 1 },
  { key: 'sideFit', label: 'Manageable alongside your job', weight: 1.5 },
  { key: 'recurring', label: 'Recurring income potential', weight: 1.5 },
]

export const OPPORTUNITY_CATALOG: CatalogItem[] = [
  {
    key: 'small-business-websites',
    name: 'Websites for small businesses',
    description: 'Fast, mobile-friendly websites for local businesses that rely on a Facebook page or an outdated site.',
    problem: "Customers can't find the business online, or find a site without prices, hours or a way to book or enquire.",
    customer: 'Owner-run businesses: salons, contractors, practices, guesthouses, restaurants.',
    skills: ['React', 'Next.js', 'TypeScript', 'GitHub and deployment'],
    otherSkills: ['Basic design', 'Client communication'],
    firstCustomer: 'Publish two sample sites for realistic local businesses, then offer a fixed price to five businesses you already use.',
    startupCost: 'R0–R1 500: domain and a portfolio site; free hosting tiers cover most client sites',
    pricing: 'R4 000–R12 000 per site (3–6 pages); hosting and domain passed on at cost',
    revenue: 'One site a month ≈ R4 000–R12 000 revenue that month',
    difficulty: 'Beginner', time: '15–30 hours per site', recurring: 'Medium',
    firstStep: 'Build one sample site for a fictional local business and publish it this weekend.',
    scores: { investment: 5, speed: 5, profit: 3, ease: 4, sideFit: 4, recurring: 3 },
  },
  {
    key: 'site-maintenance',
    name: 'Website care plans',
    description: 'A monthly plan covering updates, backups, uptime checks and a few small content changes.',
    problem: 'Sites break, go out of date or get hacked because nobody owns updates, backups and small changes.',
    customer: 'Small businesses with an existing site, starting with your own website clients.',
    skills: ['JavaScript', 'GitHub and deployment'],
    otherSkills: ['Hosting and security basics', 'Reliability'],
    firstCustomer: 'Offer the plan to every website client at handover, then to businesses whose sites show visible problems (expired certificate, broken pages).',
    startupCost: 'R0–R300 a month: monitoring and backup tools (free tiers exist)',
    pricing: 'R500–R1 500 per client per month, with a fixed number of small changes included',
    revenue: 'Five clients at R800 ≈ R4 000 a month, recurring',
    difficulty: 'Beginner', time: '1–3 hours per client per month', recurring: 'High',
    firstStep: "Write a one-page plan: what's included, what costs extra, response times and the monthly price.",
    scores: { investment: 5, speed: 4, profit: 3, ease: 5, sideFit: 5, recurring: 5 },
  },
  {
    key: 'landing-pages',
    name: 'Landing pages for launches and campaigns',
    description: 'Single, fast pages built to turn ad or launch traffic into sign-ups, bookings or sales.',
    problem: "Businesses pay for ads that point to a generic home page, so visitors don't act.",
    customer: 'Coaches, event organisers, small online shops, and marketing freelancers who need a developer.',
    skills: ['React', 'Next.js', 'TypeScript'],
    otherSkills: ['Page structure and copy', 'Analytics basics'],
    firstCustomer: "Partner with one marketing freelancer or small agency that needs a reliable developer for its clients' pages.",
    startupCost: 'R0–R500',
    pricing: 'R2 500–R6 000 per page; R500–R1 500 for changes during a campaign',
    revenue: 'Two pages a month ≈ R5 000–R12 000 revenue',
    difficulty: 'Beginner', time: '6–15 hours per page', recurring: 'Low',
    firstStep: 'Build a reusable landing-page template with a form, analytics and fast load times.',
    scores: { investment: 5, speed: 5, profit: 3, ease: 4, sideFit: 5, recurring: 2 },
  },
  {
    key: 'automation-services',
    name: 'Business process automation',
    description: 'Automate repetitive admin: form-to-spreadsheet flows, invoices, reminders, weekly reports.',
    problem: 'Staff spend hours a week re-typing forms, building invoices, chasing reminders and compiling reports.',
    customer: 'Small teams (5–50 people): accountants, clinics, logistics firms, property managers.',
    skills: ['Python', 'TypeScript', 'API integrations', 'Business process automation', 'SQL'],
    otherSkills: ['Mapping a process', 'Explaining time saved'],
    firstCustomer: 'Offer a free 30-minute process review to businesses in your network and quote one automation with measurable hours saved.',
    startupCost: 'R0–R500 a month: automation-tool and hosting tiers',
    pricing: 'R3 000–R15 000 per automation; optional R500–R2 000 a month to run and maintain it',
    revenue: 'One automation a month plus three maintenance clients ≈ R6 000–R20 000 a month',
    difficulty: 'Intermediate', time: '8–25 hours per automation', recurring: 'Medium',
    firstStep: 'Automate one repetitive task of your own and record the hours it saves each month as your first case study.',
    scores: { investment: 5, speed: 4, profit: 4, ease: 3, sideFit: 4, recurring: 3 },
  },
  {
    key: 'internal-tools',
    name: 'Internal business management tools',
    description: 'Custom web apps for bookings, job cards, stock or client records, replacing spreadsheets and chat groups.',
    problem: 'Businesses run on spreadsheets and WhatsApp groups that break down: lost job cards, double bookings, unclear stock.',
    customer: 'Service businesses with repeatable workflows: workshops, cleaning companies, tutoring centres, small manufacturers.',
    skills: ['React', 'TypeScript', 'Supabase', 'SQL', 'Full-stack development', 'Software prototyping'],
    otherSkills: ['Gathering requirements'],
    firstCustomer: 'Ask businesses you know which spreadsheet they hate most, and show a quick prototype of that workflow.',
    startupCost: 'R0–R1 000: free hosting and database tiers, then passed on to the client',
    pricing: 'R15 000–R60 000 per tool; R1 000–R3 000 a month for hosting, support and small changes',
    revenue: 'One tool a quarter plus support ≈ R6 000–R23 000 a month on average',
    difficulty: 'Intermediate', time: '40–120 hours per project', recurring: 'High',
    firstStep: 'Prototype a simple job-card or booking tracker with React and Supabase to use as a demo.',
    scores: { investment: 4, speed: 3, profit: 5, ease: 3, sideFit: 3, recurring: 4 },
  },
  {
    key: 'ai-integration',
    name: 'AI-powered tools for small businesses',
    description: 'Practical AI features on a business’s own documents: field extraction, summaries, FAQ assistants, drafting.',
    problem: "Businesses want to use AI but don't know how to apply it safely to their own documents and workflows.",
    customer: 'Document-heavy professional services: accounting, law, recruitment, property.',
    skills: ['AI application development', 'Python', 'TypeScript', 'API integrations', 'AI development tools'],
    otherSkills: ['Privacy awareness (POPIA)', 'Explaining limitations honestly'],
    firstCustomer: 'Build a demo on public sample documents (for example, pulling fields from invoices) and show it to three firms in one industry.',
    startupCost: 'R200–R1 000: model API usage for prototypes',
    pricing: 'R8 000–R30 000 per project, API usage passed through; optional R1 000–R3 000 a month support',
    revenue: 'One project every two months ≈ R4 000–R15 000 a month on average',
    difficulty: 'Intermediate', time: '20–60 hours per project', recurring: 'Medium',
    firstStep: 'Pick one industry and build a working demo that solves one document task end to end.',
    scores: { investment: 4, speed: 3, profit: 4, ease: 3, sideFit: 3, recurring: 3 },
  },
  {
    key: 'freelance-dev',
    name: 'Freelance programming and technical support',
    description: 'Scoped contracts: bug fixes, integrations, features or support for teams that need extra capacity.',
    problem: 'Teams need a developer for a defined job without hiring someone full time.',
    customer: 'Agencies, startups and small software teams, locally or remotely.',
    skills: ['JavaScript', 'TypeScript', 'React', 'C#', 'Java', 'Python', 'SQL', 'GitHub and deployment'],
    otherSkills: ['Estimating work'],
    firstCustomer: "Tell your network you're taking small contracts, and set up one focused freelance-platform profile with two portfolio projects.",
    startupCost: 'R0: platforms deduct a fee from earnings (often 10–20%)',
    pricing: 'R350–R650 an hour, or a fixed price per scoped job',
    revenue: 'Eight hours a week at R450 ≈ R15 600 a month, before platform fees and tax',
    difficulty: 'Intermediate', time: '5–15 hours a week', recurring: 'Medium',
    firstStep: 'Write a one-paragraph offer for one niche (for example React and Supabase fixes) and send it to five people.',
    scores: { investment: 5, speed: 4, profit: 4, ease: 3, sideFit: 3, recurring: 3 },
  },
  {
    key: 'digital-products',
    name: 'Reusable software templates',
    description: 'Sell starter kits and templates: auth and database setups, dashboards, booking flows.',
    problem: 'Developers and founders pay to skip days of setup work.',
    customer: 'Developers, indie founders and small agencies.',
    skills: ['Next.js', 'React', 'TypeScript', 'Supabase', 'GitHub and deployment'],
    otherSkills: ['Documentation', 'Marketing'],
    firstCustomer: 'Release a smaller free version publicly; the people who use it are the first buyers of the full version.',
    startupCost: 'R0–R500: storefront platforms charge per sale',
    pricing: 'R300–R1 500 per licence',
    revenue: 'Very uncertain; many templates sell few copies. Ten sales at R600 ≈ R6 000 revenue in total',
    difficulty: 'Intermediate', time: '30–80 hours to build, then updates', recurring: 'Low',
    firstStep: "Extract a starter from something you've already built (for example Next.js + Supabase auth) and document it.",
    scores: { investment: 5, speed: 3, profit: 2, ease: 3, sideFit: 5, recurring: 2 },
  },
  {
    key: 'micro-saas',
    name: 'Small SaaS product',
    description: 'A focused subscription tool that solves one problem for one group of people.',
    problem: 'A specific group has a recurring problem that existing tools solve badly or too expensively.',
    customer: 'A narrow niche you understand, such as tutors, small landlords or salons.',
    skills: ['Full-stack development', 'Next.js', 'Supabase', 'TypeScript', 'Software prototyping'],
    otherSkills: ['Marketing', 'Customer support', 'Payments setup'],
    firstCustomer: 'Talk to ten people in the niche before writing code, and pre-sell to at least one.',
    startupCost: 'R500–R3 000: domain, hosting beyond free tiers, payment provider setup',
    pricing: 'R99–R499 per customer per month',
    revenue: 'Twenty customers at R199 ≈ R3 980 a month; usually takes many months to reach',
    difficulty: 'Advanced', time: '10+ hours a week for several months', recurring: 'High',
    firstStep: 'Interview five people in one niche about the problem before building anything.',
    scores: { investment: 3, speed: 1, profit: 3, ease: 2, sideFit: 2, recurring: 5 },
  },
  {
    key: 'technical-tutoring',
    name: 'Programming tutoring',
    description: 'One-on-one help for students and career changers learning to code.',
    problem: 'Students get stuck on programming coursework and need someone to explain it.',
    customer: 'University and college students, bootcamp learners.',
    skills: ['Java', 'C#', 'Python', 'JavaScript', 'SQL'],
    otherSkills: ['Teaching', 'Patience'],
    firstCustomer: 'Advertise in university and bootcamp groups, with a reduced-rate first session.',
    startupCost: 'R0',
    pricing: 'R250–R450 an hour',
    revenue: 'Four hours a week at R300 ≈ R5 200 a month',
    difficulty: 'Beginner', time: '2–6 scheduled hours a week', recurring: 'Medium',
    firstStep: 'List the modules you can teach confidently, and set an hourly rate and cancellation policy.',
    scores: { investment: 5, speed: 5, profit: 2, ease: 5, sideFit: 4, recurring: 3 },
  },
]

export const catalogItem = (key?: string) => OPPORTUNITY_CATALOG.find((c) => c.key === key)

export interface Ranked {
  item: CatalogItem
  /** 0–100 */
  score: number
  skillFit: number
  matched: Skill[]
  missing: Skill[]
}

/** Skill fit 1–5: 1 + 4 × (share of the required skills you have). */
export function skillFit(required: readonly Skill[], have: readonly Skill[]) {
  const matched = required.filter((s) => have.includes(s))
  return { fit: required.length ? 1 + (4 * matched.length) / required.length : 5, matched, missing: required.filter((s) => !have.includes(s)) }
}

/** Weighted average of the criteria, as a score out of 100. Highest first. */
export function rankOpportunities(have: readonly Skill[], catalog: readonly CatalogItem[] = OPPORTUNITY_CATALOG): Ranked[] {
  const max = CRITERIA.reduce((s, c) => s + c.weight * 5, 0)
  return catalog
    .map((item) => {
      const { fit, matched, missing } = skillFit(item.skills, have)
      const total = CRITERIA.reduce((s, c) => s + c.weight * (c.key === 'skillFit' ? fit : item.scores[c.key]), 0)
      return { item, score: Math.round((total / max) * 100), skillFit: fit, matched, missing }
    })
    .sort((a, b) => b.score - a.score)
}
