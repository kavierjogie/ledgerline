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
- **Score (0–100):** built around getting a FIRST paying customer: skills 25, reaching a first customer 15
  (`lib/offers.ts` access rating), cost 10, speed 10, time 10, demand evidence 10, ease 5, recurring 5,
  competition 5, income 3, scalability 2, plus stated personal adjustments. Earning potential counts least.
- **Three picks**, always different opportunities: *most realistic first customer* (adds customer access) (skills, cost, ease, demand,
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
- The demand factor (weight 10) uses the classified evidence confidence (§9a): strong 1, moderate 0.7, limited 0.4; job adverts checked with nothing found 0.1. Without any evidence, the catalogue's 1–5 estimate is used at 40% and labelled as an estimate, so any real evidence outranks it.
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

## 9a. Demand evidence, validation and the journey (`lib/evidence.ts`, `lib/journey.ts`, `lib/offers.ts`)

- **Four categories**, each stating what it shows and does not show: employment (job adverts: indirect),
  freelance (client requests: direct), small-business (businesses outsourcing it, competing providers:
  direct), market signals (reports, trends: indirect). Live job adverts are always employment evidence.
- **User-recorded evidence:** stored in `settings` as `evidence:<catalogKey>` (Zod-validated, https link
  required, optional listing date and advertised price). Nothing is generated or fetched for these.
- **Confidence per scope (local / remote, never mixed):** strong = direct evidence from ≥ 2 distinct
  websites; moderate = 1; limited = indirect only; none = insufficient. Hosts are de-duplicated so one site
  repeated never inflates it. Items older than 180 days (job adverts older than 30) are shown but not counted.
  The opportunity's `reach` picks which scope counts; missing local evidence is stated as a limitation.
- **Validate the demand:** four separate steps: a problem exists (any non-employment evidence or an
  interested lead), customers are searching (freelance requests or interested leads), willing to pay (a lead
  asked for a quote, or an advertised budget, labelled as not confirmed), confirmed sales (a paying lead or
  recorded income). Competitors or job adverts alone never validate.
- **Validation tracker:** prospects gained optional `source`, `contactedOn`, `response` (older leads stay
  valid; no schema version change). Totals: leads, contacted, responded, interested, asked for a quote, paying.
- **Journey:** Discover → Research → Validate → First customer → Repeat business → Additional income, derived
  only from tracking, recorded evidence, leads and income. Shown in the guide and on each tracked card.
- **Offers:** every catalogue item has a deliverable, a starter package, a customer-access rating (1–5) with
  reason, a recurring version and related services. A pricing-research method separates advertised prices
  from confirmed payments and warns that international rates may not apply locally.

## 8. Limitations

- Per browser profile and origin; no sync. Not encrypted.
- Projections assume items are paid on schedule; they are not a bank balance.
- Opportunity figures are rough ranges, not promises. Recommendations are not financial advice.
- Only job adverts are fetched automatically. Freelance, small-business and market evidence must be recorded by the user (no reliable, legal free feed); the guide links to searches, which are not evidence.
- User-recorded evidence is per catalogue opportunity; your own custom ideas don't have an evidence panel yet.
