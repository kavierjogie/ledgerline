import type { CatalogItem } from './opportunityCatalog'

/**
 * What each opportunity actually sells, to whom first, and how it becomes repeat business.
 * Written guidance, not market data: prices stay in the catalogue's labelled estimates.
 *
 * `access` (1–5): how easily someone starting out can reach a first buyer. 5 = people you can
 * contact directly this week (businesses you already deal with); 1 = you must build an audience
 * or a product before anyone can buy.
 */
export interface Offer {
  deliverable: string
  starterPackage: string
  access: number
  accessNote: string
  recurring: string
  extras: string[]
}

export const OFFERS: Record<string, Offer> = {
  'spreadsheet-systems': {
    deliverable: 'One working spreadsheet (stock list, quote-to-invoice sheet or job tracker) with formulas, drop-downs and protected totals, plus a short how-to note.',
    starterPackage: 'Fix or rebuild one existing sheet, fixed price, delivered within a week with a 15-minute handover.',
    access: 5, accessNote: 'You can ask businesses you already deal with, in person, this week.',
    recurring: 'A monthly spreadsheet check-up: fix broken formulas, add new months or products, keep totals reconciled.',
    extras: ['Monthly expense and income tracking', 'Invoice and quotation templates', 'A simple monthly report'],
  },
  'virtual-assistant': {
    deliverable: 'A set number of admin hours a month on three named tasks (for example inbox, invoicing follow-ups, document formatting), with a weekly summary.',
    starterPackage: 'A paid 2-hour trial on one task, then 10 hours a month at a fixed fee.',
    access: 4, accessNote: 'Busy professionals in your network can be asked directly; platforms add more, but with more competition.',
    recurring: 'The monthly hours package is itself recurring: keep the same tasks every month.',
    extras: ['Customer email management', 'Invoice and quotation preparation', 'Data capturing'],
  },
  'data-cleanup-reporting': {
    deliverable: 'A cleaned customer, sales or stock list and a one-page monthly report: what sold, who owes money, what changed.',
    starterPackage: 'Clean one month of exported data and produce the one-page report, fixed price.',
    access: 3, accessNote: 'Owners need to see a sample first; accountants and bookkeepers can refer you.',
    recurring: 'The same report every month from the new export, built so it takes minutes.',
    extras: ['A Power BI dashboard upgrade', 'Spreadsheet systems', 'Expense tracking'],
  },
  'expense-tracking': {
    deliverable: 'A monthly income-and-expense sheet with every slip and statement line captured and categorised, and a one-page summary of where the money went.',
    starterPackage: 'Set up the tracking sheet and capture one month of slips and statements, fixed price.',
    access: 5, accessNote: 'Owner-run businesses you already deal with often keep slips in a box: you can offer this in person.',
    recurring: 'Monthly capture and summary, ready for their bookkeeper or accountant at month-end.',
    extras: ['Invoice and quotation preparation', 'Simple monthly reports', 'Spreadsheet systems'],
  },
  'invoice-quotes': {
    deliverable: 'Branded quotation and invoice templates, plus sending invoices and following up unpaid ones each week.',
    starterPackage: 'Set up quote and invoice templates and clear one backlog of unsent invoices, fixed price.',
    access: 4, accessNote: 'Trades and small service businesses near you are reachable directly; the problem is easy to explain.',
    recurring: 'A weekly or monthly invoicing and payment follow-up service.',
    extras: ['Expense tracking', 'Customer email management', 'Spreadsheet systems'],
  },
  'data-capture-docs': {
    deliverable: 'Paper or scattered records captured into a clean spreadsheet or folder system, with consistent file names and a simple index.',
    starterPackage: 'Capture one batch (for example 200 client cards or one year of files) at a fixed price per batch.',
    access: 4, accessNote: 'Practices, NPOs and small offices often have a visible backlog; freelance platforms list data-entry jobs too.',
    recurring: 'Monthly capture of new records and keeping the folder system tidy.',
    extras: ['Data clean-up and reports', 'Virtual admin assistance', 'Spreadsheet systems'],
  },
  'customer-comms': {
    deliverable: 'A managed customer inbox or WhatsApp Business account: replies within agreed hours, saved replies for common questions, and a weekly list of open enquiries.',
    starterPackage: 'Set up saved replies and labels, then manage enquiries for a two-week trial at a fixed fee.',
    access: 4, accessNote: 'Local businesses with slow replies or unanswered reviews are visible and easy to approach.',
    recurring: 'Monthly enquiry management at a set number of hours.',
    extras: ['Virtual admin assistance', 'Invoice and quotation preparation', 'Website and marketing copy'],
  },
  'social-media-graphics': {
    deliverable: 'A month of on-brand posts and one flyer, in the sizes each platform needs, delivered as a ready-to-post folder.',
    starterPackage: 'Eight posts and one flyer for one month, fixed price.',
    access: 4, accessNote: 'You can see which local businesses post rarely, and approach them directly.',
    recurring: 'A monthly content pack.',
    extras: ['Product photos', 'Marketing copy', 'Printed menus and price lists'],
  },
  copywriting: {
    deliverable: 'Rewritten website pages or product descriptions, ready to paste in, with one round of changes.',
    starterPackage: 'Rewrite one page (home or services) at a fixed price.',
    access: 3, accessNote: 'Owners rarely ask for “copy”; agencies and web designers are easier first buyers.',
    recurring: 'A monthly newsletter or a set number of posts.',
    extras: ['Customer email management', 'Social media graphics'],
  },
  'product-photography': {
    deliverable: 'Edited product photos on a clean background, sized for their online shop and social media.',
    starterPackage: 'Up to 20 products photographed and edited, fixed price.',
    access: 4, accessNote: 'Small sellers on markets and social media are easy to find and see examples instantly.',
    recurring: 'Photos of each new stock drop or season.',
    extras: ['Social media graphics', 'Product descriptions'],
  },
  'small-business-websites': {
    deliverable: 'A 3–5 page mobile-friendly website with contact form, WhatsApp button and Google Business Profile, live on their domain.',
    starterPackage: 'One 3–5 page site, fixed price, 50% deposit and 50% on launch.',
    access: 4, accessNote: 'Local businesses without a site are visible on Google Maps and reachable directly.',
    recurring: 'A monthly care plan: updates, backups and small changes.',
    extras: ['Website care plans', 'Booking tools', 'Social media graphics'],
  },
  'site-maintenance': {
    deliverable: 'A monthly plan: uptime monitoring, backups, renewals checked and up to an hour of small changes.',
    starterPackage: 'One month of the basic plan for an existing site, with a health check report.',
    access: 3, accessNote: 'Easiest with your own website clients; cold buyers need to trust you first.',
    recurring: 'The plan is monthly by design.',
    extras: ['Website rebuilds', 'Landing pages'],
  },
  'landing-pages': {
    deliverable: 'One fast campaign page with a form or booking link, connected to their tools, live before the launch date.',
    starterPackage: 'One landing page, fixed price, built in a week.',
    access: 3, accessNote: 'Marketing freelancers and coaches can be reached online; it depends on building a few relationships.',
    recurring: 'A page for each campaign or event the same client runs.',
    extras: ['Website care plans', 'Admin automation'],
  },
  'internal-tools': {
    deliverable: 'A small web app for one workflow (bookings, job cards or stock), with logins and a handover guide.',
    starterPackage: 'One workflow built as a fixed-scope first phase in 2–4 weeks.',
    access: 2, accessNote: 'Owners need trust and a clear demo before paying for custom software.',
    recurring: 'Monthly hosting, support and small improvements.',
    extras: ['Admin automation', 'Reporting dashboards'],
  },
  'automation-services': {
    deliverable: 'One repetitive task automated end to end (for example form to spreadsheet to email), documented and tested with their data.',
    starterPackage: 'Automate one task at a fixed price.',
    access: 3, accessNote: 'Teams with obvious manual work can be approached directly once you have a short demo.',
    recurring: 'Monthly monitoring and one new small automation a month.',
    extras: ['Reporting dashboards', 'AI document processing'],
  },
  'ai-integration': {
    deliverable: 'A working assistant or document-extraction feature on the business’s own content, with limits and costs explained.',
    starterPackage: 'A pilot on one document type or one FAQ set, fixed price.',
    access: 2, accessNote: 'Buyers are curious but cautious; expect longer conversations before a yes.',
    recurring: 'Monthly running, monitoring and content updates.',
    extras: ['Admin automation', 'Internal tools'],
  },
  'reporting-dashboards': {
    deliverable: 'A dashboard on their sales, stock or service data that refreshes itself, plus a monthly one-page summary.',
    starterPackage: 'One dashboard with up to five key numbers, fixed price.',
    access: 3, accessNote: 'Owners need a sample on realistic data before they see the value.',
    recurring: 'A monthly report and dashboard maintenance.',
    extras: ['Data clean-up', 'Admin automation'],
  },
  'freelance-dev': {
    deliverable: 'Small, clearly scoped fixes or features delivered against written acceptance criteria.',
    starterPackage: 'One small fixed-price job in your niche.',
    access: 3, accessNote: 'Platforms have many requests and many competitors; your network is easier at first.',
    recurring: 'A monthly retainer for ongoing fixes with good clients.',
    extras: ['Testing and documentation', 'Website care plans'],
  },
  'technical-tutoring': {
    deliverable: 'Tutoring sessions on a named module, with a short summary and practice exercise after each one.',
    starterPackage: 'A bundle of four sessions on one module.',
    access: 4, accessNote: 'Students in courses you know are reachable through people you know and allowed notice boards.',
    recurring: 'A weekly session through the semester.',
    extras: ['Exam preparation workshops', 'Project mentoring'],
  },
  'stats-consulting': {
    deliverable: 'Guidance on choosing, running and explaining an analysis, while the student writes their own work.',
    starterPackage: 'A fixed package of three sessions for one research question.',
    access: 3, accessNote: 'Postgraduate students can be found through departments and networks; timing follows their deadlines.',
    recurring: 'Ongoing sessions through a thesis.',
    extras: ['Data clean-up', 'Reporting dashboards'],
  },
  'digital-products': {
    deliverable: 'A documented starter template with a licence and a demo.',
    starterPackage: 'One template at a launch price, after a waitlist shows interest.',
    access: 1, accessNote: 'Buyers only come once you have an audience or listing that people find.',
    recurring: 'Paid updates or a bundle of related templates.',
    extras: ['Setup help as a service', 'Freelance development'],
  },
  'micro-saas': {
    deliverable: 'A subscription tool that solves one recurring problem for one niche.',
    starterPackage: 'Pre-sell to a few named users before building beyond a prototype.',
    access: 1, accessNote: 'You need a product, an audience and pre-sales before the first payment.',
    recurring: 'Subscriptions are recurring by design.',
    extras: ['Setup and onboarding as a service'],
  },
  'qa-and-docs': {
    deliverable: 'A test report with reproducible bugs before a release, or a set of user or developer docs.',
    starterPackage: 'One release test or one documentation set at a fixed price.',
    access: 2, accessNote: 'Startups are reachable online but need trust; a sample report helps.',
    recurring: 'Testing before every release.',
    extras: ['Freelance development', 'Technical writing'],
  },
  'tech-support': {
    deliverable: 'A fixed problem (laptop, Wi-Fi, email, backups) with a short note of what was done.',
    starterPackage: 'A fixed-price call-out for one problem.',
    access: 5, accessNote: 'Neighbours, family businesses and home offices near you can be asked directly.',
    recurring: 'A small monthly plan: backups checked, updates and one call-out.',
    extras: ['Website care plans', 'Admin automation'],
  },
}

/**
 * How to research prices for this service, honestly. Advertised prices are what providers ask
 * and budgets are what clients offer: neither is a confirmed payment.
 */
export function pricingResearch(item: CatalogItem, countryName: string, isZA: boolean): string[] {
  const where = item.reach === 'international' ? 'online' : `in ${countryName}`
  return [
    `Find 3–5 providers ${where} advertising a similar service and note their packages and prices. These are advertised prices, not what clients actually paid.`,
    'Read current freelance requests for this work and note the budgets clients post. These are offers, not confirmed payments.',
    'Ask your first potential customers what this costs them now (their own time, a staff member, a bookkeeper or nothing).',
    'Set a fixed introductory price for the starter package. Only prices customers actually pay you count as confirmed.',
    isZA
      ? 'Prices on international platforms (often in US dollars) are usually not achievable from local customers. Compare with South African providers in rand.'
      : `Ledgerline’s figures are South African estimates in rand. Do not assume they apply in ${countryName}.`,
  ]
}
