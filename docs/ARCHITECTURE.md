# Ledgerline — Architecture

Local-first cash-flow and income-growth planner PWA. No accounts, no database, no network calls with financial data. One small same-origin function, `/api/research`, provides market evidence (§9).

## 1. Architecture

```
React UI (pages/, components/)
   │  useLiveQuery (dexie-react-hooks) → re-renders when IndexedDB changes
   ▼
Pure domain logic (src/lib/*.ts) — money, dates, recurring schedules, cash flow,
   insights, opportunity ranking, migration, backup. No React, no DB → unit-tested.
   ▼
Data layer (src/db/) — Dexie database, schema versions, repository helpers that
   stamp ids/timestamps and run multi-table writes inside db.transaction().
   ▼
IndexedDB (browser profile)            localStorage: theme + "demo mode" flag only
```

- **State:** Dexie live queries are the source of truth. No separate store.
- **Demo mode:** a separate IndexedDB database (`ledgerline-demo`). Real records are never touched.
- **Offline:** vite-plugin-pwa precaches the app shell and every route chunk; fonts are bundled.
  Updates prompt with a Reload toast.

## 2. Dexie schema (v4)

All money is integer cents (≥ 0; direction comes from `kind`). Calendar dates are `YYYY-MM-DD`
in Africa/Johannesburg. Ids are `crypto.randomUUID()`.

| Table | Indexes | Purpose |
|---|---|---|
| `recurring` | `id, kind` | Income sources and recurring expenses: name, amount, frequency, startDate (schedule anchor), category, essential, notes, active, previousAmountCents/amountChangedOn (last change). |
| `transactions` | `id, kind, date, categoryId, recurringId, opportunityId, [kind+date], [recurringId+occurrence]` | Three uses only: a confirmation of a scheduled occurrence (`recurringId` + `occurrence`), occasional additional income (income, no `recurringId`), and opportunity income/costs (`opportunityId`, optional `customer` on income and `startup` flag on costs). |
| `categories` | `id, kind, name` | Expense categories (defaults + custom). |
| `opportunities` | `id, status` | Opportunities being pursued: catalogue key or custom fields, category, status, startedOn, target income, tasks (with deadlines and details), hours, notes, `outstanding` payments and `prospects` (the user's own leads). |
| `settings` | `key` | Backup reminder, last backup, everyday-spending estimate, income profile, `savedOpportunities` (catalogue keys), `milestoneReviews`. All validated with Zod on read. |
| `backupLog` | `id, createdAt` | History of exports. |
| Legacy tables | unchanged | `budgets`, `goals`, `goalContributions`, `investments`, `investmentFlows`, `investmentValuations`, `balanceItems`, `balanceValuations`: kept, backed up, removable only from Settings with typed confirmation. |

## 3. Migrations (`lib/migrate.ts`)

v2 → v3 renames the opportunity status `planning` to `preparing`. v3 → v4 sets `startedOn` from each
opportunity's creation date; every other v4 field is optional. Each step is shared by the Dexie
upgrade and backup restore.

### v1 → v2

One pure function, `migrateV1toV2`, used by both the Dexie `version(2).upgrade` and backup restore:

- Recurring rules drop the stored `nextIndex`/`nextDueDate`; schedules are derived from `startDate`.
- Each rule's existing linked transactions (sorted by date) get `occurrence` = the matching
  scheduled date, so history stays attached.
- Opportunity statuses: planned → planning; active → earning if it has linked income, else
  in progress; completed → earning if it has income, else abandoned with a note recording
  the earlier status.
- Missing default categories are added. Nothing is deleted. Running it twice changes nothing.

## 4. Calculations (`lib/recurring.ts`, `lib/cashflow.ts`)

- Occurrence *n* = start + n × frequency, always from the start date so month-end dates don't drift.
- Annual = amount × {weekly 52, fortnightly 26, monthly 12, quarterly 4, annually 1};
  monthly equivalent = round(annual ÷ 12). Totals sum exact annual amounts before dividing.
- Paused rules are excluded everywhere. Confirmations never add to totals (no double counting).
- Left after commitments = monthly income − monthly expenses; committed % = expenses ÷ income;
  savings capacity = remaining − everyday-spending estimate (null without an estimate).
- Income breakdown adds "Additional income (12-month average)" = last 12 months' extra income ÷ 12.
- Month projection walks real occurrences in date order from R0 on the 1st, returning the running
  position, month-end position and lowest point (with date).
- "High cost" = an active expense costing ≥ 10% of monthly income. "Changed" = amount changed in
  the last 12 months.
- Opportunity results: revenue, direct costs, profit from transactions linked to it.

## 5. Insights (`lib/insights.ts`)

Deterministic rules over stored data only; each returns a title, explanation and the data it used:
no income recorded, over-committed, high commitment share (≥ 50% info, ≥ 70% warning),
non-essential items, recent increases, shortfall before payday (projection dips below zero),
income concentration (≥ 80% from one source), opportunity profit or loss. No claims about
spending the app doesn't track.

## 6. Income opportunities (`lib/opportunities.ts`, `lib/opportunityCatalog.ts`, `lib/acquisition.ts`, `lib/milestones.ts`)

- **Catalogue:** 20 curated opportunities in seven categories (admin and data services, creative
  services, small business websites, business automation, custom software, digital products, other income), each with a staged plan, challenges,
  income model, first-contact message and a first-customer playbook. Figures are illustrative.
- **Score (0–100):** weighted factors (skills 25, cost 15, speed 15, time 10, demand 10, ease 5,
  competition 5, income 5, recurring 5, scalability 5) plus stated personal adjustments.
- **Three picks**, always different opportunities: *best to start now* (skills, cost, ease, demand,
  hours, speed, plus score), *fastest route to first income* (shortest time to first payment among
  those with ≥ 50% skill fit), *best long-term potential* (recurring + scalability + income, tempered
  by score).
- **Discover filters:** category, start-up cost, difficulty, hours, income model, short term
  (first income ≤ 6 weeks) vs longer term (digital products always longer term).
- **First-customer playbooks:** five (local businesses, business clients, learners, freelance,
  product buyers), each with five steps and follow-up / interested-reply / proposal templates. The
  current step comes from the user's furthest lead. Ledgerline never invents leads.
- **Milestones:** R500 → R2 000 → R5 000 cumulative additional income received (income without a
  recurring source, dated ≤ today) — the same entries as Income → Additional income, so nothing is
  double-counted. Outstanding payments only count once marked received, which creates the income
  entry and removes the outstanding item in one transaction. Expenses = opportunity costs;
  net = received − expenses. Completion date = the day the running total reached the threshold.
- **Next action:** overdue payment → start/decide (nothing active) → next playbook step (no income
  yet) → more customers (R2 000) → recurring offer (R5 000) → next task.

## 6a. Skills, learning paths and evidence in the score

- Skills match by words, not exact strings: “Excel” = “Microsoft Excel”, “HTML” = “HTML and CSS”, but “R” ≠ “React”.
- Each catalogue item lists `buildsOn` skills. Having one while missing a core skill adds +5 and shows a learning path (“you know Excel, so Power BI is quicker to learn”).
- The demand factor (weight 10) uses the live-evidence value when research exists (strong 1, moderate 0.7, limited 0.35, none 0.1). Without it, the catalogue's 1–5 estimate is used at 80% and labelled unverified, so checked opportunities can outrank unchecked ones.
- New users start with an empty profile (`DEFAULT_PROFILE`) and a quick-start; the sample developer profile (`DEMO_PROFILE`) is used only by demo mode and tests.

## 7. Backup & restore

- **Export:** `{ app: "ledgerline", schemaVersion, exportedAt, recordCounts, data: { …every table } }`,
  including legacy tables.
- **Restore:** check app and version (reject newer, migrate older through `migrateBackup`) → Zod
  validates every record → duplicate analysis → preview → Merge or Replace (typed confirmation,
  safety export offered). All writes in one transaction: all-or-nothing.

## 9. Market research (`api/research.ts`, `lib/research.ts`)

**Research → analyse → recommend.** Research is raw evidence from sources; analysis is deterministic
rules in the app; recommendations use the analysis. Nothing is generated by an LLM, so nothing can be invented.

- **Request:** `GET /api/research?country=ZA&q=excel&q=spreadsheet`: 1–3 catalogue phrases and a
  country code, nothing else (anything more is rejected with 400). Same origin, so the CSP is unchanged.
- **Sources:** Adzuna (local adverts, last 30 days, needs `ADZUNA_APP_ID`/`ADZUNA_APP_KEY` server-side,
  19 countries) and Jobicy (remote adverts, last 60 days, applicant-location regions; page cap 100
  shown as “100+”). Each result carries status (`ok` / `unavailable` / `error`) and a note; upstream
  failures never fail the whole request. Remotive was evaluated and rejected: its free feed ignores the search.
- **Caching:** `s-maxage=86400` on good answers, 300 s when a source errored.
- **Storage:** results are Zod-validated (only `https://` links) and saved in `settings` as
  `research:<country>:<catalogKey>`, so they work offline, travel in backups, and show their retrieval date.
- **Analysis (`assessDemand`):** local level from the strongest phrase's advert count (≥100 strong,
  ≥25 moderate, ≥1 limited); international level from adverts open to the user's country or anywhere
  (≥15 / ≥5 / ≥1). Only the scopes that match the opportunity's `reach` count. Confidence: high = two
  relevant sources at moderate or better, medium = one, low otherwise. No usable source = exploratory.
  Older than 30 days = stale. Every assessment lists its limitations.
- **Labels in the UI:** verified evidence (source counts and adverts), market observation (derived
  level), estimate (catalogue pricing/costs), suggestion (the plan).
- **Failure:** offline, not deployed (404), source errors and invalid responses each give a plain message;
  the score falls back to the labelled estimate. Financial features never call the network.

## 8. Limitations

- Per browser profile and origin; no sync. Not encrypted.
- Projections assume items are paid on schedule; they are not a bank balance.
- Opportunity figures are rough ranges, not promises. Recommendations are not financial advice.
- Evidence is job adverts only; freelance marketplaces and directories have no free API (shown as manual-check links).
