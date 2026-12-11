# Ledgerline — audit and improvement plan (December 2026)

## 1. What is already good (kept as is)

- **Financial awareness** is solid and matches the vision: recurring income and expenses, occasional
  additional income, monthly equivalents in integer cents, month projection, upcoming payments,
  dependence on the main income, rule-based insights. Tested (`cashflow`, `recurring`, `insights`).
- **Privacy architecture**: IndexedDB only, no accounts, strict CSP (`connect-src 'self'`), Zod
  validation on every read and restore, demo mode in a separate database, backup/restore with migrations.
- **Execution side** of opportunities: tracker statuses, tasks from staged plans, first-customer
  playbooks driven by the user's own leads, outstanding payments, R500 → R2 000 → R5 000 milestones
  counted only from money actually received, "next action" engine, reassessment warnings.
- **Transparent scoring**: every factor and adjustment carries a plain-language reason.

## 2. Gaps against the vision

| Area | Finding | Severity |
|---|---|---|
| Research | There is **no market research at all**. "Demand" is a hand-set 1–5 rating in the catalogue. The UI says so honestly, but the core differentiator does not exist. | Critical |
| Audience | The 14 catalogue items are all developer services (websites, automation, custom software, tutoring code). Someone with Excel, admin, design, writing or photography skills gets nothing relevant. | Critical |
| First run | `DEFAULT_PROFILE` is the author's own CV (18 developer skills, named projects). Every new user is scored as that person. | Critical |
| Geography | No country or location anywhere. Everything assumes South Africa. | High |
| Skill matching | Exact name match only: "Microsoft Excel" does not match "Excel". | High |
| Learning paths | Missing skills are listed, but nothing shows how an existing skill leads to a new one (Excel → Power BI). | Medium |
| Navigation | Discover, My opportunities and Profile are tabs inside one "Income opportunities" page. | Medium |
| Dashboard | Shows milestones but no opportunity suggestion or next action. | Medium |
| Progress | Only money milestones; the earlier "firsts" (first lead contacted, first customer) aren't celebrated. | Low |

## 3. Key decision: how to do genuine research without weakening privacy

The app has no backend, and the CSP blocks every other origin. Research needs live data, and data
API keys must never ship to the browser. **The smallest secure solution is one same-origin Vercel
function, `/api/research`**:

- Same origin, so the **CSP stays exactly as it is** (`connect-src 'self'`).
- The browser sends **only catalogue search phrases and a country code**. No profile, no skills
  list, no money. The function rejects anything else (strict validation, max 3 phrases).
- Sources, both free:
  - **Adzuna** job-search API: live job listings in the user's country (ZA and 18 others), last 30
    days, count and sample listings with links. Needs a free key, held server-side (`ADZUNA_APP_ID`,
    `ADZUNA_APP_KEY`).
  - **Jobicy** public API: international remote listings, with how many are open to applicants in
    the user's country or anywhere. No key; credit and links to the original adverts as its terms require.
    (Remotive was tried first and rejected during testing: its free feed ignores the search term and
    returns the same 14 adverts for every query, so its "counts" would have been meaningless.)
- Responses are cached at the edge for 24 h, so free sources are called rarely.
- Results are stored locally (settings table, Zod-validated) with the retrieval date, so evidence
  stays readable offline and is flagged as stale after 30 days.
- If the function or a source is unavailable, the app says so and falls back to **unverified
  catalogue estimates**, clearly labelled. Financial features never depend on it.

**Analysis is deterministic, not an LLM.** Evidence → demand level → confidence is a small set of
stated rules (`lib/research.ts`), so nothing is invented and every conclusion traces to a source.
An LLM could later write friendlier summaries from the same evidence, but it adds cost, a key and a
fabrication risk without adding evidence, so it is deliberately not included.

**Known limits, stated in the app:** job listings show employer hiring demand, not freelance-client
demand; freelance marketplaces (Upwork, Fiverr) and business directories have no free public APIs,
so they appear as "check it yourself" links, never as counted evidence.

## 4. Plan (in order of user value)

Essential:
1. **Profile**: country + general area; empty starting profile with a short "what can you do?"
   onboarding (common-skill quick picks); word-based skill matching; the author's profile moves to demo data.
2. **Catalogue for everyone**: add opportunities for Excel, admin, data, design, writing and
   photography skills, each with research phrases, reach (local / international / both) and the
   skills it builds on (learning paths).
3. **Research → analyse → recommend**: the function, local evidence storage, the demand analysis,
   and the score's demand factor using live evidence when present (labelled as an estimate when not).
4. **Evidence UI**: per opportunity, evidence split into *verified evidence* (sources, counts,
   listings, dates), *market observation* (derived demand and confidence), *estimates* (pricing,
   costs) and *suggestions* (the plan), local vs international, limitations.
5. **Navigation**: Dashboard · Income · Expenses · Discover · My opportunities · Settings.
6. **Dashboard**: one "grow your income" card: next action, best match, milestone progress.
7. **Progress firsts**: first opportunity started, lead contacted, paying customer, R500, repeat customer.

Optional (not done now): custom milestone amounts, LLM summaries, more data sources (e.g. a paid
freelance-marketplace feed), region-level job search.

Risks: Adzuna's free tier has daily limits (mitigated by edge caching and on-demand research);
Jobicy matches the phrase anywhere in an advert, so samples can look loosely related (stated as a limitation); its page cap of 100 is shown as “100+”.
