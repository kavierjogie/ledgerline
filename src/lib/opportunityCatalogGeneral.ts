import type { CatalogItem } from './opportunityCatalog'

/**
 * Opportunities for common, non-developer skills: spreadsheets, admin, data, design, writing and
 * photography. Like the rest of the catalogue, prices, timings and volumes are illustrative South
 * African ESTIMATES (2026) to validate, not market evidence. Live demand evidence comes from the
 * `research` phrases (see lib/research.ts), never from these numbers.
 */
const R = (rand: number) => rand * 100

export const GENERAL_OPPORTUNITIES: CatalogItem[] = [
  {
    key: 'spreadsheet-systems',
    name: 'Spreadsheet systems for small businesses',
    category: 'Admin and data services',
    service: 'Data and reporting',
    summary: 'Turn a small business’s messy spreadsheets into a clean, reusable system: stock lists, quotes and invoices, job tracking or cash-up sheets with formulas, drop-downs and simple automation.',
    problem: 'Owners track stock, quotes and money in scattered sheets or notebooks. Numbers get typed twice, formulas break and nobody trusts the totals.',
    customer: 'Owner-run shops, trades, guesthouses, NPOs and small offices that already use Excel or Google Sheets but have no one who is good with them.',
    whyViable: 'It uses a skill many people already have, needs no start-up money, and the result is easy to show: “this sheet now does it for you”. Each client often has a second sheet that needs fixing.',
    skills: ['Excel'],
    otherSkills: ['Google Sheets', 'Asking good questions about how a business works', 'Writing short how-to notes'],
    activities: ['Client meetings'],
    modes: ['local', 'remote', 'freelance'],
    difficulty: 'Beginner',
    startupCostCents: 0,
    costsNote: 'R0: you work in the client’s own Excel or Google Sheets.',
    weeksToFirstIncome: 3,
    minHoursPerWeek: 3,
    ratings: { demand: 3, competition: 3, income: 2, recurring: 2, scalability: 2 },
    tools: ['Excel (tables, XLOOKUP, data validation, conditional formatting)', 'Google Sheets', 'Excel Power Query for repeated imports', 'A screen-recording tool for short how-to videos'],
    knowledgeGaps: ['Structured tables and lookups', 'Protecting sheets so formulas aren’t overwritten', 'Pricing a fixed-scope job'],
    showcase: { keywords: ['excel', 'sheet', 'track', 'budget'], advice: 'Show a before-and-after of one sheet: the messy version and the clean one with totals that work.' },
    stages: [
      { title: 'Prepare your service', tasks: [
        'Build two example sheets for a fictional business: a stock list with re-order alerts and a quote-to-invoice sheet.',
        'Write a one-paragraph offer: “I set up or fix one spreadsheet so it calculates itself, with a 15-minute handover”.',
        'Set a fixed starting price for one sheet (for example R800–R1 500) and say what is not included.',
      ] },
      { title: 'Find potential customers', tasks: [
        'List 20 small businesses you or your family already deal with (shops, mechanics, salons, NPOs).',
        'Ask your own employer’s suppliers or your friends who run businesses which sheet annoys them most.',
        'Use only contact details businesses publish themselves (POPIA).',
      ] },
      { title: 'Approach customers', tasks: [
        'Send the message below to 5 businesses a week, or ask in person when you are there as a customer.',
        'Offer a free 15-minute look at one sheet and say exactly what you would change.',
        'Follow up once after 4–5 days.',
      ] },
      { title: 'Deliver the service', tasks: [
        'Agree the scope in writing (WhatsApp or email is fine): which sheet, what it must do, price, date.',
        'Work on a copy, never the original, and keep their data private.',
        'Hand over with a short how-to note or 3-minute video, then take payment.',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'Ask for a testimonial and one referral.',
        'Offer a small monthly check-up (fix broken formulas, add next year’s tabs).',
        'Turn your best sheets into templates you can reuse or sell.',
      ] },
    ],
    outreach: {
      context: 'In person, WhatsApp or email to a business you already know.',
      message: `Hi [Name],

I help small businesses get their spreadsheets working properly: stock lists that warn you before you run out, quotes that turn into invoices, totals you can trust.

If there's one sheet at [Business name] that takes too long or keeps breaking, I'd be happy to look at it for 15 minutes for free and tell you what I'd change. Fixing one sheet usually costs R[price].

Would that be useful?

[Your name]
[Phone]`,
    },
    resources: [
      { label: 'Microsoft Excel help and training', url: 'https://support.microsoft.com/en-us/excel', note: 'Free official tutorials on tables, XLOOKUP and data validation.' },
      { label: 'POPIA (Information Regulator)', url: 'https://inforegulator.org.za/', note: 'Client data in spreadsheets is personal information: keep it private.' },
      { label: 'Pricing check', note: 'Ask three clients what a bookkeeper or IT person charges per hour, and price below that for a fixed result.' },
    ],
    pricing: 'R800–R1 500 per sheet (illustrative)',
    defaults: { pricePerCustomerCents: R(1000), customersPerMonth: 2, costPerCustomerCents: 0, fixedMonthlyCents: 0, hoursPerCustomer: 5, startupCostCents: 0 },
    volumeLabel: 'Sheets a month',
    volumes: [1, 2, 4],
    validate: 'Validate with 10 conversations: if owners describe a sheet that wastes their time but won’t pay to fix it, change the offer (a template or a monthly check-up).',
    complements: ['data-cleanup-reporting', 'virtual-assistant', 'reporting-dashboards'],
    incomeModel: 'Once-off projects',
    playbook: 'local-business',
    challenges: [
      'Owners often don’t know what they want until they see it: show an example early.',
      'Small jobs can grow without the price growing: agree the scope first.',
      'You will see private business data: be careful with it and delete copies after handover.',
    ],
    research: ['excel', 'spreadsheet'],
    reach: 'both',
    buildsOn: ['Administration', 'Bookkeeping'],
  },
  {
    key: 'virtual-assistant',
    name: 'Virtual admin assistance',
    category: 'Admin and data services',
    service: 'Admin support',
    summary: 'Do a few hours a week of remote admin for busy owners or professionals: inbox and calendar, invoices and follow-ups, bookings, data capture and document formatting.',
    problem: 'Owners and solo professionals lose evenings to admin they don’t have time for but can’t justify hiring someone full-time to do.',
    customer: 'Coaches, consultants, estate agents, small practices and online sellers, locally or abroad, who need 5–15 hours of help a month.',
    whyViable: 'It uses office skills from a day job, needs only a laptop and connection, and clients who are happy tend to keep you every month.',
    skills: ['Administration', 'Communication'],
    otherSkills: ['Excel', 'Google Workspace or Microsoft 365', 'Reliability and clear boundaries'],
    activities: ['Ongoing support'],
    modes: ['remote', 'online', 'freelance'],
    difficulty: 'Beginner',
    startupCostCents: 0,
    costsNote: 'R0 to start with your own laptop and data. Freelance platforms may charge a fee per job.',
    weeksToFirstIncome: 4,
    minHoursPerWeek: 4,
    ratings: { demand: 4, competition: 2, income: 2, recurring: 4, scalability: 2 },
    tools: ['Google Workspace / Microsoft 365', 'A password manager for shared logins', 'Calendly or similar for bookings', 'Trello or a shared task list'],
    knowledgeGaps: ['Working hours and response times that fit around your job', 'Handling client logins safely', 'Simple monthly invoicing'],
    showcase: { keywords: ['admin', 'office', 'assistant'], advice: 'List the concrete admin tasks you already do well at work (without naming your employer’s confidential details).' },
    stages: [
      { title: 'Prepare your service', tasks: [
        'Pick three tasks you are fastest at (for example inbox clean-up, invoicing follow-ups, document formatting) and offer only those.',
        'Decide your hours honestly: when you can respond around your job, and how quickly.',
        'Set a monthly package (for example 10 hours for R2 000) and an hourly rate for extra work.',
      ] },
      { title: 'Find potential customers', tasks: [
        'List 20 solo professionals in your network or on LinkedIn who post about being busy.',
        'Create a profile on one freelance platform and read 10 current virtual-assistant requests to see what clients ask for.',
        'Check your employment contract allows outside work and doesn’t conflict with your employer’s clients.',
      ] },
      { title: 'Approach customers', tasks: [
        'Send the message below to 5 people a week.',
        'Offer a paid 2-hour trial at a small fixed fee so they can see the result.',
        'Apply to 3 platform jobs a week that match your three tasks.',
      ] },
      { title: 'Deliver the service', tasks: [
        'Agree in writing what you do, response times and how hours are counted.',
        'Use their logins only through a password manager they control; never keep copies.',
        'Send a short weekly summary of what was done and hours used.',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'After a month, ask for a testimonial and a referral.',
        'Move trial clients onto the monthly package.',
        'Add one new skill clients keep asking for (for example Canva or bookkeeping software).',
      ] },
    ],
    outreach: {
      context: 'LinkedIn message or email to someone you know or follow.',
      message: `Hi [Name],

I noticed you're [running X / always on the road / posting about a busy month]. I'm an experienced administrator and I help busy professionals with a few hours of remote admin a week: [inbox and calendar], [invoices and follow-ups], [document formatting].

If it would help, I could take one task off your plate for a 2-hour trial at R[price], so you can see how it works before deciding anything.

Kind regards,
[Your name]`,
    },
    resources: [
      { label: 'Upwork', url: 'https://www.upwork.com/', note: 'Read current admin and virtual-assistant job posts to see real requests and rates.' },
      { label: 'SARS: income from side work', url: 'https://www.sars.gov.za/', note: 'Extra income must be declared on your tax return.' },
      { label: 'POPIA (Information Regulator)', url: 'https://inforegulator.org.za/', note: 'You will handle clients’ customer data.' },
    ],
    pricing: 'R150–R250 an hour, or monthly packages (illustrative)',
    defaults: { pricePerCustomerCents: R(2000), customersPerMonth: 2, costPerCustomerCents: 0, fixedMonthlyCents: 0, hoursPerCustomer: 10, startupCostCents: 0 },
    volumeLabel: 'Monthly clients',
    volumes: [1, 2, 3],
    validate: 'Validate by reading 20 current requests on a freelance platform and talking to 5 professionals you know: if the tasks they need aren’t yours, change the three tasks you offer.',
    complements: ['spreadsheet-systems', 'data-cleanup-reporting', 'copywriting'],
    incomeModel: 'Monthly retainer',
    playbook: 'freelance',
    challenges: [
      'Clients may expect replies during your work hours: agree response times up front.',
      'International platforms are competitive on price; local referrals usually pay better per hour.',
      'Handling other people’s logins and data needs care.',
    ],
    research: ['virtual assistant', 'administrative assistant'],
    reach: 'both',
    buildsOn: ['Excel', 'Customer service'],
  },
  {
    key: 'data-cleanup-reporting',
    name: 'Data clean-up and monthly reports',
    category: 'Admin and data services',
    service: 'Data and reporting',
    summary: 'Clean up customer lists, sales exports and stock data, then produce a simple monthly report in Excel: what sold, who owes money, what changed.',
    problem: 'Small businesses have data in tills, online shops and invoices but no time to turn it into numbers they can act on.',
    customer: 'Retailers, online sellers, small distributors and NPOs that export data to Excel and then don’t use it.',
    whyViable: 'A monthly report is naturally recurring, and Excel skills are enough to start. It leads directly to Power BI dashboards, a higher-value skill that builds on what you know.',
    skills: ['Excel', 'Data analysis'],
    otherSkills: ['Power Query', 'Pivot tables and charts', 'Explaining numbers in plain language'],
    activities: ['Ongoing support'],
    modes: ['remote', 'freelance', 'local'],
    difficulty: 'Intermediate',
    startupCostCents: 0,
    costsNote: 'R0: Excel and its Power Query are enough. Power BI Desktop is free when you are ready for it.',
    weeksToFirstIncome: 5,
    minHoursPerWeek: 3,
    ratings: { demand: 3, competition: 3, income: 3, recurring: 4, scalability: 2 },
    tools: ['Excel with Power Query and pivot tables', 'Power BI Desktop (free) later', 'A one-page report template'],
    knowledgeGaps: ['Power Query for repeatable clean-up', 'Choosing 3–5 numbers that matter to an owner', 'Keeping client data private'],
    showcase: { keywords: ['data', 'report', 'excel', 'dashboard'], advice: 'Show a one-page monthly report built from a public sample dataset.' },
    stages: [
      { title: 'Prepare your service', tasks: [
        'Build a sample one-page monthly sales report from a public sample dataset with Power Query and a pivot table.',
        'Define the offer: a one-off clean-up, then the same report every month.',
        'Set prices: for example R1 500 for the clean-up and R800 a month for the report.',
      ] },
      { title: 'Find potential customers', tasks: [
        'List 20 businesses that sell through a till system or online shop and could export their data.',
        'Ask accountants and bookkeepers whether clients ask them for this; they can refer work.',
      ] },
      { title: 'Approach customers', tasks: [
        'Send the message below to 5 businesses a week, attaching the sample report.',
        'Offer to clean one month of their data first at a reduced fixed price.',
        'Follow up once with one insight you could give them.',
      ] },
      { title: 'Deliver the service', tasks: [
        'Get data as an export file; never ask for their system passwords.',
        'Automate the clean-up with Power Query so next month takes minutes.',
        'Send the report with three plain-language points and one suggestion.',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'Move clean-up clients onto the monthly report.',
        'Learn Power BI basics and offer an interactive dashboard as an upgrade.',
        'Ask each client for one referral.',
      ] },
    ],
    outreach: {
      context: 'Email to an owner, with the sample report attached.',
      message: `Hi [Name],

I put together monthly reports for small businesses from the data they already have: sales from the till or online shop, who owes money and what's running low.

Attached is an example from sample data. For [Business name] I could clean up last month's export and produce the same one-page report for R[price], and then send it every month if it's useful.

Would you like to see what your numbers show?

[Your name]`,
    },
    resources: [
      { label: 'Power Query in Excel', url: 'https://support.microsoft.com/en-us/excel', note: 'Search “Power Query” in Excel help for official tutorials.' },
      { label: 'Power BI documentation', url: 'https://learn.microsoft.com/en-us/power-bi/', note: 'The next skill: free Power BI Desktop builds on your Excel knowledge.' },
      { label: 'POPIA (Information Regulator)', url: 'https://inforegulator.org.za/', note: 'Customer lists are personal information.' },
    ],
    pricing: 'R1 500 clean-up, then R800 a month (illustrative)',
    defaults: { pricePerCustomerCents: R(800), customersPerMonth: 2, costPerCustomerCents: 0, fixedMonthlyCents: 0, hoursPerCustomer: 3, startupCostCents: 0 },
    volumeLabel: 'Monthly report clients',
    volumes: [1, 2, 4],
    validate: 'Validate with 5 owners: ask which number they wish they knew each month. If nobody can name one, this offer needs a different customer type.',
    complements: ['spreadsheet-systems', 'reporting-dashboards', 'virtual-assistant'],
    incomeModel: 'Monthly retainer',
    playbook: 'business-client',
    challenges: [
      'Data exports are messier than expected the first time.',
      'Owners value insight, not tables: keep reports to one page.',
      'You handle customer data: keep it private and delete what you don’t need.',
    ],
    research: ['data analyst', 'data capturer'],
    reach: 'both',
    buildsOn: ['Excel', 'Administration', 'Bookkeeping'],
  },
  {
    key: 'social-media-graphics',
    name: 'Social media graphics and flyers for small businesses',
    category: 'Creative services',
    service: 'Design and content',
    summary: 'Design a month of on-brand social media posts, specials and flyers for local businesses, using Canva or design software they can’t make time for.',
    problem: 'Small businesses know they should post regularly but their posts look rushed, inconsistent or don’t go out at all.',
    customer: 'Restaurants, salons, gyms, churches, schools and shops that post on Facebook, Instagram or WhatsApp.',
    whyViable: 'Monthly content is recurring, the work is visible (you can show it before you’re paid much), and basic design skills are enough to start.',
    skills: ['Graphic design', 'Canva'],
    otherSkills: ['Short marketing copy', 'Photo editing', 'Consistent brand styling'],
    activities: ['Ongoing support', 'Marketing and content'],
    modes: ['local', 'remote', 'freelance'],
    difficulty: 'Beginner',
    startupCostCents: 0,
    costsNote: 'R0 with Canva’s free plan. A paid plan can come later, paid from income.',
    weeksToFirstIncome: 3,
    minHoursPerWeek: 4,
    ratings: { demand: 4, competition: 2, income: 2, recurring: 4, scalability: 2 },
    tools: ['Canva (free plan)', 'A brand-kit template per client', 'A shared folder for approvals'],
    knowledgeGaps: ['Making a simple brand kit (colours, fonts, logo use)', 'Planning a monthly content calendar', 'Image rights: only use licensed or client-owned photos'],
    showcase: { keywords: ['design', 'poster', 'flyer', 'brand'], advice: 'Show 9 posts for one (fictional) business in a consistent style: that’s what owners buy.' },
    stages: [
      { title: 'Prepare your service', tasks: [
        'Design a sample set of 9 posts and 1 flyer for a fictional local café in one consistent style.',
        'Define a package: for example 8 posts a month with one round of changes for R1 200.',
        'Prepare a one-page brand-kit form to collect logo, colours, photos and specials.',
      ] },
      { title: 'Find potential customers', tasks: [
        'List 20 local businesses whose pages post rarely or inconsistently.',
        'Note what each one is missing (no specials, no posts in weeks, blurry images).',
      ] },
      { title: 'Approach customers', tasks: [
        'Make one free sample post using their own logo and a real special they advertise, and send it with the message below.',
        'Contact 5 businesses a week; follow up once.',
        'Offer the first month at a lower price in exchange for a testimonial.',
      ] },
      { title: 'Deliver the service', tasks: [
        'Agree the monthly calendar in week one; design in batches.',
        'Send posts for approval in one shared folder; one round of changes.',
        'Invoice at the start of each month.',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'Add flyers, menus and event posters as extras.',
        'Ask for referrals from owners in the same street or centre.',
        'Raise prices for new clients after five clients.',
      ] },
    ],
    outreach: {
      context: 'Message the business’s published WhatsApp or page, with one sample post attached.',
      message: `Hi [Name],

I design social media posts for local businesses. I made a quick example using your [special/logo] (attached) to show what your posts could look like.

I can do a full month of posts like this, [8] designs in a consistent style, for R[price] a month, so your page stays active without you having to think about it.

Would you like to try a month?

[Your name]
[Portfolio link]`,
    },
    resources: [
      { label: 'Canva Design School', url: 'https://www.canva.com/designschool/', note: 'Free courses on layout and brand consistency.' },
      { label: 'Image rights', note: 'Use only the client’s own photos or properly licensed stock images.' },
      { label: 'Pricing check', note: 'Ask three local designers or agencies what a monthly social package costs, and position below them for small businesses.' },
    ],
    pricing: 'R1 000–R2 000 a month per client (illustrative)',
    defaults: { pricePerCustomerCents: R(1200), customersPerMonth: 2, costPerCustomerCents: 0, fixedMonthlyCents: 0, hoursPerCustomer: 5, startupCostCents: 0 },
    volumeLabel: 'Monthly clients',
    volumes: [1, 2, 4],
    validate: 'Validate with the free sample: if owners like it but won’t pay monthly, test once-off flyer and menu work instead.',
    complements: ['copywriting', 'product-photography', 'small-business-websites'],
    incomeModel: 'Monthly retainer',
    playbook: 'local-business',
    challenges: [
      'Getting approvals and photos from busy owners on time.',
      'Many people offer cheap design: consistency and reliability are what you sell.',
      'Endless change requests: agree one round per post.',
    ],
    research: ['graphic designer', 'social media'],
    reach: 'both',
    buildsOn: ['Photography', 'Communication'],
  },
  {
    key: 'copywriting',
    name: 'Website and marketing copy for small businesses',
    category: 'Creative services',
    service: 'Design and content',
    summary: 'Write clear website pages, product descriptions, profiles and newsletters for businesses whose text is missing, outdated or hard to read.',
    problem: 'Businesses lose enquiries because their website, listings or profiles don’t say clearly what they do, for whom and how to buy.',
    customer: 'Small businesses, guesthouses, online shops and professionals, locally and abroad; also web designers who need text for client sites.',
    whyViable: 'Good writing is a skill many people have from work (reports, emails, proposals). It needs no money to start, and can be sold locally and internationally.',
    skills: ['Writing', 'Communication'],
    otherSkills: ['Basic SEO wording', 'Interviewing a client about their business', 'Editing and proofreading'],
    activities: ['Client meetings'],
    modes: ['remote', 'online', 'freelance'],
    difficulty: 'Beginner',
    startupCostCents: 0,
    costsNote: 'R0: a word processor and a few samples.',
    weeksToFirstIncome: 4,
    minHoursPerWeek: 3,
    ratings: { demand: 3, competition: 2, income: 3, recurring: 2, scalability: 2 },
    tools: ['Google Docs or Word with suggestions mode', 'A short client questionnaire', 'A readability checker'],
    knowledgeGaps: ['Writing for the web (short, scannable, one action per page)', 'Basic SEO wording', 'Using AI writing tools honestly and checking every fact'],
    showcase: { keywords: ['writing', 'blog', 'content'], advice: 'Rewrite two real (public) pages as before-and-after samples; say clearly they are unsolicited examples.' },
    stages: [
      { title: 'Prepare your service', tasks: [
        'Rewrite the homepage of two public local business websites as before-and-after samples.',
        'Write a 10-question client questionnaire (who buys, why, what makes them different).',
        'Set prices per page (for example R600) and a 5-page website package.',
      ] },
      { title: 'Find potential customers', tasks: [
        'List 20 businesses whose websites or listings are unclear or outdated.',
        'Contact 5 web designers: they often need someone to write client text.',
      ] },
      { title: 'Approach customers', tasks: [
        'Send the message below with one rewritten paragraph of their own page.',
        'Contact 5 businesses a week and follow up once.',
        'Offer designers a referral fee or a reliable turnaround.',
      ] },
      { title: 'Deliver the service', tasks: [
        'Run the questionnaire as a 20-minute call.',
        'Deliver a draft, take one round of changes, then final text in their format.',
        'Check every fact, price and claim with the client before publishing.',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'Offer a monthly newsletter or blog post.',
        'Ask for a testimonial and referral.',
        'Build a niche (for example guesthouses or trades) and raise prices.',
      ] },
    ],
    outreach: {
      context: 'Email to the owner, with a short rewritten paragraph from their own website.',
      message: `Hi [Name],

I read [Business name]'s website and I think more visitors would get in touch if the first paragraph said more clearly what you offer and how to book. I rewrote it as an example:

"[your rewritten paragraph]"

I write website and marketing text for small businesses. A refreshed homepage costs R[price]. Happy to do the rest of the site too if you like the direction.

Kind regards,
[Your name]`,
    },
    resources: [
      { label: 'GOV.UK: writing for the web', url: 'https://www.gov.uk/guidance/content-design/writing-for-gov-uk', note: 'Free, excellent guidance on clear, scannable writing.' },
      { label: 'Upwork', url: 'https://www.upwork.com/', note: 'Read current copywriting posts to see what international clients ask for.' },
    ],
    pricing: 'R500–R900 per web page (illustrative)',
    defaults: { pricePerCustomerCents: R(3000), customersPerMonth: 1, costPerCustomerCents: 0, fixedMonthlyCents: 0, hoursPerCustomer: 10, startupCostCents: 0 },
    volumeLabel: 'Website projects a month',
    volumes: [1, 1, 3],
    validate: 'Validate with designers and owners: if they say “we just use AI for that”, focus on what AI can’t do well — interviewing the owner, local knowledge and checking facts.',
    complements: ['social-media-graphics', 'small-business-websites', 'virtual-assistant'],
    incomeModel: 'Once-off projects',
    playbook: 'business-client',
    challenges: [
      'Clients undervalue writing because AI tools exist: sell clarity and results, not words.',
      'Getting information out of busy owners takes time: use the questionnaire.',
      'International platforms are crowded; referrals from designers are a faster start.',
    ],
    research: ['copywriter', 'content writer'],
    reach: 'both',
    buildsOn: ['Communication', 'Marketing'],
  },
  {
    key: 'product-photography',
    name: 'Product photos for small online sellers',
    category: 'Creative services',
    service: 'Design and content',
    summary: 'Photograph products on clean backgrounds for small businesses selling online or on social media, using a phone or camera, a light box and editing apps.',
    problem: 'Small sellers lose sales because their product photos are dark, cluttered or inconsistent, and studio photographers are too expensive for them.',
    customer: 'Home bakers, crafters, clothing and beauty brands, and small shops selling on Instagram, WhatsApp, Takealot or their own site.',
    whyViable: 'Good photos visibly sell more, the cost to start is low, and sellers need new photos every time they add products.',
    skills: ['Photography', 'Photo editing'],
    otherSkills: ['Lighting basics', 'Consistent styling', 'Handling client products carefully'],
    activities: ['Client meetings'],
    modes: ['local', 'freelance'],
    difficulty: 'Beginner',
    startupCostCents: R(600),
    costsNote: 'About R600 for a light box or two lights and white backdrops, assuming you already have a decent phone or camera.',
    weeksToFirstIncome: 3,
    minHoursPerWeek: 4,
    ratings: { demand: 3, competition: 3, income: 3, recurring: 3, scalability: 2 },
    tools: ['A recent smartphone or camera', 'Light box or two LED lights', 'White and neutral backdrops', 'Snapseed or Lightroom Mobile (free tiers)'],
    knowledgeGaps: ['Soft, even lighting', 'Marketplace photo requirements (size, white background)', 'A simple delivery and usage agreement'],
    showcase: { keywords: ['photo', 'camera', 'shoot'], advice: 'Show before-and-after pairs of the same product: the seller’s photo and yours.' },
    stages: [
      { title: 'Prepare your service', tasks: [
        'Photograph 10 products you own on white and lifestyle backgrounds and edit them consistently.',
        'Define a package: for example 10 edited photos for R750, client drops off products.',
        'Write a one-page agreement: number of photos, turnaround, how the client may use them.',
      ] },
      { title: 'Find potential customers', tasks: [
        'List 20 small sellers on Instagram, Facebook Marketplace or local markets with weak photos.',
        'Visit one local craft or food market and note sellers who sell online too.',
      ] },
      { title: 'Approach customers', tasks: [
        'Offer to reshoot one product free and send the before-and-after with the message below.',
        'Contact 5 sellers a week and follow up once.',
        'Offer a launch discount for a first batch.',
      ] },
      { title: 'Deliver the service', tasks: [
        'Log every product received and returned.',
        'Shoot in batches, edit consistently and deliver in marketplace-ready sizes.',
        'Take payment on delivery (or a deposit for large batches).',
      ] },
      { title: 'Grow the opportunity', tasks: [
        'Offer a regular slot every time they add new stock.',
        'Ask for a testimonial and permission to use the photos in your portfolio.',
        'Approach small shops and restaurants for menu and catalogue photos.',
      ] },
    ],
    outreach: {
      context: 'Direct message to a seller, with one before-and-after of their own product.',
      message: `Hi [Name],

I love your [product]. I'm a local product photographer and I reshot one of your items to show how it could look online (before and after attached).

I do sets of 10 edited, marketplace-ready product photos for R[price]. Clear photos usually make it much easier for customers to choose.

Would you like to do a first batch?

[Your name]
[Portfolio link]`,
    },
    resources: [
      { label: 'Free editing apps', note: 'Snapseed or Lightroom Mobile (free tier) from your phone’s app store.' },
      { label: 'Takealot seller image guidelines', note: 'Check the image rules of the marketplace your client sells on before shooting.' },
      { label: 'Pricing check', note: 'Ask two local photographers for a product-photo quote and position below them for small sellers.' },
    ],
    pricing: 'R60–R100 per edited photo (illustrative)',
    defaults: { pricePerCustomerCents: R(750), customersPerMonth: 3, costPerCustomerCents: R(20), fixedMonthlyCents: 0, hoursPerCustomer: 3, startupCostCents: R(600) },
    volumeLabel: 'Batches a month',
    volumes: [1, 3, 6],
    validate: 'Validate with the free reshoot: if sellers like it but won’t pay, try market stalls and restaurants, who often need photos for menus and catalogues.',
    complements: ['social-media-graphics', 'copywriting'],
    incomeModel: 'Once-off projects',
    playbook: 'local-business',
    challenges: [
      'You are responsible for clients’ products while you have them.',
      'Lighting takes practice: shoot your own items first.',
      'Small sellers are price-sensitive: show the before-and-after.',
    ],
    research: ['photographer', 'product photography'],
    reach: 'local',
    buildsOn: ['Graphic design', 'Canva'],
  },
]
