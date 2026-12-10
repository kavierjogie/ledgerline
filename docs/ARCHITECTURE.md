# Ledgerline — Architecture

Local-first cash-flow and income-growth planner PWA. No backend, no accounts, no network calls with financial data.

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

## 2. Dexie schema (v2)

All money is integer cents (≥ 0; direction comes from `kind`). Calendar dates are `YYYY-MM-DD`
in Africa/Johannesburg. Ids are `crypto.randomUUID()`.

| Table | Indexes | Purpose |
|---|---|---|
| `recurring` | `id, kind` | Income sources and recurring expenses: name, amount, frequency, startDate (schedule anchor), category, essential, notes, active, previousAmountCents/amountChangedOn (last change). |
| `transactions` | `id, kind, date, categoryId, recurringId, opportunityId, [kind+date], [recurringId+occurrence]` | Three uses only: a confirmation of a scheduled occurrence (`recurringId` + `occurrence`), occasional additional income (income, no `recurringId`), and opportunity income/costs (`opportunityId`). |
| `categories` | `id, kind, name` | Expense categories (defaults + custom). |
| `opportunities` | `id, status` | Saved ideas: catalogue key or custom fields, status, notes. |
| `settings` | `key` | Backup reminder, last backup, everyday-spending estimate, skills. |
| `backupLog` | `id, createdAt` | History of exports. |
| Legacy tables | unchanged | `budgets`, `goals`, `goalContributions`, `investments`, `investmentFlows`, `investmentValuations`, `balanceItems`, `balanceValuations`: kept, backed up, removable only from Settings with typed confirmation. |

## 3. Migration v1 → v2 (`lib/migrate.ts`)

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

## 6. Opportunity ranking (`lib/opportunities.ts`)

Ten catalogue items, each scored 1–5 on investment, speed, profit, ease, side-job fit and
recurring potential, plus skill fit = 1 + 4 × (matched ÷ required skills) against the skills set
in Settings. Weighted (skill fit 2, speed/profit/side fit/recurring 1.5, investment/ease 1) and
scaled to 0–100.

## 7. Backup & restore

- **Export:** `{ app: "ledgerline", schemaVersion, exportedAt, recordCounts, data: { …every table } }`,
  including legacy tables.
- **Restore:** check app and version (reject newer, migrate older through `migrateBackup`) → Zod
  validates every record → duplicate analysis → preview → Merge or Replace (typed confirmation,
  safety export offered). All writes in one transaction: all-or-nothing.

## 8. Limitations

- Per browser profile and origin; no sync. Not encrypted.
- Projections assume items are paid on schedule; they are not a bank balance.
- Opportunity figures are rough ranges, not promises. Recommendations are not financial advice.
