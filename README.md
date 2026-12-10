# Ledgerline

A private, offline-first cash-flow and income-growth planner for one person with one main income. Record your income sources and recurring commitments once, see what's left each month, and plan realistic ways to earn more with the skills you already have. Built for South Africa (ZAR, DD/MM/YYYY, Africa/Johannesburg).

**Your data never leaves your browser.** No account, no backend, no analytics. A strict Content-Security-Policy (`connect-src 'self'`) means the browser itself blocks any request to another server.

## Sections

| Section | What it does |
|---|---|
| Dashboard | Expected monthly income, recurring expenses, what's left after recurring commitments (clearly not a bank balance), committed %, an optional savings-capacity estimate, a step chart of this or next month's cash flow, upcoming payments, next income date, largest expenses, income breakdown, and rule-based recommendations |
| Income | Income sources with amount, frequency (weekly to annually), payment date, description, active/paused. Monthly and annual totals, share per source, dependence on the main source. Occasional additional income can be logged without keeping a full transaction history |
| Recurring expenses | Name, amount, category, frequency, next payment date, essential flag, notes, active/paused. Monthly equivalents, monthly and annual commitments, high-cost and recent-change highlights, upcoming payments marked *expected* until you optionally confirm them |
| Income opportunities | Ten ideas ranked by fit with your skills, start-up cost, time to start, profitability, difficulty, fit alongside a job and recurring potential. Each shows the problem, target customer, first customer, ZAR pricing, potential revenue (not profit), difficulty, time and a first step. Track status (researching → planning → in progress → earning / abandoned), notes, and real income and direct costs to see actual profit |
| Settings | Backup and restore, everyday-spending estimate, your skills, expense categories, theme, demo mode, data from removed features, clear all data |

What it deliberately does **not** do: track individual purchases, category budgets, investments, net worth, savings goals or detailed reports. Insights only use data you entered, and say so.

## Stack

React 19 · TypeScript (strict) · Vite 8 · Tailwind CSS 4 · shadcn/ui-style components on Radix UI · Lucide icons · Dexie.js (IndexedDB) · Recharts · Zod · date-fns · vite-plugin-pwa · Vitest + fake-indexeddb · Geist font (bundled locally).

## Run locally

Requires Node.js 20 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests: money, recurring, cash flow, insights, opportunities, migration, repo, backup
npm run build      # production build to dist/
npm run preview    # serve the production build
```

To try it with sample data, use Settings → Demo mode. Demo data lives in a separate database; exiting demo mode returns you to your real records untouched.

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. On vercel.com, click **Add New… → Project**, then **Import** next to the repository.
3. Leave the defaults (build `npm run build`, output `dist`) and click **Deploy**.
4. Install it: in Chrome, the install icon in the address bar; on iPhone, Share → **Add to Home Screen**.

No environment variables are needed. `vercel.json` sets the security headers and caching rules.

## Your data: read this

- **Stored only in this browser, on this device.** It doesn't sync between devices or browsers.
- **Each web address has separate storage.** Move data with Settings → Download full backup, then Restore from backup on the other one.
- **Not encrypted.** Anyone with access to your browser profile can read it.
- **You are responsible for backups.** The app reminds you when your last backup is older than the interval you choose.
- Safari can delete storage for sites you haven't visited in about 7 days. Installing the app avoids this.

## How the numbers work

All money is stored as integer cents.

- Monthly equivalent = annual amount ÷ 12, where annual = amount × 52 (weekly), 26 (fortnightly), 12 (monthly), 4 (quarterly) or 1 (annually). R100 weekly ≈ R433,33/month; R1 200 quarterly = R400; R600 annually = R50.
- Left after recurring commitments = monthly income − monthly recurring expenses. Paused items are excluded.
- Committed % = recurring expenses ÷ income.
- Savings capacity = left after commitments − your everyday-spending estimate (only shown once you enter one).
- The month cash-flow chart uses actual payment dates, so a month with five weekly payments shows five.
- Confirming a payment only marks it as happened; it never adds to the totals, so nothing is counted twice.
- Opportunity profit = income recorded against it − direct costs recorded against it.

## Upgrading from the earlier version

Opening the app upgrades the database in place (schema v2). Recurring rules keep their history, confirmed occurrences are linked to their schedule, and opportunity statuses map to the new set. Data from removed features (budgets, goals, investments, net worth, individual transactions) is **kept**, still included in backups, and listed under Settings → Data from removed features, where you can download it or remove it with a typed confirmation. Older backup files are migrated on restore.

## Project structure

```
src/
  db/          Dexie database + versions, Zod schemas, write helpers, default categories
  lib/         Pure logic: money, dates, recurring, cashflow, insights, opportunities, migrate, backup, demo data
  components/  UI kit (components/ui), shell, charts, recurring item forms and lists
  pages/       Dashboard, Income, Expenses, Opportunities, Settings
  test/        Vitest suites
docs/ARCHITECTURE.md   Architecture, schema, calculations, migration and backup design
```

## Known limitations

- No sync between devices (by design). Backups are the transfer mechanism.
- Projections assume recurring items are paid on schedule; they are not a bank balance.
- Opportunity pricing and revenue are rough South African market ranges, not promises.
- The native date picker's display format follows your operating system; the app shows DD/MM/YYYY everywhere else.
- Recommendations are rule-based, not financial advice.
