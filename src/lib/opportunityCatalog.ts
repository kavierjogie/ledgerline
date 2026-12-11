import type { Activity, ProjectionAssumptions, ServiceType, WorkMode } from '@/db/schema'
import type { Reach } from './research'
import { GENERAL_OPPORTUNITIES } from './opportunityCatalogGeneral'

/**
 * Curated opportunities with complete implementation guides. All prices, volumes and timings are
 * illustrative South African assumptions (2026) for planning, NOT verified market rates and NOT
 * promises. Each item says what needs validating. Nothing here is fetched from the internet.
 */

export const CATEGORIES = ['Admin and data services', 'Creative services', 'Small business websites', 'Business automation', 'Custom software development', 'Digital products', 'Other income'] as const
export type Category = (typeof CATEGORIES)[number]

/** How the money comes in. Used for the Discover filters. */
export const INCOME_MODELS = ['Once-off projects', 'Monthly retainer', 'Hourly or per session', 'Product sales', 'Subscriptions'] as const
export type IncomeModel = (typeof INCOME_MODELS)[number]

/** Which first-customer playbook fits (see lib/acquisition.ts): who the buyer is and how you reach them. */
export type PlaybookKey = 'local-business' | 'business-client' | 'learner' | 'freelance' | 'product'

export interface Stage { title: string; tasks: string[] }
export interface Resource { label: string; url?: string; note: string }

export interface CatalogItem {
  key: string
  name: string
  category: Category
  service: ServiceType
  /** What exactly to do, in one sentence. */
  summary: string
  problem: string
  customer: string
  whyViable: string
  /** Core skills, matched (case-insensitive) against the profile's skill names. */
  skills: string[]
  otherSkills: string[]
  activities: Activity[]
  modes: WorkMode[]
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced'
  startupCostCents: number
  costsNote: string
  weeksToFirstIncome: number
  minHoursPerWeek: number
  /** 1–5, higher is better for you (competition 5 = little competition). Catalogue estimates. */
  ratings: { demand: number; competition: number; income: number; recurring: number; scalability: number }
  tools: string[]
  knowledgeGaps: string[]
  /** Words that identify portfolio projects worth showing for this opportunity. */
  showcase: { keywords: string[]; advice: string }
  stages: Stage[]
  outreach: { context: string; message: string }
  resources: Resource[]
  pricing: string
  /** Default calculator inputs; `customersPerMonth` is the moderate case. */
  defaults: ProjectionAssumptions
  volumeLabel: string
  /** Conservative, moderate, ambitious volumes. */
  volumes: [number, number, number]
  validate: string
  complements: string[]
  incomeModel: IncomeModel
  playbook: PlaybookKey
  /** What usually goes wrong or takes longer than expected. */
  challenges: string[]
  /**
   * Phrases searched in live job adverts as evidence of demand (max 3). Only these and the country
   * code are ever sent for research. Empty = adverts don't measure this (e.g. products).
   */
  research: string[]
  /** Where customers mainly are: in your area, online anywhere, or both. */
  reach: Reach
  /** Skills that make the missing core skills quicker to learn (the learning path). */
  buildsOn: string[]
}

export const R = (rand: number) => rand * 100

const DEVELOPER_OPPORTUNITIES: CatalogItem[] = [
  {
    key: 'small-business-websites',
    name: 'Websites for small local businesses',
    category: 'Small business websites',
    service: 'Websites',
    summary: 'Build fast, mobile-friendly 3–5 page websites for owner-run businesses in your area that only have a Facebook page or an outdated site.',
    problem: "Potential customers search for the business and find nothing useful: no prices, no hours, no way to enquire or book. The owner loses work to competitors who are easier to find.",
    customer: 'Owner-run service businesses: salons, plumbers, electricians, tutors, physios, guesthouses, small restaurants. Owners who are busy and not technical.',
    whyViable: 'Every small business needs to be found online, many still are not, and a simple site is a concrete, easy-to-understand purchase. You can show the result before they pay much, and each site can lead to a monthly care plan.',
    skills: ['HTML and CSS', 'JavaScript', 'React', 'Next.js', 'Git and GitHub'],
    otherSkills: ['Plain-language client communication', 'Basic layout and copywriting', 'Google Business Profile setup'],
    activities: ['Cold outreach', 'Client meetings'],
    modes: ['local', 'freelance', 'remote'],
    difficulty: 'Beginner',
    startupCostCents: R(300),
    costsNote: 'About R300: a domain for your own portfolio site. Client domains and hosting are paid by the client (free hosting tiers cover most small sites).',
    weeksToFirstIncome: 4,
    minHoursPerWeek: 5,
    ratings: { demand: 4, competition: 2, income: 3, recurring: 3, scalability: 2 },
    tools: ['Next.js or Astro', 'Tailwind CSS', 'Vercel or Netlify free tier', 'Google Business Profile', 'A form service (Formspree or your own API route)', 'Google Search Console'],
    knowledgeGaps: ['Basic on-page SEO (titles, descriptions, local keywords)', 'Domain registration and DNS for .co.za domains', 'Writing a simple scope-and-payment agreement'],
    showcase: { keywords: ['web', 'app', 'track', 'tourism'], advice: 'Show the live, deployed sites first. Owners care that it loads fast on a phone and looks professional, not about the stack.' },
    stages: [
      { title: 'Prepare your service', tasks: [
        'Define one package: 3–5 pages, mobile-first, contact form, Google Maps, WhatsApp button, basic SEO, 1 round of changes.',
        'Pick two business types to target first (for example salons and home-repair trades).',
        'Set a starting price (for example R3 000–R4 500) and a 50% deposit / 50% on launch payment rule.',
        'Build two sample sites for realistic (fictional) local businesses and deploy them.',
        'Put up a one-page portfolio site with the samples, your package, price and contact details.',
      ] },
      { title: 'Find potential customers', tasks: [
        'Search Google Maps for your two business types in your suburb and nearby ones.',
        'List 30 businesses with no website, a broken site or only a Facebook page (name, public phone/email, what is missing).',
        'Use only publicly listed business contact details; never scrape or buy personal data (POPIA).',
        'Rank the list: most reviews and no website first (busy, but losing online enquiries).',
      ] },
      { title: 'Approach customers', tasks: [
        'Send the outreach message below to 10 businesses a week by email or the business WhatsApp number they publish.',
        'For the top 5, make a quick homepage mock-up with their name and photos from their public page to show in a follow-up.',
        'Follow up once after 4–5 days; stop after two follow-ups with no reply.',
        'Offer a 15-minute call or visit to show the sample sites on your phone.',
        'Log every contact, reply and outcome in this project’s notes.',
      ] },
      { title: 'Deliver the service', tasks: [
        'Gather content with a short checklist: logo, photos, services and prices, hours, contact details, domain access.',
        'Write a one-page scope: pages, features, what is not included, timeline, price, payment milestones. Get it agreed in writing.',
        'Take the 50% deposit before starting.',
        'Build, test on a real phone and slow connection, and check the form actually delivers.',
        'Deploy on their domain, set up Google Business Profile and Search Console, then take the final payment.',
        'Hand over: logins, a short how-to-request-changes note, and the care-plan offer.',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'Ask for a short testimonial and permission to show the site in your portfolio.',
        'Ask each happy client for one referral; offer a small discount on their care plan for it.',
        'Offer a monthly care plan (updates, backups, small changes) at handover.',
        'After 3 sites, raise your price by 15–25% and drop business types that were hard to sell to.',
      ] },
    ],
    outreach: {
      context: 'Email or the business WhatsApp number they publish. Keep it short and specific to them.',
      message: `Hi [Owner name],

I'm [Your name], a web developer based in [area]. I noticed [Business name] has great reviews on Google, but there's no website to show your services, prices and hours, so people searching on their phones can't easily book or enquire.

I build fast, mobile-friendly websites for local businesses, including a contact form, WhatsApp button and Google Maps listing. Here are two examples: [link 1], [link 2].

A site like this costs R[price] once-off. Would you be open to a 15-minute chat this week so I can show you what it could look like for [Business name]?

Kind regards,
[Your name]
[Phone] | [Portfolio link]`,
    },
    resources: [
      { label: 'Next.js documentation', url: 'https://nextjs.org/docs', note: 'Static export or simple server routes for contact forms.' },
      { label: 'Google Business Profile', url: 'https://www.google.com/business/', note: 'Set this up for clients: it is often worth as much as the site.' },
      { label: 'web.dev: Learn Performance', url: 'https://web.dev/learn/performance', note: 'Make sites fast on mobile data.' },
      { label: 'POPIA (Information Regulator)', url: 'https://inforegulator.org.za/', note: 'Rules for contacting businesses and handling form submissions.' },
      { label: 'Pricing research', note: 'Ask 3 local web designers for a quote for a 5-page site, and check what businesses in your list paid (ask clients). Use the middle of that range.' },
    ],
    pricing: 'R3 000–R4 500 per website (illustrative)',
    defaults: { pricePerCustomerCents: R(3000), customersPerMonth: 2, costPerCustomerCents: R(0), fixedMonthlyCents: R(50), hoursPerCustomer: 20, startupCostCents: R(300) },
    volumeLabel: 'Websites a month',
    volumes: [1, 2, 4],
    validate: 'Validate the price with your first 10 conversations: if nobody objects to the price, it is too low; if everybody does, check the package or the target business type.',
    complements: ['site-maintenance', 'internal-tools', 'automation-services'],
    incomeModel: 'Once-off projects',
    playbook: 'local-business',
    research: ['web developer', 'wordpress developer'],
    reach: 'local',
    buildsOn: ['Graphic design', 'Canva'],
    challenges: [
      "Many owners say yes in person and then go quiet: expect most contacts not to reply.",
      "Collecting content (photos, prices, text) from busy owners is usually the slowest part of the job.",
      "Cheap website builders set low price expectations; you have to show what they get for the difference.",
    ],
  },
  {
    key: 'site-maintenance',
    name: 'Website care plans',
    category: 'Small business websites',
    service: 'Websites',
    summary: 'Sell a fixed monthly plan that keeps small-business websites updated, backed up, monitored and lightly edited.',
    problem: 'Small-business sites break, show old prices or expire because nobody owns them after launch. Owners do not want to think about hosting, renewals or security.',
    customer: 'Your own website clients first, then businesses whose sites show visible problems: expired certificates, broken pages, out-of-date information.',
    whyViable: 'Low effort per client, predictable monthly income, and it grows with every site you build. It turns one-off projects into recurring revenue.',
    skills: ['HTML and CSS', 'JavaScript', 'Git and GitHub'],
    otherSkills: ['Reliability and quick response', 'Hosting, DNS and SSL basics'],
    activities: ['Ongoing support'],
    modes: ['remote', 'freelance', 'local'],
    difficulty: 'Beginner',
    startupCostCents: 0,
    costsNote: 'R0 to start: free uptime monitoring and backup tiers are enough for the first clients.',
    weeksToFirstIncome: 6,
    minHoursPerWeek: 2,
    ratings: { demand: 3, competition: 3, income: 2, recurring: 5, scalability: 3 },
    tools: ['UptimeRobot (free tier)', 'GitHub for versioned backups', 'Vercel/Netlify dashboards', 'A shared change-request form or email address'],
    knowledgeGaps: ['DNS records and SSL renewals', 'Basic WordPress maintenance (many existing sites use it)', 'Writing a service-level description: response times and limits'],
    showcase: { keywords: ['web', 'deploy'], advice: 'Show that you run your own deployed projects reliably: uptime, quick fixes, changelogs.' },
    stages: [
      { title: 'Prepare your service', tasks: [
        'Write a one-page plan: what is included (hosting checks, backups, uptime monitoring, up to 1 hour of small changes), what costs extra, response time.',
        'Set two tiers, for example R450 and R850 a month.',
        'Set up uptime monitoring and a change-request email or form you can manage on your phone.',
        'Prepare a simple monthly report template (uptime, changes made, anything that needs attention).',
      ] },
      { title: 'Find potential customers', tasks: [
        'Start with every website client you have or will have.',
        'List 20 local businesses whose sites have visible problems (no HTTPS, broken links, old dates, not mobile-friendly).',
        'Ask web designers who don’t want maintenance work whether they would refer their clients to you.',
      ] },
      { title: 'Approach customers', tasks: [
        'Offer the plan at the handover of every site you build.',
        'Email businesses on your list with the specific problem you found and how the plan fixes it (message below).',
        'Offer the first month free in exchange for a monthly debit order or recurring invoice from month two.',
      ] },
      { title: 'Deliver the service', tasks: [
        'Get access (hosting, domain registrar, CMS) and store credentials in a password manager, never in chat or email.',
        'Take a full backup before touching anything.',
        'Fix the urgent problems in week one and tell the client what you fixed.',
        'Send the monthly report on the same day each month, with the invoice.',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'Review hours per client each quarter; move heavy users to the higher tier.',
        'Add useful extras: Google Business Profile updates, simple monthly analytics summary.',
        'Aim for 10 clients before adding new services.',
      ] },
    ],
    outreach: {
      context: 'For a business whose site has a visible problem. Name the problem precisely and keep it helpful, not alarming.',
      message: `Hi [Owner name],

I was looking at [Business name]'s website and noticed [specific problem, e.g. the security certificate has expired, so browsers show a "Not secure" warning to visitors].

I look after websites for small businesses for a fixed monthly fee: I keep them working, backed up and up to date, and make small changes when you need them. The first month is free, and I'd fix the issue above in that month.

Would you like me to send the details?

Kind regards,
[Your name]
[Phone]`,
    },
    resources: [
      { label: 'UptimeRobot', url: 'https://uptimerobot.com/', note: 'Free uptime monitoring with alerts.' },
      { label: 'MDN: HTTP and security basics', url: 'https://developer.mozilla.org/en-US/docs/Web/Security', note: 'Know what you are checking for.' },
      { label: 'Pricing research', note: 'Search local web agencies for "website maintenance plan" pricing and position slightly below them while starting.' },
    ],
    pricing: 'R450–R850 per client per month (illustrative)',
    defaults: { pricePerCustomerCents: R(600), customersPerMonth: 5, costPerCustomerCents: R(20), fixedMonthlyCents: R(0), hoursPerCustomer: 1.5, startupCostCents: 0 },
    volumeLabel: 'Clients on a plan',
    volumes: [2, 5, 10],
    validate: 'Needs validation: how many of your site clients accept a plan, and how many hours each really takes per month.',
    complements: ['small-business-websites', 'landing-pages', 'internal-tools'],
    incomeModel: 'Monthly retainer',
    playbook: 'local-business',
    research: ['website maintenance', 'wordpress'],
    reach: 'both',
    buildsOn: [],
    challenges: [
      "Low monthly fees mean you need several clients before it is worth much.",
      "Clients can treat a small plan as unlimited support unless the limits are written down.",
      "Getting access to old hosting and domain accounts can take weeks.",
    ],
  },
  {
    key: 'landing-pages',
    name: 'Landing pages for marketers and launches',
    category: 'Small business websites',
    service: 'Websites',
    summary: 'Be the reliable developer that marketing freelancers, coaches and event organisers call to build fast single-page sites for campaigns.',
    problem: 'People pay for ads that send visitors to a slow, generic page, so few sign up or buy. Marketers often have the strategy but no developer.',
    customer: 'Marketing freelancers and small agencies (repeat work), coaches, course creators, event organisers.',
    whyViable: 'Short, well-defined jobs that fit around a full-time job, and one agency partner can send repeat work without you doing much selling.',
    skills: ['HTML and CSS', 'React', 'Next.js'],
    otherSkills: ['Conversion basics (clear call to action, social proof)', 'Analytics and pixel setup'],
    activities: ['Cold outreach'],
    modes: ['remote', 'freelance', 'online'],
    difficulty: 'Beginner',
    startupCostCents: 0,
    costsNote: 'R0: free hosting tiers; the client pays for their domain.',
    weeksToFirstIncome: 3,
    minHoursPerWeek: 4,
    ratings: { demand: 3, competition: 2, income: 3, recurring: 2, scalability: 2 },
    tools: ['Next.js or Astro', 'Tailwind CSS', 'Vercel', 'Google Analytics / Meta Pixel', 'Form handling (Formspree, Supabase or an API route)'],
    knowledgeGaps: ['Analytics and ad-pixel installation', 'Basic A/B testing', 'Page-speed optimisation (Core Web Vitals)'],
    showcase: { keywords: ['web', 'app'], advice: 'Build one polished landing page template and show its Lighthouse score next to it.' },
    stages: [
      { title: 'Prepare your service', tasks: [
        'Build a reusable landing-page starter: hero, benefits, testimonials, FAQ, form, analytics hooks, 95+ Lighthouse score.',
        'Create two demo pages (for example an event and an online course).',
        'Set a fixed price per page and a price for changes during a campaign.',
        'Write a short brief template for clients: goal, audience, offer, copy, images, deadline.',
      ] },
      { title: 'Find potential customers', tasks: [
        'List 20 marketing freelancers or small agencies on LinkedIn who run ads for small businesses.',
        'List upcoming local events, courses and launches that are promoting with a weak page.',
      ] },
      { title: 'Approach customers', tasks: [
        'Message 5 marketers a week offering to be their on-call developer (message below).',
        'Offer the first page at a reduced rate in exchange for a testimonial.',
        'Reply to every enquiry within 24 hours with the brief template.',
      ] },
      { title: 'Deliver the service', tasks: [
        'Agree the brief, deadline, price and 50% deposit in writing.',
        'Build from your starter, test form submissions and analytics events.',
        'Deliver on a preview link, take one round of changes, publish, then invoice the balance.',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'Ask partner marketers for a monthly retainer for ongoing pages and changes.',
        'Offer care plans for pages that stay live.',
        'Turn your starter into a sellable template (see Digital products).',
      ] },
    ],
    outreach: {
      context: 'To a marketing freelancer or agency on LinkedIn or by email.',
      message: `Hi [Name],

I see you run campaigns for [type of clients]. I'm a developer who builds fast landing pages for campaigns: mobile-first, analytics and pixels set up, usually delivered in 3–5 days.

If you ever need a reliable developer for client pages, I'd be glad to help. Here's an example: [demo link] (it scores [score] on Google's speed test).

Would it be useful if I sent my rates?

Thanks,
[Your name]`,
    },
    resources: [
      { label: 'web.dev: Core Web Vitals', url: 'https://web.dev/articles/vitals', note: 'Speed is what you sell.' },
      { label: 'Astro documentation', url: 'https://docs.astro.build/', note: 'A good fit for very fast static pages.' },
      { label: 'Pricing research', note: 'Ask 3 marketers what they currently pay developers per page.' },
    ],
    pricing: 'R2 500–R5 000 per page (illustrative)',
    defaults: { pricePerCustomerCents: R(2500), customersPerMonth: 2, costPerCustomerCents: 0, fixedMonthlyCents: 0, hoursPerCustomer: 10, startupCostCents: 0 },
    volumeLabel: 'Pages a month',
    volumes: [1, 2, 4],
    validate: 'Needs validation: whether marketers in your network outsource pages and what they pay now.',
    complements: ['site-maintenance', 'digital-products'],
    incomeModel: 'Once-off projects',
    playbook: 'business-client',
    research: ['landing page', 'webflow'],
    reach: 'international',
    buildsOn: ['Graphic design', 'Copywriting'],
    challenges: [
      "Campaign deadlines are short and fixed, which is hard around a full-time job.",
      "Marketers already have developers; you need to be noticeably faster or more reliable.",
      "Work arrives in bursts, so income is uneven from month to month.",
    ],
  },
  {
    key: 'internal-tools',
    name: 'Booking, job-card and admin tools for service businesses',
    category: 'Custom software development',
    service: 'Web applications',
    summary: 'Replace a service business’s spreadsheet or WhatsApp chaos with a small custom web app: bookings, job cards, stock or client records.',
    problem: 'Double bookings, lost job cards and unclear stock because the business runs on spreadsheets and chat groups. Owners waste hours and lose money on mistakes.',
    customer: 'Service businesses with repeatable workflows and 3–30 staff: workshops, cleaning companies, tutoring centres, salons with several stylists, small manufacturers.',
    whyViable: 'Higher project value, the problem is painful and visible, and these tools need ongoing hosting and support, so they create recurring income. Your full-stack and Supabase experience fits directly.',
    skills: ['React', 'TypeScript', 'Supabase', 'SQL', 'Full-stack web development'],
    otherSkills: ['Requirements gathering', 'Data protection (POPIA) basics', 'Estimating and scoping'],
    activities: ['Client meetings', 'Long projects', 'Ongoing support'],
    modes: ['local', 'freelance', 'remote'],
    difficulty: 'Intermediate',
    startupCostCents: 0,
    costsNote: 'R0 to build a demo on free tiers. Production hosting is billed to the client.',
    weeksToFirstIncome: 8,
    minHoursPerWeek: 8,
    ratings: { demand: 4, competition: 4, income: 5, recurring: 4, scalability: 3 },
    tools: ['React + TypeScript', 'Supabase (auth, Postgres, row-level security)', 'Vercel', 'A diagramming tool for workflows', 'GitHub Projects for scope tracking'],
    knowledgeGaps: ['Row-level security and backups in Supabase', 'Fixed-price estimating and change requests', 'Writing a support agreement'],
    showcase: { keywords: ['track', 'pantry', 'ledger', 'finance', 'supabase'], advice: 'Show apps that manage records (tracking, finance, inventory-like data). Demo the workflow, not the code.' },
    stages: [
      { title: 'Prepare your service', tasks: [
        'Build a demo booking or job-card app with React + Supabase: login, create/assign jobs, statuses, simple report.',
        'Write a discovery questionnaire: current process, people involved, pain points, volumes, what "done" looks like.',
        'Define three price bands (small/medium/large tool) plus a monthly hosting-and-support fee.',
        'Draft a scope template with milestones and a change-request rule.',
      ] },
      { title: 'Find potential customers', tasks: [
        'Ask 10 business owners you know: "Which spreadsheet or chat group causes you the most trouble?"',
        'Pick one industry where the answer repeats and focus on it.',
        'List 20 businesses of that type nearby, using public business contact details only.',
      ] },
      { title: 'Approach customers', tasks: [
        'Offer a free 30-minute workflow review (message below).',
        'In the review, map their process and estimate hours lost a week; that number justifies the price.',
        'Send a short proposal within 48 hours: problem, solution, demo screenshot, price, timeline.',
        'Follow up once a week for two weeks.',
      ] },
      { title: 'Deliver the service', tasks: [
        'Agree scope, milestones (for example 30% / 40% / 30%) and what counts as a change request.',
        'Build in short iterations and show progress every week.',
        'Secure it: auth, row-level security, backups, no customer data in logs.',
        'Train the staff, migrate their spreadsheet data, and support the first two weeks closely.',
        'Start the monthly hosting-and-support agreement at handover.',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'Write a case study with the hours saved (with permission).',
        'Offer the same tool, adapted, to other businesses in the same industry.',
        'Once 3 clients use similar tools, consider turning it into a small SaaS product.',
      ] },
    ],
    outreach: {
      context: 'To an owner you know or a business in your chosen industry.',
      message: `Hi [Owner name],

I build simple web tools for [industry] businesses that replace spreadsheets and WhatsApp groups for things like bookings, job cards and client records.

Many owners I speak to lose hours each week to double bookings or chasing information. I'm offering a free 30-minute review of how [Business name] handles [bookings/jobs]: I'll show you where time is lost and what a simple tool could fix, with no obligation.

Would [day] or [day] suit you?

Kind regards,
[Your name]
[Phone] | [Demo link]`,
    },
    resources: [
      { label: 'Supabase documentation', url: 'https://supabase.com/docs', note: 'Auth, row-level security and backups.' },
      { label: 'React documentation', url: 'https://react.dev/', note: 'Reference for building the UI.' },
      { label: 'POPIA (Information Regulator)', url: 'https://inforegulator.org.za/', note: 'You will be handling their customers’ personal information.' },
      { label: 'Pricing research', note: 'Compare with the monthly cost of off-the-shelf booking software for the industry; a custom tool should save more than it costs.' },
    ],
    pricing: 'R12 000–R40 000 per tool, plus R800–R2 000 a month support (illustrative)',
    defaults: { pricePerCustomerCents: R(15000), customersPerMonth: 0.5, costPerCustomerCents: R(500), fixedMonthlyCents: R(0), hoursPerCustomer: 60, startupCostCents: 0 },
    volumeLabel: 'Projects a month (0.5 = one every two months)',
    volumes: [0.25, 0.5, 1],
    validate: 'Needs validation: what businesses in your chosen industry would pay, and how long a typical tool really takes you.',
    complements: ['site-maintenance', 'automation-services', 'micro-saas', 'reporting-dashboards'],
    incomeModel: 'Once-off projects',
    playbook: 'business-client',
    research: ['power apps', 'low code'],
    reach: 'both',
    buildsOn: ['Excel', 'Administration'],
    challenges: [
      "Scope grows easily: agree in writing what is and is not included.",
      "Owners often underestimate how much a custom tool costs compared with a spreadsheet.",
      "You become responsible for support and data safety after launch.",
    ],
  },
  {
    key: 'automation-services',
    name: 'Admin automation for small teams',
    category: 'Business automation',
    service: 'Automation',
    summary: 'Automate one repetitive admin task at a time for small teams: form-to-spreadsheet flows, invoice generation, reminders, weekly reports, connecting their apps through APIs.',
    problem: 'Staff spend hours each week re-typing data between systems, building invoices and chasing reminders. The work is boring, slow and error-prone.',
    customer: 'Teams of 5–50 people: accountants and bookkeepers, clinics, property managers, logistics firms, NGOs.',
    whyViable: 'The value is easy to measure in hours saved, projects are small and fixed-price, and automations need maintenance, which brings recurring income. Python and API integration experience fit directly.',
    skills: ['Python', 'API integrations', 'JavaScript', 'SQL'],
    otherSkills: ['Mapping a business process', 'Explaining time saved in rands'],
    activities: ['Client meetings', 'Cold outreach'],
    modes: ['remote', 'freelance', 'local'],
    difficulty: 'Intermediate',
    startupCostCents: 0,
    costsNote: 'R0: use free tiers of automation tools or your own scripts for demos.',
    weeksToFirstIncome: 5,
    minHoursPerWeek: 5,
    ratings: { demand: 4, competition: 4, income: 4, recurring: 3, scalability: 3 },
    tools: ['Python (requests, pandas)', 'n8n (self-hostable) or Zapier/Make', 'Google Workspace / Microsoft 365 APIs', 'Scheduled jobs (GitHub Actions, cron, Supabase functions)'],
    knowledgeGaps: ['OAuth for Google/Microsoft APIs', 'Error alerts and logging for unattended jobs', 'Documenting automations for non-technical owners'],
    showcase: { keywords: ['ai', 'api', 'fanout', 'pantry'], advice: 'Show before/after: a manual process and the minutes your automation takes instead.' },
    stages: [
      { title: 'Prepare your service', tasks: [
        'Automate one repetitive task of your own and measure the minutes saved each week: your first case study.',
        'Write three example offers: "web form → spreadsheet → email", "monthly invoices from a sheet", "weekly report emailed every Monday".',
        'Set a price per automation and a monthly maintenance fee.',
        'Prepare a one-page process-mapping worksheet (trigger, steps, systems, who, how often, time taken).',
      ] },
      { title: 'Find potential customers', tasks: [
        'List 20 small accounting, property-management or clinic businesses nearby.',
        'Ask people in your network what admin task they hate most at work.',
        'Prioritise teams that already use Google Workspace or Microsoft 365 (easy APIs).',
      ] },
      { title: 'Approach customers', tasks: [
        'Offer a free 30-minute "admin time audit" (message below).',
        'In the audit, find one task over 2 hours a week and quote it with the hours saved per month.',
        'Send a one-page quote within 48 hours.',
      ] },
      { title: 'Deliver the service', tasks: [
        'Confirm the exact steps, inputs and the expected output with an example.',
        'Build it with error alerts and a log, test with real (copied) data, never on live data first.',
        'Run it in parallel with the manual process for a week before switching.',
        'Hand over a one-page "what it does and what to do if it fails" note.',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'Offer a monthly maintenance plan that covers API changes and small tweaks.',
        'Ask what the next most annoying task is: most clients have several.',
        'Publish a short case study with hours saved per month.',
      ] },
    ],
    outreach: {
      context: 'To a practice manager or owner of a small team.',
      message: `Hi [Name],

I help small teams get back hours lost to repetitive admin, for example copying form submissions into spreadsheets, building monthly invoices or compiling weekly reports.

I'm offering a free 30-minute admin time audit for [industry] businesses. If I find a task I can automate, I'll quote a fixed price and show the hours it would save each month. If not, it costs you nothing.

Would you be open to a short call next week?

Regards,
[Your name]`,
    },
    resources: [
      { label: 'n8n documentation', url: 'https://docs.n8n.io/', note: 'Open-source workflow automation you can self-host.' },
      { label: 'Google Workspace APIs', url: 'https://developers.google.com/workspace', note: 'Sheets, Gmail and Drive automation.' },
      { label: 'Microsoft Graph', url: 'https://learn.microsoft.com/graph/overview', note: 'For teams on Microsoft 365.' },
      { label: 'Pricing research', note: 'Price against time saved: if it saves 5 hours a month for staff costing R150/h, it saves R750 a month.' },
    ],
    pricing: 'R3 000–R8 000 per automation, plus R400–R1 000 a month maintenance (illustrative)',
    defaults: { pricePerCustomerCents: R(5000), customersPerMonth: 1, costPerCustomerCents: R(200), fixedMonthlyCents: R(150), hoursPerCustomer: 15, startupCostCents: 0 },
    volumeLabel: 'Automations a month',
    volumes: [0.5, 1, 2],
    validate: 'Needs validation: how much time the target task really takes and whether the owner values that time at your price.',
    complements: ['ai-integration', 'reporting-dashboards', 'internal-tools'],
    incomeModel: 'Once-off projects',
    playbook: 'business-client',
    research: ['automation specialist', 'zapier'],
    reach: 'both',
    buildsOn: ['Excel', 'Administration'],
    challenges: [
      "Businesses rarely describe their process clearly: expect to map it with them first.",
      "Automations break when the apps they connect change; plan for maintenance.",
      "Value is easy to doubt until you show hours saved, so measure the before and after.",
    ],
  },
  {
    key: 'ai-integration',
    name: 'AI assistants for customer support and documents',
    category: 'Business automation',
    service: 'AI integrations',
    summary: 'Build practical AI features for a business’s own content: an FAQ/support assistant trained on their documents, or document processing that extracts fields from invoices and forms.',
    problem: 'Businesses answer the same customer questions all day and process documents by hand. They want to use AI but don’t know how to do it safely with their own data.',
    customer: 'Document-heavy or enquiry-heavy businesses: accountants, recruiters, property agents, guesthouses, training providers.',
    whyViable: 'High interest, few local developers who can deliver it properly, and an ongoing need for hosting, monitoring and updating the assistant. You already integrate AI APIs in your own projects.',
    skills: ['AI application development and integrations', 'API integrations', 'Python', 'TypeScript'],
    otherSkills: ['Explaining AI limitations honestly', 'POPIA and data-handling basics', 'Evaluating answer quality'],
    activities: ['Client meetings', 'Ongoing support'],
    modes: ['remote', 'freelance', 'local'],
    difficulty: 'Intermediate',
    startupCostCents: R(500),
    costsNote: 'About R500 in AI API usage for demos and testing. Production usage is passed on to the client.',
    weeksToFirstIncome: 8,
    minHoursPerWeek: 6,
    ratings: { demand: 4, competition: 3, income: 4, recurring: 4, scalability: 4 },
    tools: ['An LLM API (Claude, OpenAI or similar)', 'Embeddings + vector search (pgvector in Supabase)', 'Next.js for the chat widget', 'Logging and evaluation spreadsheet'],
    knowledgeGaps: ['Retrieval-augmented generation (RAG)', 'Prompt-injection and data-leak risks', 'Measuring answer accuracy with a test set', 'Cost estimation per conversation'],
    showcase: { keywords: ['ai', 'pantry', 'fanout'], advice: 'Smart Pantry and Fanout show you can ship AI features. Build one industry-specific demo on public sample documents.' },
    stages: [
      { title: 'Prepare your service', tasks: [
        'Pick one industry and one use case (for example a guesthouse FAQ assistant, or extracting fields from supplier invoices).',
        'Build a working demo on public or made-up sample documents, with a link you can share.',
        'Create a 20-question test set and record how often the demo answers correctly.',
        'Write a one-page data-handling statement: what data is sent to the AI provider, what is stored, who can see it.',
        'Set a fixed setup price plus a monthly fee that covers usage and monitoring.',
      ] },
      { title: 'Find potential customers', tasks: [
        'List 20 businesses in your chosen industry that get many repetitive enquiries or handle many documents.',
        'Check their websites and public pages for FAQs and repeated questions you could automate.',
      ] },
      { title: 'Approach customers', tasks: [
        'Send the message below with a short screen recording of the demo answering a question from their own public FAQ.',
        'In meetings, be clear about limitations: it can be wrong, it needs a fallback to a human.',
        'Offer a 2-week paid pilot at a reduced price.',
      ] },
      { title: 'Deliver the service', tasks: [
        'Collect their documents and agree what must never be shared with the AI.',
        'Build retrieval over their content, add a "talk to a person" fallback and logging.',
        'Test with their real questions; share the accuracy results before launch.',
        'Launch, monitor costs and answers weekly for the first month.',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'Move pilots to a monthly plan (usage + monitoring + content updates).',
        'Reuse the build for other businesses in the same industry.',
        'Publish the accuracy and time-saved results as a case study.',
      ] },
    ],
    outreach: {
      context: 'To an owner or manager, with a 60-second screen recording attached.',
      message: `Hi [Name],

I noticed [Business name] gets a lot of questions about [topic, e.g. check-in times, pricing, required documents]. I built a small AI assistant that answers questions like these from a business's own information, and hands over to a person when it isn't sure.

Here's a 1-minute recording of it answering questions from your public FAQ: [link].

I'm offering a 2-week pilot for [industry] businesses at a reduced price. Would you like to see it working on your own information?

Kind regards,
[Your name]`,
    },
    resources: [
      { label: 'Anthropic documentation', url: 'https://docs.anthropic.com/', note: 'Building with Claude, including retrieval patterns.' },
      { label: 'Supabase AI and vectors', url: 'https://supabase.com/docs/guides/ai', note: 'pgvector for retrieval in a stack you know.' },
      { label: 'OWASP Top 10 for LLM applications', url: 'https://owasp.org/www-project-top-10-for-large-language-model-applications/', note: 'Prompt injection and data-leak risks.' },
      { label: 'POPIA (Information Regulator)', url: 'https://inforegulator.org.za/', note: 'Personal information sent to third-party AI providers.' },
    ],
    pricing: 'R6 000–R20 000 setup, plus R800–R2 500 a month (illustrative)',
    defaults: { pricePerCustomerCents: R(8000), customersPerMonth: 1, costPerCustomerCents: R(300), fixedMonthlyCents: R(200), hoursPerCustomer: 30, startupCostCents: R(500) },
    volumeLabel: 'Projects a month',
    volumes: [0.5, 1, 2],
    validate: 'Needs validation: whether businesses will pay for this rather than a ready-made chatbot, and real API costs per month.',
    complements: ['automation-services', 'internal-tools'],
    incomeModel: 'Once-off projects',
    playbook: 'business-client',
    research: ['ai engineer', 'chatbot'],
    reach: 'both',
    buildsOn: [],
    challenges: [
      "AI answers can be wrong: you must test carefully and keep a human in the loop.",
      "API usage costs vary with volume, so price usage separately or cap it.",
      "Customer data and POPIA rules limit what you can send to an AI provider.",
    ],
  },
  {
    key: 'reporting-dashboards',
    name: 'Reporting dashboards for small businesses',
    category: 'Custom software development',
    service: 'Data and reporting',
    summary: 'Turn a small business’s sales, stock or service data into a Power BI (or web) dashboard with an automatic monthly report.',
    problem: 'Owners make decisions from gut feel because their numbers are spread across spreadsheets and point-of-sale exports that nobody has time to combine.',
    customer: 'Retailers, restaurants, franchises, clinics and NGOs with data in spreadsheets, accounting software or a POS system.',
    whyViable: 'Combines your Statistics degree with SQL and Power BI, which most web freelancers cannot offer. Dashboards need monthly refreshes and new questions, so they bring repeat work.',
    skills: ['Power BI', 'SQL', 'Statistics', 'Python'],
    otherSkills: ['Asking good business questions', 'Presenting numbers simply'],
    activities: ['Client meetings'],
    modes: ['remote', 'freelance', 'local'],
    difficulty: 'Intermediate',
    startupCostCents: 0,
    costsNote: 'R0: Power BI Desktop is free; sharing online needs a licence the client pays for (or deliver a web dashboard).',
    weeksToFirstIncome: 5,
    minHoursPerWeek: 5,
    ratings: { demand: 4, competition: 3, income: 4, recurring: 4, scalability: 3 },
    tools: ['Power BI Desktop', 'SQL', 'Python (pandas) or R for cleaning', 'Excel/Google Sheets', 'Recharts or similar for web dashboards'],
    knowledgeGaps: ['Power BI data modelling and DAX', 'Power BI sharing and licensing', 'Common accounting/POS export formats'],
    showcase: { keywords: ['ledger', 'finance', 'track', 'data'], advice: 'Ledgerline shows you understand financial data. Add one Power BI dashboard built on a public dataset.' },
    stages: [
      { title: 'Prepare your service', tasks: [
        'Build one sample dashboard on a public retail or restaurant dataset: sales trend, best sellers, margin, seasonality.',
        'Strengthen Power BI basics (data model, measures, refresh) with Microsoft Learn’s free path.',
        'Define a package: one dashboard with up to 6 views + a monthly refresh and one-page summary.',
        'Set a setup price and a monthly refresh fee.',
      ] },
      { title: 'Find potential customers', tasks: [
        'List 20 local businesses with several locations or many products (franchises, restaurants, retailers).',
        'Ask accountants and bookkeepers whether their clients ask for better reporting: they can refer you.',
      ] },
      { title: 'Approach customers', tasks: [
        'Send the message below with a screenshot of your sample dashboard.',
        'In the first meeting, ask which three questions they wish they could answer each month.',
        'Offer to build the first view from a sample of their export before they commit.',
      ] },
      { title: 'Deliver the service', tasks: [
        'Agree the questions, data sources, refresh frequency and who may see the data.',
        'Clean and model the data; document any assumptions (for example how returns are counted).',
        'Build the dashboard and walk them through it in a 30-minute session.',
        'Set up the monthly refresh and send the first one-page summary of what changed.',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'Move every client onto the monthly refresh plan.',
        'Offer forecasting or simple statistical analysis as an add-on.',
        'Partner with an accounting practice that can refer clients.',
      ] },
    ],
    outreach: {
      context: 'To an owner or financial manager, with one dashboard screenshot.',
      message: `Hi [Name],

I build simple reporting dashboards for small businesses that pull sales and stock figures into one place, so you can see what's selling, what's not, and how this month compares to last, without building spreadsheets.

Here's an example built on sample retail data: [screenshot/link]. I have a degree in Computer Science and Statistics, so I also help interpret what the numbers mean.

Could I show you what this would look like with [Business name]'s figures? A sample export is enough to start.

Regards,
[Your name]`,
    },
    resources: [
      { label: 'Microsoft Learn: Power BI', url: 'https://learn.microsoft.com/training/powerplatform/power-bi', note: 'Free official learning paths.' },
      { label: 'Kaggle datasets', url: 'https://www.kaggle.com/datasets', note: 'Public datasets for sample dashboards.' },
      { label: 'Pricing research', note: 'Ask 2–3 accounting practices what clients pay for management reporting.' },
    ],
    pricing: 'R3 500–R8 000 setup, plus R800–R1 500 a month refresh (illustrative)',
    defaults: { pricePerCustomerCents: R(4500), customersPerMonth: 1, costPerCustomerCents: 0, fixedMonthlyCents: 0, hoursPerCustomer: 15, startupCostCents: 0 },
    volumeLabel: 'Dashboards a month',
    volumes: [0.5, 1, 2],
    validate: 'Needs validation: whether owners will share data and pay monthly for refreshes.',
    complements: ['automation-services', 'stats-consulting', 'internal-tools'],
    incomeModel: 'Once-off projects',
    playbook: 'business-client',
    research: ['power bi', 'data analyst'],
    reach: 'both',
    buildsOn: ['Excel', 'Data analysis'],
    challenges: [
      "The data is usually messy and spread over several spreadsheets.",
      "Owners may not know which numbers they need until they see a first draft.",
      "Dashboards only keep their value if the data keeps flowing, so plan the update routine.",
    ],
  },
  {
    key: 'freelance-dev',
    name: 'Remote freelance development contracts',
    category: 'Other income',
    service: 'Contract development',
    summary: 'Take small, clearly scoped remote contracts (bug fixes, features, integrations) in one niche, such as React + Supabase, through your network and one freelance platform.',
    problem: 'Startups and agencies need extra development capacity for defined pieces of work without hiring someone full time.',
    customer: 'Agencies, startups and small software teams, locally or abroad.',
    whyViable: 'No selling to non-technical owners and payment per hour or per task. Competition on global platforms is intense, so a narrow niche and your network matter more than the platform.',
    skills: ['TypeScript', 'React', 'JavaScript', 'Git and GitHub', 'SQL'],
    otherSkills: ['Estimating work', 'Clear written updates', 'Reading unfamiliar codebases'],
    activities: [],
    modes: ['remote', 'online', 'freelance'],
    difficulty: 'Intermediate',
    startupCostCents: 0,
    costsNote: 'R0 up front. Platforms usually deduct a fee from earnings (often 10–20%): included as a cost per contract.',
    weeksToFirstIncome: 6,
    minHoursPerWeek: 8,
    ratings: { demand: 4, competition: 1, income: 4, recurring: 3, scalability: 2 },
    tools: ['GitHub', 'A freelance platform profile (Upwork or similar)', 'LinkedIn', 'Time tracking (Toggl or similar)'],
    knowledgeGaps: ['Writing winning proposals', 'Estimating fixed-price work', 'Invoicing foreign clients and tax on foreign income (SARS)'],
    showcase: { keywords: ['web', 'app', 'ai', 'track'], advice: 'Pin your two strongest repositories with clean READMEs, live demos and tests.' },
    stages: [
      { title: 'Prepare your service', tasks: [
        'Choose a narrow niche (for example "React + Supabase fixes and features").',
        'Polish two GitHub repositories: README with screenshots, live link, setup steps, tests.',
        'Write a one-paragraph offer and set an hourly rate (for example R350–R450 starting).',
        'Check your employment contract for limits on outside work and IP ownership.',
      ] },
      { title: 'Find potential customers', tasks: [
        'Tell your network (classmates, CAPACITI cohort, hackathon teams, LinkedIn) that you take small contracts.',
        'Create one focused platform profile in your niche rather than many generic ones.',
        'Search for small jobs (under 20 hours) that match your niche exactly.',
      ] },
      { title: 'Approach customers', tasks: [
        'Send 5 tailored proposals a week: restate their problem, how you would solve it, a similar thing you built, time estimate.',
        'Reply to messages within a few hours during the first contracts.',
        'Accept a small first job to earn a first review, but don’t work for free.',
      ] },
      { title: 'Deliver the service', tasks: [
        'Confirm the scope and acceptance criteria in writing before starting.',
        'Send short progress updates and raise blockers early.',
        'Deliver with a pull request and clear notes; ask for review and payment release.',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'Ask satisfied clients for a review and for more work.',
        'Raise your rate after 3–5 good reviews.',
        'Turn repeat clients into monthly retainers.',
      ] },
    ],
    outreach: {
      context: 'A message to your network or a short platform proposal.',
      message: `Hi [Name],

I'm taking on a few small development contracts alongside my current work. I focus on React, TypeScript and Supabase: bug fixes, new features and API integrations, usually in jobs of 5–20 hours.

Some recent work: [project 1 link], [project 2 link].

If you or your team ever need extra hands for a well-defined piece of work, I'd be glad to help. I'm happy to quote a fixed price once I've seen the task.

Thanks,
[Your name]`,
    },
    resources: [
      { label: 'Upwork', url: 'https://www.upwork.com/', note: 'Large global marketplace; very competitive, so stay niche.' },
      { label: 'SARS: tax on freelance income', url: 'https://www.sars.gov.za/', note: 'Freelance income is taxable; keep records.' },
      { label: 'GitHub profile README guide', url: 'https://docs.github.com/en/account-and-profile', note: 'Make your profile work as a portfolio.' },
    ],
    pricing: 'R350–R600 an hour, or fixed price per scoped job (illustrative)',
    defaults: { pricePerCustomerCents: R(4000), customersPerMonth: 2, costPerCustomerCents: R(400), fixedMonthlyCents: 0, hoursPerCustomer: 10, startupCostCents: 0 },
    volumeLabel: 'Contracts a month (about 10 h each)',
    volumes: [1, 2, 4],
    validate: 'Needs validation: your real win rate on proposals and the rates clients in your niche accept.',
    complements: ['digital-products', 'technical-tutoring'],
    incomeModel: 'Once-off projects',
    playbook: 'freelance',
    research: ['react developer', 'full stack developer'],
    reach: 'international',
    buildsOn: [],
    challenges: [
      "Platforms are crowded, and the first reviews are the hardest to get.",
      "Fees and currency conversion reduce what you actually receive.",
      "Check your employment contract before taking contracts in a similar field.",
    ],
  },
  {
    key: 'technical-tutoring',
    name: 'Programming tutoring and mentoring',
    category: 'Other income',
    service: 'Tutoring and mentoring',
    summary: 'Tutor university and bootcamp students in the modules you know well (Java, Python, C#, SQL, web development), online or in person.',
    problem: 'Students get stuck on programming coursework and assignments and need someone patient to explain concepts, not do the work for them.',
    customer: 'University and college students in first- and second-year CS/IS modules, bootcamp learners, career changers.',
    whyViable: 'No start-up cost, fast to start, scheduled sessions that fit around a job, and your CS degree is credible. Income per hour is lower, but it starts quickly.',
    skills: ['Java', 'Python', 'C#', 'SQL', 'JavaScript'],
    otherSkills: ['Explaining clearly', 'Patience', 'Academic integrity (help, don’t do the work)'],
    activities: ['Teaching'],
    modes: ['online', 'local', 'remote'],
    difficulty: 'Beginner',
    startupCostCents: 0,
    costsNote: 'R0: a free video-call tool and a shared code editor are enough.',
    weeksToFirstIncome: 2,
    minHoursPerWeek: 2,
    ratings: { demand: 4, competition: 3, income: 2, recurring: 3, scalability: 1 },
    tools: ['Google Meet or Zoom', 'VS Code Live Share or a shared online editor', 'A booking calendar (Google Calendar appointment schedule)', 'A simple invoice/payment link'],
    knowledgeGaps: ['Current university module outlines', 'Session structure and homework that builds independence'],
    showcase: { keywords: [], advice: 'Your degrees and Demand Academy experience matter most. Share one short explainer you wrote or recorded.' },
    stages: [
      { title: 'Prepare your service', tasks: [
        'List the modules and topics you can teach confidently (be honest: intermediate is fine for first-year work).',
        'Set an hourly rate, a 4-session bundle price and a 24-hour cancellation policy.',
        'Write an integrity rule: you explain and review, you don’t write assignments.',
        'Set up a booking calendar and payment-before-session process.',
      ] },
      { title: 'Find potential customers', tasks: [
        'Identify university and college student groups, faculty notice boards and bootcamp communities where tutoring posts are allowed.',
        'Create a profile on one tutoring platform.',
      ] },
      { title: 'Approach customers', tasks: [
        'Post the message below where it is allowed, around assignment and exam periods.',
        'Offer a reduced-rate first session.',
        'Reply quickly: students book whoever answers first.',
      ] },
      { title: 'Deliver the service', tasks: [
        'Start each student with a 10-minute assessment of where they are stuck.',
        'Use their own coursework examples; end each session with a practice task.',
        'Send a short summary after each session.',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'Sell 4- and 8-session bundles before exams.',
        'Run small paid group sessions for exam revision (higher income per hour).',
        'Ask students for referrals and reviews.',
      ] },
    ],
    outreach: {
      context: 'A post for student groups or notice boards (where allowed).',
      message: `Struggling with [Java / Python / SQL / C#]?

I'm a Computer Science and Statistics graduate (with Honours) offering one-on-one programming tutoring for [university/college] students, online or in person.

I'll help you understand the concepts and debug your own code, so you can do the work yourself.

• R[rate] per hour, first session R[reduced rate]
• Evenings and weekends
• Topics: [list]

Message me on [contact] to book.`,
    },
    resources: [
      { label: 'Superprof', url: 'https://www.superprof.co.za/', note: 'A tutoring platform active in South Africa.' },
      { label: 'Google Calendar appointment schedules', url: 'https://support.google.com/calendar/answer/10729749', note: 'Free booking page.' },
      { label: 'Pricing research', note: 'Check rates for programming tutors on tutoring platforms in your city; start in the middle.' },
    ],
    pricing: 'R250–R400 an hour (illustrative)',
    defaults: { pricePerCustomerCents: R(1200), customersPerMonth: 4, costPerCustomerCents: 0, fixedMonthlyCents: 0, hoursPerCustomer: 4.5, startupCostCents: 0 },
    volumeLabel: 'Students a month (4 sessions each)',
    volumes: [2, 4, 6],
    validate: 'Needs validation: demand peaks around assignments and exams and drops in holidays.',
    complements: ['stats-consulting', 'freelance-dev'],
    incomeModel: 'Hourly or per session',
    playbook: 'learner',
    research: ['coding tutor', 'programming instructor'],
    reach: 'both',
    buildsOn: ['Teaching'],
    challenges: [
      "Demand follows the academic calendar: busy before tests and exams, quiet in holidays.",
      "Students cancel at short notice; agree a cancellation rule up front.",
      "You must help students learn, not do graded work for them.",
    ],
  },
  {
    key: 'stats-consulting',
    name: 'Statistical analysis support for research students',
    category: 'Other income',
    service: 'Data and reporting',
    summary: 'Help postgraduate students and small researchers choose, run and explain statistical analyses in R or Python, while they write their own work.',
    problem: 'Honours, Master’s and PhD students often know their field but struggle with statistics, software and interpreting results before deadlines.',
    customer: 'Postgraduate students (health sciences, education, social sciences, commerce), small NGOs and researchers.',
    whyViable: 'Uses your Statistics degree rather than web skills, little competition from developers, and well-defined, deadline-driven projects. It works fully online.',
    skills: ['Statistics', 'R', 'Python'],
    otherSkills: ['Explaining methods simply', 'Academic integrity', 'Research methods'],
    activities: ['Teaching', 'Client meetings'],
    modes: ['online', 'remote', 'freelance'],
    difficulty: 'Intermediate',
    startupCostCents: 0,
    costsNote: 'R0: R and Python are free.',
    weeksToFirstIncome: 3,
    minHoursPerWeek: 3,
    ratings: { demand: 3, competition: 3, income: 3, recurring: 2, scalability: 1 },
    tools: ['R + RStudio (or Python with pandas/statsmodels)', 'Quarto or R Markdown for reproducible reports', 'Video calls for walkthroughs'],
    knowledgeGaps: ['Refresh common methods: regression, ANOVA, chi-square, non-parametric tests', 'Ethics: you advise and run analyses; the student writes and owns their thesis'],
    showcase: { keywords: [], advice: 'Your Statistics degree is the credential. Prepare one anonymised sample analysis report.' },
    stages: [
      { title: 'Prepare your service', tasks: [
        'Refresh the methods most used in postgraduate research and practise them in R.',
        'Write a clear scope: data cleaning, analysis, output tables, a walkthrough session. No writing of their thesis text.',
        'Prepare one sample report on a public dataset.',
        'Set prices per analysis package and per hour for consultations.',
      ] },
      { title: 'Find potential customers', tasks: [
        'Identify postgraduate student groups and research communities at nearby universities where services can be posted.',
        'Ask supervisors or postgraduate offices whether they keep a list of statistical helpers.',
      ] },
      { title: 'Approach customers', tasks: [
        'Post the message below where allowed, especially before submission periods.',
        'Offer a 20-minute free scoping call to look at their research question and data.',
      ] },
      { title: 'Deliver the service', tasks: [
        'Confirm the research question, variables and the analysis plan in writing (their supervisor should agree with it).',
        'Clean data, run analyses reproducibly, and deliver tables plus a plain-language explanation.',
        'Hold a walkthrough session so they can explain the results themselves.',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'Ask for referrals within their research group.',
        'Offer short R/statistics workshops for groups.',
        'Combine with reporting-dashboard work for NGOs.',
      ] },
    ],
    outreach: {
      context: 'A post for postgraduate groups (where allowed) or a message to a postgraduate office.',
      message: `Postgraduate students: need help with the statistics in your research?

I have a degree in Computer Science and Statistics and help students plan and run their analyses in R or Python: choosing the right tests, cleaning data, producing tables, and understanding what the results mean.

You write your own thesis; I make sure your analysis is sound and you can explain it.

Free 20-minute scoping call: [contact].`,
    },
    resources: [
      { label: 'R Project / CRAN', url: 'https://cran.r-project.org/', note: 'R and its packages.' },
      { label: 'Quarto', url: 'https://quarto.org/', note: 'Reproducible reports from R or Python.' },
      { label: 'Pricing research', note: 'Ask postgraduate students what statistical consultants at their university charge.' },
    ],
    pricing: 'R1 500–R4 000 per analysis package (illustrative)',
    defaults: { pricePerCustomerCents: R(2500), customersPerMonth: 1, costPerCustomerCents: 0, fixedMonthlyCents: 0, hoursPerCustomer: 8, startupCostCents: 0 },
    volumeLabel: 'Analysis projects a month',
    volumes: [0.5, 1, 2],
    validate: 'Needs validation: whether your nearby universities allow paid help with analysis, and seasonal demand.',
    complements: ['technical-tutoring', 'reporting-dashboards'],
    incomeModel: 'Hourly or per session',
    playbook: 'learner',
    research: ['statistical analysis', 'research assistant'],
    reach: 'both',
    buildsOn: ['Excel', 'Data analysis'],
    challenges: [
      "Academic integrity rules: the analysis and writing must remain the student’s own work.",
      "Deadlines cluster around submission dates.",
      "Problems can be outside what you know well; say no to those.",
    ],
  },
  {
    key: 'digital-products',
    name: 'Starter kits and templates for developers',
    category: 'Digital products',
    service: 'Digital products',
    summary: 'Package something you have already built (for example a Next.js + Supabase auth and dashboard starter) as a documented template and sell licences online.',
    problem: 'Developers and indie founders pay to skip days of repetitive setup work: auth, database, payments, dashboards.',
    customer: 'Developers, indie founders, students building portfolio projects, small agencies.',
    whyViable: 'Each sale needs almost no extra time, and you can reuse your own projects. But sales are very uncertain: most templates sell few copies without an audience.',
    skills: ['Next.js', 'React', 'TypeScript', 'Supabase', 'Git and GitHub'],
    otherSkills: ['Documentation', 'Building an audience (posts, demos)', 'Licensing'],
    activities: ['Marketing and content'],
    modes: ['online', 'remote'],
    difficulty: 'Intermediate',
    startupCostCents: 0,
    costsNote: 'R0: storefront platforms charge a fee per sale (included as a cost per sale).',
    weeksToFirstIncome: 10,
    minHoursPerWeek: 4,
    ratings: { demand: 2, competition: 2, income: 2, recurring: 2, scalability: 5 },
    tools: ['GitHub (private repo access) or zip delivery', 'Gumroad, Lemon Squeezy or Payfast', 'A demo deployment', 'Docs site (README or Docusaurus)'],
    knowledgeGaps: ['Software licences for templates', 'Product pages that sell', 'Handling support and updates'],
    showcase: { keywords: ['ledger', 'track', 'web'], advice: 'Extract a starter from Ledgerline or WatchTrack (without private data) and show the live demo.' },
    stages: [
      { title: 'Prepare your product', tasks: [
        'Pick one starter you have already built most of (for example Next.js + Supabase auth, roles and dashboard).',
        'Clean it up: remove anything project-specific, add tests, environment template and setup guide.',
        'Deploy a live demo.',
        'Choose a licence (single project / unlimited projects) and two prices.',
      ] },
      { title: 'Find potential customers', tasks: [
        'Release a smaller free version publicly on GitHub; its users are your first buyers.',
        'Identify communities where developers discuss your stack (subreddits, Discord servers, dev.to).',
      ] },
      { title: 'Approach customers', tasks: [
        'Write one useful tutorial based on the template and share it where allowed.',
        'Post a short demo video on LinkedIn and X.',
        'Add a link to the paid version in the free repo README.',
      ] },
      { title: 'Deliver the product', tasks: [
        'Set up the storefront with automatic delivery.',
        'Answer support questions within 48 hours and turn repeat questions into docs.',
        'Publish a changelog with each update.',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'Add the most requested feature as a paid upgrade.',
        'Bundle templates as you build more.',
        'Use buyers’ questions to find custom-development clients.',
      ] },
    ],
    outreach: {
      context: 'A launch post for LinkedIn or a developer community.',
      message: `I just released [Template name]: a [Next.js + Supabase] starter with [auth, roles, dashboard, …] already set up, so you can skip the first [2–3] days of setup on your next project.

• Live demo: [link]
• Free version on GitHub: [link]
• Full version with [extra features]: [link]

I built it from patterns I use in my own projects. Feedback very welcome, especially on what you'd want added next.`,
    },
    resources: [
      { label: 'Gumroad', url: 'https://gumroad.com/', note: 'Simple storefront for digital products.' },
      { label: 'Lemon Squeezy', url: 'https://www.lemonsqueezy.com/', note: 'Handles payments and tax for digital products.' },
      { label: 'Choose a License', url: 'https://choosealicense.com/', note: 'Understand licence options.' },
    ],
    pricing: 'R300–R900 per licence (illustrative)',
    defaults: { pricePerCustomerCents: R(450), customersPerMonth: 6, costPerCustomerCents: R(45), fixedMonthlyCents: 0, hoursPerCustomer: 0.3, startupCostCents: 0 },
    volumeLabel: 'Sales a month',
    volumes: [2, 6, 15],
    validate: 'Highly uncertain: validate with downloads and stars of the free version before investing more time.',
    complements: ['freelance-dev', 'landing-pages', 'micro-saas'],
    incomeModel: 'Product sales',
    playbook: 'product',
    research: [],
    reach: 'international',
    buildsOn: [],
    challenges: [
      "Most templates sell few copies without an audience: treat this as a long-term stream.",
      "Support questions and updates continue after each sale.",
      "Validate demand with a free version before spending weeks polishing.",
    ],
  },
  {
    key: 'micro-saas',
    name: 'Small subscription software product',
    category: 'Digital products',
    service: 'Digital products',
    summary: 'Build a focused subscription tool that solves one recurring problem for one niche you understand, after pre-selling it.',
    problem: 'A specific group has a recurring problem that general tools solve badly or too expensively.',
    customer: 'A narrow niche, ideally one you have already built for: tutors, small landlords, salons, workshops.',
    whyViable: 'Highest long-term upside: income that repeats and grows without more hours per customer. But it takes months, needs marketing and support, and most attempts earn little. Best started after client work shows a repeated need.',
    skills: ['Full-stack web development', 'Next.js', 'Supabase', 'TypeScript'],
    otherSkills: ['Marketing', 'Customer support', 'Payments and subscriptions'],
    activities: ['Marketing and content', 'Ongoing support', 'Long projects'],
    modes: ['online', 'remote'],
    difficulty: 'Advanced',
    startupCostCents: R(1500),
    costsNote: 'About R1 500: domain, hosting beyond free tiers, payment provider setup.',
    weeksToFirstIncome: 20,
    minHoursPerWeek: 10,
    ratings: { demand: 3, competition: 3, income: 3, recurring: 5, scalability: 5 },
    tools: ['Next.js', 'Supabase', 'Payfast, Paystack or Yoco subscriptions', 'Simple analytics', 'Help desk email'],
    knowledgeGaps: ['Subscription billing and failed payments', 'Customer interviews and pre-selling', 'SaaS terms, privacy policy and POPIA'],
    showcase: { keywords: ['ledger', 'track', 'safe'], advice: 'Your shipped apps show you can build the product. What you need first is proof that people will pay.' },
    stages: [
      { title: 'Validate the problem', tasks: [
        'Choose one niche you can reach directly.',
        'Interview 10 people in it about the problem, how they solve it today and what that costs them.',
        'Pre-sell: get at least 3 people to pay a deposit or commit to a paid pilot before building.',
      ] },
      { title: 'Build the smallest useful version', tasks: [
        'Build only the one workflow your interviewees asked for.',
        'Add subscription billing and a cancellation flow.',
        'Write terms, a privacy policy and a backup plan.',
      ] },
      { title: 'Find and onboard customers', tasks: [
        'Onboard the pre-sold users personally and fix what confuses them.',
        'Ask each for one introduction to someone in the same niche.',
        'Publish useful content for the niche (guides, checklists).',
      ] },
      { title: 'Run the product', tasks: [
        'Track monthly recurring revenue, churn and support time in this project.',
        'Release small improvements every two weeks.',
        'Review costs monthly so hosting doesn’t outgrow revenue.',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'Raise prices for new customers once the product is stable.',
        'Add an annual plan.',
        'Decide at 6 months: grow, keep as a side income, or stop.',
      ] },
    ],
    outreach: {
      context: 'An interview request to someone in your chosen niche.',
      message: `Hi [Name],

I'm a software developer researching how [niche, e.g. independent tutors] handle [problem, e.g. scheduling and payments]. I'm not selling anything yet: I'd like to understand how you do it today and what's frustrating about it.

Would you have 15 minutes for a quick call this week? I'd be happy to share what I learn from others in [niche].

Thanks,
[Your name]`,
    },
    resources: [
      { label: 'The Mom Test (book)', note: 'How to interview customers without fooling yourself.' },
      { label: 'Payfast', url: 'https://payfast.io/', note: 'South African payments, including subscriptions.' },
      { label: 'Paystack', url: 'https://paystack.com/za', note: 'Payments in South Africa.' },
    ],
    pricing: 'R99–R399 per customer per month (illustrative)',
    defaults: { pricePerCustomerCents: R(199), customersPerMonth: 20, costPerCustomerCents: R(10), fixedMonthlyCents: R(300), hoursPerCustomer: 0.3, startupCostCents: R(1500) },
    volumeLabel: 'Paying subscribers',
    volumes: [5, 20, 50],
    validate: 'Needs validation before building: pre-sales are the only reliable signal.',
    complements: ['internal-tools', 'digital-products'],
    incomeModel: 'Subscriptions',
    playbook: 'product',
    research: [],
    reach: 'international',
    buildsOn: [],
    challenges: [
      "It usually takes many months to reach meaningful income, and most attempts earn little.",
      "Marketing, support and billing take as much time as building.",
      "Subscription failures and cancellations need ongoing attention.",
    ],
  },
  {
    key: 'qa-and-docs',
    name: 'Software testing and technical documentation for startups',
    category: 'Other income',
    service: 'Testing and documentation',
    summary: 'Test small startups’ web apps before releases and write the developer or user documentation they never get round to, as fixed-price packages.',
    problem: 'Small teams ship bugs their users find first, and nobody writes setup guides or API docs, so onboarding new developers and customers is slow.',
    customer: 'Early-stage startups and solo founders with a live product, small agencies that build apps for clients, open-source maintainers with sponsors.',
    whyViable: 'Clear, bounded deliverables (a test report, a README, an API guide) that fit evenings and weekends, and you can show the result before asking for more work.',
    skills: ['JavaScript', 'TypeScript', 'Git and GitHub', 'Software testing'],
    otherSkills: ['Clear technical writing', 'Playwright or Cypress', 'Reproducing and reporting bugs precisely'],
    activities: ['Cold outreach'],
    modes: ['remote', 'online', 'freelance'],
    difficulty: 'Beginner',
    startupCostCents: 0,
    costsNote: 'R0: free test tooling (Playwright) and a free docs host (GitHub Pages) are enough.',
    weeksToFirstIncome: 4,
    minHoursPerWeek: 4,
    ratings: { demand: 3, competition: 3, income: 2, recurring: 3, scalability: 2 },
    tools: ['Playwright', 'Browser dev tools and Lighthouse', 'GitHub Issues', 'Markdown docs (README, Docusaurus)', 'Screen recorder for bug videos'],
    knowledgeGaps: ['Exploratory testing techniques', 'Writing reproducible bug reports', 'Documentation structure (tutorials, how-tos, reference)'],
    showcase: { keywords: ['app', 'web', 'ledger'], advice: 'Show one sample test report and one documentation site from your own projects. Precise, readable work sells this service.' },
    stages: [
      { title: 'Prepare your service', tasks: [
        'Define two fixed packages: a release test (one app, one test report, up to 8 hours) and a documentation pack (README + setup guide).',
        'Write a sample test report and a sample setup guide using one of your own deployed projects.',
        'Set prices for each package and a rule for re-testing after fixes.',
      ] },
      { title: 'Find potential customers', tasks: [
        'List 20 small startups or indie products that launched recently (product directories, local startup communities).',
        'For each, note one visible bug or documentation gap you found by trying the product yourself.',
      ] },
      { title: 'Approach customers', tasks: [
        'Send the message below with the specific issue you found, to 5 founders a week.',
        'Offer a short free bug report on one flow, then the paid package for the rest.',
        'Follow up once after 5 days.',
      ] },
      { title: 'Deliver the service', tasks: [
        'Agree scope (flows, devices, deadline) and price in writing before starting.',
        'Test, record every issue with steps, expected and actual result, and a screenshot or video.',
        'Deliver the report or docs, walk the founder through it, then invoice.',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'Offer a monthly release-testing slot to clients who ship regularly.',
        'Add automated smoke tests (Playwright) as a higher-priced package.',
        'Ask each client for a testimonial and an introduction to another founder.',
      ] },
    ],
    outreach: {
      context: 'To a founder through the contact address on their product site or a startup community they post in.',
      message: `Hi [Name],

I tried [Product] this week and liked [specific thing]. While signing up I noticed [specific issue, e.g. the reset-password email link opens a blank page on mobile].

I'm a developer who tests small products before releases and writes the docs teams don't have time for. I'd be happy to send you a short report on the sign-up flow at no cost, so you can see how I work.

Would that be useful?

[Your name]
[Portfolio link]`,
    },
    resources: [
      { label: 'Playwright documentation', url: 'https://playwright.dev/docs/intro', note: 'Automated browser tests for the higher-priced package.' },
      { label: 'Diátaxis documentation framework', url: 'https://diataxis.fr/', note: 'A simple structure for documentation that people can use.' },
      { label: 'Pricing research', note: 'Ask 3 founders what they would pay for a release test, and check freelance platforms for similar fixed-price gigs.' },
    ],
    pricing: 'R1 500–R3 500 per package (illustrative)',
    defaults: { pricePerCustomerCents: R(2000), customersPerMonth: 1, costPerCustomerCents: 0, fixedMonthlyCents: 0, hoursPerCustomer: 8, startupCostCents: 0 },
    volumeLabel: 'Packages a month',
    volumes: [1, 2, 4],
    validate: 'Needs validation: whether founders you reach will pay for testing or docs, or only accept free help.',
    complements: ['freelance-dev', 'digital-products'],
    incomeModel: 'Once-off projects',
    playbook: 'business-client',
    research: ['qa tester', 'technical writer'],
    reach: 'international',
    buildsOn: ['Writing'],
    challenges: [
      'Founders often value testing only after a painful bug, so the free first report matters.',
      'Scope creep: testing "everything" has no end. Always list the flows and devices covered.',
      'Lower income per hour than development work; use it to build relationships that lead to development work.',
    ],
  },
  {
    key: 'tech-support',
    name: 'Paid technical support for home offices and small businesses',
    category: 'Other income',
    service: 'Technical support',
    summary: 'Fix and set up the everyday technology of home offices and very small businesses: laptops, Wi-Fi, email, backups, printers and accounts, per call-out or on a small monthly plan.',
    problem: 'People without an IT department lose hours to slow laptops, broken Wi-Fi, lost passwords and no backups, and don’t know whom to trust to help.',
    customer: 'Neighbours working from home, retired people, and small offices of 1–10 people near you (estate agents, practices, small shops).',
    whyViable: 'Constant need, very fast route to a first paid job through people you already know, and good word-of-mouth. It does not scale beyond your own hours.',
    skills: ['Troubleshooting', 'Networking basics', 'Windows and macOS support'],
    otherSkills: ['Patience and plain-language explanations', 'Password managers and backups', 'Microsoft 365 and Google Workspace admin'],
    activities: ['Client meetings', 'Ongoing support'],
    modes: ['local'],
    difficulty: 'Beginner',
    startupCostCents: R(400),
    costsNote: 'About R400: a small toolkit (USB drive with installers, network cable, screwdriver set). Transport costs come later per call-out.',
    weeksToFirstIncome: 2,
    minHoursPerWeek: 3,
    ratings: { demand: 4, competition: 3, income: 2, recurring: 3, scalability: 1 },
    tools: ['Bootable USB with installers', 'Remote support tool (for example RustDesk or Quick Assist)', 'Password manager', 'Backup tool (OneDrive, Google Drive or an external drive)'],
    knowledgeGaps: ['Home and small-office networking', 'Microsoft 365 / Google Workspace administration', 'Safe handling of other people’s devices and data (POPIA)'],
    showcase: { keywords: ['safe', 'app'], advice: 'People buy trust here: a clear price list, reviews from people they know and a calm explanation matter more than projects.' },
    stages: [
      { title: 'Prepare your service', tasks: [
        'Write a short price list: call-out fee including the first hour, hourly rate after that, and a small monthly plan.',
        'Decide what you will not do (hardware repairs, pirated software, accessing data you were not asked to).',
        'Prepare a simple job sheet: problem, what you did, time spent, advice given.',
      ] },
      { title: 'Find potential customers', tasks: [
        'Tell 20 people you know (family, neighbours, colleagues) what you offer and your prices.',
        'Ask in your neighbourhood or residents’ group whether posting a service notice is allowed, then post it.',
        'List 10 very small offices nearby that have no IT support visible.',
      ] },
      { title: 'Approach customers', tasks: [
        'Offer a free 15-minute "tech check" (backups, passwords, updates) to the first 5 people who ask.',
        'Visit or call the small offices on your list with the message below.',
        'Reply to every enquiry the same day with a time slot.',
      ] },
      { title: 'Deliver the service', tasks: [
        'Confirm the fee before starting and explain what you will check.',
        'Back up important data before changing anything.',
        'Leave a written note of what you did and what to do next time, then take payment.',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'Offer a monthly plan (remote help + one visit) to customers who call more than once.',
        'Ask every happy customer to recommend you to one person.',
        'Track which problems repeat and turn them into short paid set-up packages (new laptop setup, Wi-Fi upgrade).',
      ] },
    ],
    outreach: {
      context: 'In person, by phone or through a neighbourhood group where service notices are allowed.',
      message: `Hi [Name],

I'm [Your name], a software developer living in [area]. I help home offices and small businesses with everyday tech problems: slow laptops, Wi-Fi, email, printers, backups and passwords.

My call-out fee is R[price] including the first hour, and I can usually come within [2 days]. I also do a free 15-minute check of your backups and passwords if you're not sure they're set up properly.

If anything is giving you trouble, send me a message on [number].

Thanks,
[Your name]`,
    },
    resources: [
      { label: 'Microsoft support', url: 'https://support.microsoft.com/', note: 'Official fixes for Windows and Microsoft 365.' },
      { label: 'Apple support', url: 'https://support.apple.com/', note: 'Official fixes for Mac and iPhone.' },
      { label: 'POPIA (Information Regulator)', url: 'https://inforegulator.org.za/', note: 'Handling other people’s personal information responsibly.' },
      { label: 'Pricing research', note: 'Ask two local computer shops for their call-out fee and hourly rate, and price at or slightly below.' },
    ],
    pricing: 'R350–R500 per call-out, R300–R600 a month per plan (illustrative)',
    defaults: { pricePerCustomerCents: R(450), customersPerMonth: 4, costPerCustomerCents: R(50), fixedMonthlyCents: 0, hoursPerCustomer: 1.5, startupCostCents: R(400) },
    volumeLabel: 'Call-outs a month',
    volumes: [2, 4, 8],
    validate: 'Needs validation: how many people in your area ask for help and pay rather than wait for a favour.',
    complements: ['site-maintenance', 'technical-tutoring'],
    incomeModel: 'Hourly or per session',
    playbook: 'local-business',
    research: ['it support', 'desktop support'],
    reach: 'local',
    buildsOn: ['Communication'],
    challenges: [
      'Friends and family may expect help for free; state your price before you start.',
      'Call-outs need travel time, which lowers what you earn per hour.',
      'You are trusted with people’s devices and data: be careful, and never access what you were not asked to.',
    ],
  },
]

/** General opportunities (admin, data, creative) first: they suit the most people. */
export const OPPORTUNITY_CATALOG: CatalogItem[] = [...GENERAL_OPPORTUNITIES, ...DEVELOPER_OPPORTUNITIES]
