# Ledgerline

A private, offline-first personal finance app. Track income, expenses, budgets, savings goals, investments and net worth, get rule-based insights from your own records, and explore side-income opportunities. Built for South Africa (ZAR, DD/MM/YYYY, Africa/Johannesburg).

**Your data never leaves your browser.** No account, no backend, no analytics. A strict Content-Security-Policy (`connect-src 'self'`) means the browser itself blocks any request to another server.

## Features

| Area | What works |
|---|---|
| Dashboard | Month / quarter / year views; income, expenses, net savings, savings rate, budget remaining, investments, net worth; income-split bar; income vs expenses and net-savings charts; category breakdown; recent transactions; upcoming recurring items; goal progress |
| Transactions | Income, expenses and transfers (transfers never count as income or spending); search and filters (type, category, essential, date range); edit, delete; CSV export |
| Recurring | Weekly to yearly schedules. Nothing posts automatically: each occurrence waits for you to record it (amount and date adjustable), skip, pause or delete |
| Income | Totals and trends, source breakdown, dependency on a single source |
| Expenses | Essential vs non-essential, category breakdown, month-on-month comparison with increases highlighted |
| Budgets | Overall and per-category monthly limits, progress, overspend, planned vs actual, and a savings-capacity estimate from your own recent months |
| Savings goals | Targets, dates, contributions and withdrawals, required monthly amount, your actual pace, projected completion, suggestions |
| Investments | Contributions, withdrawals (with optional realised gain), manual valuations with history, return %, unrealised vs realised gains, allocation, value trend |
| Net worth | Assets and liabilities with value history; investments included automatically; month-end trend |
| Insights | 11 deterministic rules (category changes, subscriptions, shortfalls, extra savings, savings-rate trend, non-essential share, savings potential based on your own best month, unusual payments, budget overspend, income concentration, goal pace, fixed commitments). Each states what, why, action, impact (actual vs potential) and the data used. No claims without the data to support them |
| Income opportunities | 9 curated ideas weighted toward software-development skills; save, set status, notes, your estimate; link real income and costs to see actual profit |
| Reports | Monthly income, monthly expenses, savings, investment performance, category spending, net worth trend; CSV export and print |
| Data | JSON backup (versioned), validated restore with merge or replace, duplicate detection, all-or-nothing writes, backup history and reminders, clear-all with typed confirmation, demo mode in a separate database |
| App | Installable PWA, works offline, light / dark / system theme, responsive down to phone width |

## Stack

React 19 · TypeScript (strict) · Vite 8 · Tailwind CSS 4 · shadcn/ui-style components on Radix UI · Lucide icons · Dexie.js (IndexedDB) · Recharts · Zustand (UI state only) · Zod · date-fns · vite-plugin-pwa · Vitest + fake-indexeddb · Geist font (bundled locally).

## Run locally

Requires Node.js 20 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 56 unit tests: money, recurring, calculations, insights, backup/restore
npm run build      # production build to dist/
npm run preview    # serve the production build
```

To try it with sample data, click **Explore with demo data** on the dashboard (or Settings → Demo mode). Demo data lives in a separate database; exiting demo mode returns you to your real records untouched.

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. On vercel.com, click **Add New… → Project**, then **Import** next to the repository.
3. Vercel detects Vite from `vercel.json`. Leave the defaults (build `npm run build`, output `dist`) and click **Deploy**.
4. Open the deployment URL, then install it: in Chrome, the install icon in the address bar; on iPhone, Share → **Add to Home Screen**.

No environment variables are needed. `vercel.json` sets the security headers and caching rules.

## Your data: read this

- **Stored only in this browser, on this device.** It doesn't sync between your laptop and phone, or between browsers.
- **Each web address has separate storage.** Data entered on `localhost` won't appear on your Vercel URL. Move it with Settings → Download full backup, then Restore from backup on the other one.
- **Not encrypted.** Anyone with access to your browser profile can read it.
- **You are responsible for backups.** Clearing site data, resetting the browser or losing the device without a backup loses everything. Keep backup files somewhere else (cloud storage, email to yourself). The app reminds you when your last backup is older than the interval you choose.
- Safari can delete storage for sites you haven't visited in about 7 days. Installing the app to your home screen avoids this; the app also requests persistent storage (status shown in Settings).

## How the numbers work

All money is stored as integer cents; no floating-point arithmetic touches amounts.

- Net savings = income − expenses (transfers excluded)
- Savings rate = net savings ÷ income × 100, shown as "—" when income is zero
- Budget remaining = budget − actual spending
- Net contributions = contributions − withdrawals
- Return = (current value − net contributions) ÷ net contributions × 100, "—" when net contributions ≤ 0
- Unrealised gain = total gain − realised gains you recorded on withdrawals
- Net worth = assets + investment values − liabilities
- Moving money into a goal or investment is an allocation of savings, not an expense, so nothing is counted twice. Don't also record it as an expense.

## Project structure

```
src/
  db/          Dexie database + version history, Zod schemas (types and backup validation), write helpers, default categories
  lib/         Pure logic: money, dates, recurring, calc, insights, backup, csv, opportunities catalogue, demo data
  components/  UI kit (components/ui), shell/navigation, charts, transaction form/table/recurring
  pages/       One file per section
  test/        Vitest suites
docs/ARCHITECTURE.md   Architecture, schema, calculation and backup design
```

## Known limitations

- No sync between devices (by design: no backend). Backups are the transfer mechanism.
- Investment and asset values are entered manually; there are no live prices.
- Budgets are standing monthly limits. Changing one also changes how past months compare against it.
- Currency setting changes display only; amounts aren't converted, and there's no multi-currency per transaction.
- No bank statement import yet; CSV is export-only.
- The native date picker's display format follows your operating system's locale; the app shows DD/MM/YYYY beneath every date field and everywhere else.
- Insights are rule-based heuristics, not financial advice.

## Ideas for later

- Import bank statement CSVs (FNB, Capitec, Standard Bank, Absa, Nedbank formats) with duplicate detection
- Optional password-encrypted backups (Web Crypto, AES-GCM)
- Budget history per month
- Split transactions and per-account balances
- Optional AI assistant: explicit opt-in, a preview of the exact summary to be shared (never raw transactions), sent through a serverless function that holds the API key
