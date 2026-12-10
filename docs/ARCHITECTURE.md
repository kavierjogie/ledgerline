# Ledgerline — Architecture

Local-first personal finance PWA. No backend, no accounts, no network calls with financial data.

## 1. Architecture

```
React UI (pages/, components/)
   │  useLiveQuery (dexie-react-hooks) → re-renders when IndexedDB changes
   ▼
Pure domain logic (src/lib/*.ts) — money, dates, periods, recurring,
   calculations, insights, backup. No React, no DB → unit-tested with Vitest.
   ▼
Data layer (src/db/) — Dexie database, typed tables, schema versions,
   repository helpers that stamp ids/timestamps and run multi-table writes
   inside db.transaction().
   ▼
IndexedDB (browser profile)            localStorage: theme + "demo mode" flag only
```

- **State:** Dexie live queries are the source of truth for records. Zustand holds UI state only
  (the selected dashboard period). No duplicated record cache to drift out of sync.
- **Demo mode:** a *separate* IndexedDB database (`ledgerline-demo`). Switching mode swaps the
  database the app opens. Resetting demo data never touches `ledgerline`.
- **Offline:** vite-plugin-pwa precaches the app shell; fonts are bundled (no Google Fonts call).
- **Future AI:** insights are produced by `lib/insights.ts` as structured objects. A future AI
  feature would receive an explicit, user-previewed *summary* object, sent through a serverless
  proxy holding the key. Nothing in v1 calls out.

## 2. Dexie schema (v1)

All money is **integer cents** (`amountCents: number`, always ≥ 0; direction comes from `kind`).
All calendar dates are `YYYY-MM-DD` strings in Africa/Johannesburg; timestamps are ISO strings.
Ids are `crypto.randomUUID()` so merges across devices/backups don't collide.

| Table | Indexes | Purpose |
|---|---|---|
| `transactions` | `id, kind, date, categoryId, recurringId, opportunityId, [kind+date]` | kind = income / expense / transfer. Expense adds paymentMethod, essential. |
| `recurring` | `id, kind, nextDueDate` | Rules: startDate, frequency, nextIndex, nextDueDate, active, template fields. |
| `categories` | `id, kind, name` | Defaults (stable ids, e.g. `exp-groceries`) + custom. Archivable, never hard-deleted while used. |
| `budgets` | `id, &categoryId` | Monthly limit per category; `categoryId = "__overall__"` for the overall budget. |
| `goals` | `id` | Savings goals: target, optional target date. |
| `goalContributions` | `id, goalId, date` | Positive = contribution, negative = withdrawal from the goal. |
| `investments` | `id, type` | Name, type, notes. |
| `investmentFlows` | `id, investmentId, date` | contribution / withdrawal (+ optional recorded realised gain). |
| `investmentValuations` | `id, investmentId, date` | Manual value snapshots. Current value = latest snapshot. |
| `balanceItems` | `id, kind` | Assets & liabilities (cash, property, vehicle / credit card, loan…). |
| `balanceValuations` | `id, itemId, date` | Value history → net worth trend. |
| `opportunities` | `id, status` | Saved side-income ideas + status + notes + estimated revenue. |
| `settings` | `key` | Currency, backup reminder interval, last backup, etc. |
| `backupLog` | `id, createdAt` | History of exports. |

Relationships: transaction → category, → recurring rule, → opportunity (actual side income/costs).
Goal contributions → goal. Flows/valuations → investment. Valuations → balance item.

**Versioning:** `db.version(1).stores(...)`. Future changes add `db.version(n).stores(...).upgrade(tx => …)`.
Backups carry `schemaVersion`; `lib/backup.ts` has a `migrateBackup()` chain so old backup files
upgrade before validation.

## 3. Calculations (`src/lib/calc.ts`, all integer cents)

- **Net savings** = Σ income − Σ expenses in the period. Transfers are excluded from both.
- **Savings rate** = net savings / income × 100; returns `null` when income is 0 (shown as "—").
- **Budget remaining** = budget − actual spending in category for the month (negative = over).
- **Net contributions** = Σ contributions − Σ withdrawals.
- **Total return %** = (current value − net contributions) / net contributions × 100; `null` when net
  contributions ≤ 0.
- **Total gain** = current value − net contributions. **Realised gain** = sum of gains the user
  records on withdrawals. **Unrealised** = total gain − realised.
- **Net worth** = assets + investment values − liabilities.
- **No double counting:** moving money into savings goals or investments is *not* an expense; it
  is an allocation of net savings. There is no "Investments" expense category. Transfers between
  accounts use `kind: "transfer"` and are ignored by income/expense totals.
- **Recurring:** occurrence *n* = start + n × frequency, always computed from the start date so
  31st-of-month rules don't drift. Monthly equivalent: weekly ×52/12, fortnightly ×26/12,
  quarterly ÷3, yearly ÷12 (rounded to the cent).
- **Goal projection:** required/month = ceil(remaining / months left); pace = average contributions
  over the last 3 months → projected completion month.
- **Savings capacity:** average and lowest monthly surplus over the last complete months with data.

## 4. Backup & restore

- **Export:** `{ app: "ledgerline", schemaVersion, exportedAt, recordCounts, data: { …every table } }`.
  Logged in `backupLog`; updates "last backup".
- **Restore:** parse JSON → check `app` and `schemaVersion` (reject newer, migrate older) → Zod
  validates every record → duplicate analysis: same id identical (skip), same id different
  (conflict), different id but same date+amount+name+kind (likely duplicate) → preview → user
  picks **Merge** (adds new records, keeps existing on conflict, optionally skips likely
  duplicates) or **Replace** (typed confirmation, offers a safety export first). All writes run in
  one Dexie `rw` transaction across every table: all-or-nothing.
- **CSV:** transactions export, plus every report table.
- **Reminders:** banner when never backed up (and data exists) or last backup older than the
  chosen interval (default 14 days). `navigator.storage.persist()` requested to lower eviction risk.

## 5. Limitations

- IndexedDB is per browser profile and per origin: no sync between devices or between
  `localhost` and the Vercel URL. Backups are the only way to move data.
- Not encrypted. Anyone with access to the browser profile can read it.
- Clearing site data, uninstalling the browser or losing the device without a backup loses data.
  Safari may evict storage for sites not visited in ~7 days unless installed as a PWA.
- Investment values are manual, not live prices.
- Budgets are standing monthly limits; changing one changes historical comparisons.
- Insights are rule-based heuristics, not financial advice.

## 6. Implementation order

1. Foundation: tooling, strict TS, design tokens, UI kit, layout, Dexie schema, money/date utils + tests.
2. Core: categories, transactions (income/expense/transfer), recurring rules, dashboard.
3. Planning: budgets + savings capacity, goals, investments, assets/liabilities, net worth.
4. Intelligence: insights engine (+ tests), opportunities catalogue and tracking.
5. Reliability: reports, CSV, JSON backup/restore (+ tests), reminders, clear data, demo mode, PWA.
6. Production build, browser verification, Vercel config, docs.
