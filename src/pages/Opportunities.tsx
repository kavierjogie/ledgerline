import { useMemo, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { AlertTriangle, ArrowRight, BookOpen, Bookmark, BookmarkCheck, Briefcase, Check, CircleDashed, Columns3, Compass, Play, Plus, Search, SearchX, X } from 'lucide-react'
import { Amount, EmptyState, MoneyInput, PageHeader, Row } from '@/components/common'
import { Badge, Button, Card, CardBody, CardHeader, Field, Input, NativeSelect, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } from '@/components/ui'
import { ConfirmDialog, Dialog } from '@/components/ui/dialog'
import { useEntryDialog } from '@/components/recurring'
import { OpportunityGuide } from '@/components/opportunity-guide'
import { ActiveOpportunityCard } from '@/components/my-opportunity'
import { MilestonePanel } from '@/components/milestones'
import { IncomeProfileEditor, SkillsQuickStart } from '@/components/income-profile'
import { EvidenceBadge } from '@/components/market-evidence'
import { useEverydaySpending, useOpportunities, useRecurring, useTransactions } from '@/hooks/data'
import { profileCountry, runResearch, useEvidence, useMilestoneReviews, useProfile, useSavedOpportunities } from '@/lib/profile'
import {
  CATEGORIES, INCOME_MODELS, NO_FILTERS, OPPORTUNITY_CATALOG, catalogItem, dashboardSummary, financialContext, isActive, isLongTerm, matchesFilters, needsReassessment, nextAction,
  picks, project, projectFromCatalog, recommend, whyBest, workNext, type DiscoverFilters, type Pick, type Scored,
} from '@/lib/opportunities'
import { PLAYBOOKS } from '@/lib/acquisition'
import { firsts, milestoneProgress } from '@/lib/milestones'
import { ResearchUnavailable, type DemandAssessment } from '@/lib/research'
import type { EvidenceSummary } from '@/lib/evidence'
import { OFFERS } from '@/lib/offers'
import { countryOf } from '@/lib/countries'
import { formatDate, today } from '@/lib/dates'
import { formatMoney, type Cents } from '@/lib/money'
import { navigate } from '@/lib/store'
import { deleteOpportunity, saveOpportunity, setSetting } from '@/db/repo'
import { newId } from '@/db/db'
import { SAVED_OPPORTUNITIES_KEY, type Opportunity, type ProjectionAssumptions, type Transaction } from '@/db/schema'
import { cn } from '@/lib/utils'

const scoreTone = (s: number) => (s >= 70 ? 'positive' : s >= 55 ? 'warning' : 'neutral')

/** My opportunities: the same page, opened on the tracker. */
export function MyOpportunitiesPage() { return <Opportunities view="mine" /> }

export default function Opportunities({ view = 'discover' }: { view?: 'discover' | 'mine' }) {
  const opps = useOpportunities()
  const txs = useTransactions()
  const rules = useRecurring()
  const everyday = useEverydaySpending()
  const profile = useProfile()
  const saved = useSavedOpportunities()
  const country = profileCountry(profile)
  const { research, assessments, summaries, found } = useEvidence(country, OPPORTUNITY_CATALOG)
  const t = today()
  const ctx = useMemo(() => financialContext(rules, everyday), [rules, everyday])
  const ranked = useMemo(() => recommend(profile, ctx, { opportunities: opps, transactions: txs }, OPPORTUNITY_CATALOG, (k) => summaries.get(k)), [profile, ctx, opps, txs, summaries])
  const pickList = useMemo(() => picks(ranked), [ranked])
  const [tab, setTab] = useState('recommended')
  const [detailKey, setDetailKey] = useState<string | null>(null)

  const trackedFor = (key: string) => opps.find((o) => o.catalogKey === key && o.status !== 'abandoned')
  const toggleSave = async (key: string) => {
    const on = saved.includes(key)
    await setSetting(SAVED_OPPORTUNITIES_KEY, on ? saved.filter((k) => k !== key) : [...saved, key])
    toast.success(on ? 'Removed from saved' : 'Saved for later')
  }
  const goMine = () => { setDetailKey(null); if (view === 'mine') window.scrollTo({ top: 0 }); else navigate('my-opportunities') }
  const start = async (s: Scored, assumptions?: ProjectionAssumptions) => {
    await saveOpportunity({ ...projectFromCatalog(s.item, t), ...(assumptions ? { assumptions } : {}) })
    if (saved.includes(s.item.key)) await setSetting(SAVED_OPPORTUNITIES_KEY, saved.filter((k) => k !== s.item.key))
    toast.success(`“${s.item.name}” added to My opportunities with its plan`, { action: { label: 'View', onClick: goMine } })
  }
  const open = (key: string) => { setDetailKey(key); window.scrollTo({ top: 0 }) }

  const detail = detailKey ? ranked.find((r) => r.item.key === detailKey) : undefined
  if (detail) {
    const tracked = trackedFor(detail.item.key)
    return (
      <OpportunityGuide scored={detail} profile={profile} country={country} research={research.get(detail.item.key)} assessment={assessments.get(detail.item.key)}
        summary={summaries.get(detail.item.key)} found={found.get(detail.item.key) ?? []} txs={txs}
        tracked={tracked} saved={saved.includes(detail.item.key)} playbook={PLAYBOOKS[detail.item.playbook]}
        onBack={() => setDetailKey(null)} onStart={(a) => void start(detail, a)} onToggleSave={() => void toggleSave(detail.item.key)}
        onSaveAssumptions={(assumptions) => { if (tracked) void saveOpportunity({ ...tracked, assumptions, estimatedMonthlyCents: project(assumptions).revenue }) }} />
    )
  }

  const footer = (
    <p className="mt-8 text-xs text-muted">
      Ledgerline researches first, then analyses, then recommends, then helps you validate and act. Demand evidence is classified: job adverts show employment demand only; freelance requests and businesses buying the service are direct evidence. Without evidence, demand is a labelled estimate that counts for less.
      Rankings are deterministic calculations from your profile, your recurring cash flow (kept on this device) and your own results. They are not financial advice, and no earnings are guaranteed.
      Before taking paid work, check your employment contract for limits on outside work. Money used for recommendations: {ctx.explanation}
    </p>
  )

  if (view === 'mine') {
    return (
      <>
        <PageHeader title="My opportunities" description="The opportunities you’re pursuing: the next step, your first-customer progress, and what each one actually earns." />
        <Overview ranked={ranked} pickList={pickList} opps={opps} txs={txs} saved={saved} onOpen={open} onStart={(s) => void start(s)} onMine={goMine} />
        <Mine opps={opps} txs={txs} onDiscover={() => navigate('opportunities')} onOpenGuide={open} />
        {footer}
      </>
    )
  }

  const noSkills = profile.skills.length === 0
  return (
    <>
      <PageHeader title="Discover opportunities" description="Realistic ways to earn extra income with the skills you have or could learn next, checked against real market demand."
        actions={<Button variant="outline" onClick={() => navigate('my-opportunities')}><Briefcase />My opportunities ({opps.filter((o) => isActive(o.status)).length})</Button>} />
      {noSkills ? <div className="mb-6"><SkillsQuickStart profile={profile} /></div> : null}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="recommended">Recommended for you</TabsTrigger>
          <TabsTrigger value="profile">Your skills profile</TabsTrigger>
        </TabsList>
        <TabsContent value="recommended">
          <Discover ranked={ranked} pickList={noSkills ? [] : pickList} saved={saved} assessments={assessments} summaries={summaries} country={country}
            onOpen={open} onStart={(s) => void start(s)} onToggleSave={(k) => void toggleSave(k)} />
        </TabsContent>
        <TabsContent value="profile"><IncomeProfileEditor profile={profile} /></TabsContent>
      </Tabs>
      {footer}
    </>
  )
}

// ── Overview (My opportunities) ─────────────────────────────────────────────────────────────

function Overview({ ranked, pickList, opps, txs, saved, onOpen, onStart, onMine }: {
  ranked: Scored[]; pickList: Pick[]; opps: readonly Opportunity[]; txs: readonly Transaction[]; saved: string[]
  onOpen: (k: string) => void; onStart: (s: Scored) => void; onMine: () => void
}) {
  const t = today()
  const reviews = useMilestoneReviews()
  const ms = useMemo(() => milestoneProgress(txs, t), [txs, t])
  const steps = useMemo(() => firsts(opps, txs, t), [opps, txs, t])
  const sum = dashboardSummary(opps, saved, ranked, t)
  const action = nextAction({ opps, txs, saved, picks: pickList, milestone: ms, today: t })
  const next = workNext(opps).slice(0, 3)
  const warnings = opps.flatMap((o) => { const w = needsReassessment(o, txs, t); return w ? [{ o, w }] : [] })
  const best = pickList[0]
  const actionPick = action?.catalogKey ? ranked.find((r) => r.item.key === action.catalogKey) : undefined

  return (
    <div className="mb-6 grid gap-4">
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="border-accent/40 lg:col-span-2">
          <CardHeader title={<span className="text-xs font-medium uppercase tracking-wide text-muted">What to do next</span>} />
          <CardBody className="grid gap-4">
            {action ? (
              <div>
                <p className="text-lg font-semibold leading-snug">{action.title}</p>
                <p className="mt-1 text-sm text-muted">{action.detail}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {action.opportunityId ? <Button size="sm" onClick={onMine}><ArrowRight />Go to the opportunity</Button> : null}
                  {action.catalogKey ? <Button size="sm" variant="outline" onClick={() => onOpen(action.catalogKey!)}><BookOpen />Open details</Button> : null}
                  {actionPick && !actionPick.tracked ? <Button size="sm" onClick={() => onStart(actionPick)}><Play />Add to My opportunities</Button> : null}
                </div>
              </div>
            ) : <p className="text-sm text-muted">Nothing to suggest yet. <a className="text-accent underline" href="#/opportunities">Discover opportunities</a> that match your skills.</p>}
            {best ? (
              <button type="button" onClick={() => onOpen(best.scored.item.key)} className="cursor-pointer rounded-md border border-border px-3 py-2 text-left transition-colors hover:bg-surface-2">
                <p className="text-xs text-muted">Your best match · {best.title.toLowerCase()}</p>
                <p className="font-medium">{best.scored.item.name} <span className="text-xs font-normal text-muted num">{best.scored.score}/100</span></p>
              </button>
            ) : null}
          </CardBody>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader title="Income milestones" description="R500 → R2 000 → R5 000 of extra income, counted only once it is received. Progress markers, not promises." />
          <CardBody className="grid gap-4">
            <MilestonePanel progress={ms} reviews={reviews} />
            <ul className="grid gap-1 border-t border-border pt-3 text-sm sm:grid-cols-2" aria-label="Progress so far">
              {steps.map((s) => (
                <li key={s.label} className={cn('flex items-center gap-2', !s.done && 'text-muted')}>
                  {s.done ? <Check className="size-4 text-positive" aria-label="Done" /> : <CircleDashed className="size-4" aria-label="Not yet" />}{s.label}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </div>

      {warnings.map(({ o, w }) => (
        <Card key={o.id} className="border-warning/40">
          <CardBody className="flex gap-3 pt-4 text-sm"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" /><p><span className="font-medium">Reassess {o.name}: </span>{w}</p></CardBody>
        </Card>
      ))}

      <Card>
        <CardBody className="grid gap-6 pt-4 md:grid-cols-3">
          <section aria-label="Opportunity overview">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Opportunities</p>
            <div className="mt-1">
              <Row label="Saved for later">{sum.saved}</Row>
              <Row label="Active">{sum.active}</Row>
              <Row label="Generating income">{sum.earning}</Row>
              <Row label="Completed">{sum.completed}</Row>
            </div>
          </section>
          <section aria-label="Financial overview">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Money</p>
            <div className="mt-1">
              <Row label="Additional income received"><Amount cents={ms.received} /></Row>
              <Row label="Opportunity expenses"><Amount cents={ms.expenses} /></Row>
              <Row label="Profit (income − expenses)"><Amount cents={ms.net} tone="auto" /></Row>
              <Row label="Outstanding payments"><Amount cents={sum.outstanding} /></Row>
            </div>
          </section>
          <section aria-label="Execution overview">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Execution</p>
            <div className="mt-1">
              <Row label="Tasks completed">{sum.tasksDone}</Row>
              <Row label="Tasks remaining">{sum.tasksRemaining}</Row>
            </div>
            {sum.deadlines.length ? (
              <ul className="mt-2 grid gap-1 text-sm">
                <li className="text-xs text-muted">Due in the next 14 days</li>
                {sum.deadlines.slice(0, 3).map((d, i) => (
                  <li key={i} className="flex gap-2"><span className={cn('w-12 shrink-0 text-xs num', d.date < t ? 'text-negative' : 'text-muted')}>{formatDate(d.date).slice(0, 5)}</span><span className="min-w-0 truncate" title={d.label}>{d.label}</span></li>
                ))}
              </ul>
            ) : next.length ? (
              <ul className="mt-2 grid gap-1 text-sm">
                <li className="text-xs text-muted">Next tasks</li>
                {next.map(({ opportunity: o, task }) => <li key={task.id} className="truncate" title={`${task.text} (${o.name})`}>{task.text}</li>)}
              </ul>
            ) : <p className="mt-2 text-xs text-muted">No deadlines set. Add dates to tasks to see them here.</p>}
          </section>
        </CardBody>
      </Card>
    </div>
  )
}

// ── Discover ────────────────────────────────────────────────────────────────────────────────

function Discover({ ranked, pickList, saved, assessments, summaries, country, onOpen, onStart, onToggleSave }: {
  ranked: Scored[]; pickList: Pick[]; saved: string[]; assessments: Map<string, DemandAssessment>; summaries: Map<string, EvidenceSummary>; country: string
  onOpen: (k: string) => void; onStart: (s: Scored) => void; onToggleSave: (k: string) => void
}) {
  const [f, setF] = useState<DiscoverFilters>(NO_FILTERS)
  const [custom, setCustom] = useState(false)
  const [compare, setCompare] = useState<string[]>([])
  const [comparing, setComparing] = useState(false)
  const [checking, setChecking] = useState(false)
  const shown = ranked.filter((r) => matchesFilters(r.item, f))
  const filtered = Object.values(f).some(Boolean)
  const savedItems = saved.flatMap((k) => { const r = ranked.find((x) => x.item.key === k); return r && !r.tracked ? [r] : [] })
  const set = <K extends keyof DiscoverFilters>(k: K) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value as DiscoverFilters[K] }))
  const toCheck = shown.filter((r) => r.item.research.length && (!assessments.get(r.item.key) || assessments.get(r.item.key)!.stale)).slice(0, 5)
  const toggleCompare = (k: string) => setCompare((c) => (c.includes(k) ? c.filter((x) => x !== k) : c.length < 3 ? [...c, k] : c))

  // One at a time, stopping at the first failure so an outage shows one clear message, not five.
  const checkTop = async () => {
    setChecking(true)
    let done = 0
    try {
      for (const r of toCheck) { await runResearch(r.item, country); done++ }
      toast.success(`Checked market evidence for ${done} ${done === 1 ? 'opportunity' : 'opportunities'}`)
    } catch (e) {
      toast.error(`${e instanceof ResearchUnavailable ? e.message : 'Research failed.'}${done ? ` (${done} checked before it stopped.)` : ''}`)
    }
    setChecking(false)
  }

  return (
    <div className="grid gap-6">
      {pickList.length ? (
        <section aria-label="Top picks" className="grid gap-3 md:grid-cols-3">
          {pickList.map((p) => (
            <Card key={p.kind} className="flex flex-col">
              <CardBody className="flex flex-1 flex-col pt-4 text-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-muted">{p.title}</p>
                <p className="mt-1 font-semibold">{p.scored.item.name}</p>
                <p className="mt-1 flex-1 text-muted">{p.why}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => onOpen(p.scored.item.key)}><BookOpen />Details</Button>
                  <EvidenceBadge summary={summaries.get(p.scored.item.key)} />
                </div>
              </CardBody>
            </Card>
          ))}
        </section>
      ) : null}

      {savedItems.length ? (
        <section aria-label="Saved for later">
          <p className="text-sm font-medium">Saved for later</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {savedItems.map((r) => (
              <li key={r.item.key} className="inline-flex items-center gap-1 rounded-md border border-border bg-surface py-1 pl-3 pr-1 text-sm">
                <button type="button" className="cursor-pointer hover:underline" onClick={() => onOpen(r.item.key)}>{r.item.name}</button>
                <Button size="icon-sm" variant="ghost" className="size-6" aria-label={`Remove ${r.item.name} from saved`} onClick={() => onToggleSave(r.item.key)}><X /></Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-label="All opportunities">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <p className="max-w-2xl text-sm text-muted">Ranked by how realistically you could get a first paying customer: your skills, how easily you can reach buyers, demand evidence, start-up cost, time to first income and your hours. Earning potential counts least. Check live job adverts for {countryOf(country).name} and remote work, and record freelance or small-business evidence in each opportunity.</p>
          <div className="flex flex-wrap gap-2">
            {toCheck.length ? <Button variant="outline" disabled={checking} onClick={() => void checkTop()}><Search />{checking ? 'Checking…' : `Check evidence for top ${toCheck.length}`}</Button> : null}
            <Button variant="outline" onClick={() => setCustom(true)}><Plus />Add your own idea</Button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4" role="group" aria-label="Filters">
          <Input type="search" aria-label="Search opportunities" placeholder="Search, e.g. Excel or design" value={f.search} onChange={set('search')} className="sm:col-span-2" />
          <NativeSelect aria-label="Where customers are" value={f.reach} onChange={set('reach')}><option value="">Local and online</option><option value="local">Customers near me</option><option value="international">Online, anywhere</option></NativeSelect>
          <NativeSelect aria-label="Category" value={f.category} onChange={set('category')}><option value="">All categories</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</NativeSelect>
          <NativeSelect aria-label="Start-up cost" value={f.cost} onChange={set('cost')}><option value="">Any start-up cost</option><option value="free">R0 to start</option><option value="under-500">Up to R500</option><option value="under-2000">Up to R2 000</option></NativeSelect>
          <NativeSelect aria-label="Difficulty" value={f.difficulty} onChange={set('difficulty')}><option value="">Any difficulty</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option></NativeSelect>
          <NativeSelect aria-label="Time commitment" value={f.time} onChange={set('time')}><option value="">Any time commitment</option><option value="up-to-4">Up to 4 h/week</option><option value="up-to-8">Up to 8 h/week</option><option value="more">More than 8 h/week</option></NativeSelect>
          <NativeSelect aria-label="Income model" value={f.model} onChange={set('model')}><option value="">Any income model</option>{INCOME_MODELS.map((m) => <option key={m}>{m}</option>)}</NativeSelect>
        </div>
        <p className="mt-2 text-xs text-muted" aria-live="polite">{shown.length} of {ranked.length} opportunities{filtered ? <> · <button type="button" className="cursor-pointer text-accent underline" onClick={() => setF(NO_FILTERS)}>Clear filters</button></> : null}</p>

        {shown.length ? (
          <div className="mt-3 grid gap-4 lg:grid-cols-2">
            {shown.map((r) => <OpportunityCard key={r.item.key} r={r} saved={saved.includes(r.item.key)} summary={summaries.get(r.item.key)} comparing={compare.includes(r.item.key)} compareFull={compare.length >= 3}
              onCompare={toggleCompare} onOpen={onOpen} onStart={onStart} onToggleSave={onToggleSave} />)}
          </div>
        ) : <EmptyState className="mt-3" icon={SearchX} title="No opportunities match" action={<Button variant="outline" onClick={() => setF(NO_FILTERS)}>Clear filters</Button>}>Try a different search, a wider start-up cost or time commitment.</EmptyState>}
      </section>

      {compare.length ? (
        <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface px-4 py-2 shadow-lg">
          <span className="text-sm">{compare.length} selected to compare{compare.length < 2 ? ' (pick at least 2)' : ''}</span>
          <span className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setCompare([])}>Clear</Button>
            <Button size="sm" disabled={compare.length < 2} onClick={() => setComparing(true)}><Columns3 />Compare</Button>
          </span>
        </div>
      ) : null}
      <CompareDialog open={comparing} onOpenChange={setComparing} items={compare.flatMap((k) => ranked.filter((r) => r.item.key === k))} summaries={summaries} />
      <OpportunityForm open={custom} onOpenChange={setCustom} />
    </div>
  )
}

const REACH_LABEL = { local: 'Near you', international: 'Online, anywhere', both: 'Local or online' } as const

function OpportunityCard({ r, saved, summary, comparing, compareFull, onCompare, onOpen, onStart, onToggleSave }: {
  r: Scored; saved: boolean; summary?: EvidenceSummary; comparing: boolean; compareFull: boolean
  onCompare: (k: string) => void; onOpen: (k: string) => void; onStart: (s: Scored) => void; onToggleSave: (k: string) => void
}) {
  const c = r.item
  return (
    <Card className="flex flex-col">
      <CardHeader title={c.name} description={<span className="flex flex-wrap items-center gap-1.5">{c.category}<Badge>{isLongTerm(c) ? 'Longer term' : 'Short term'}</Badge><Badge>{REACH_LABEL[c.reach]}</Badge><EvidenceBadge summary={summary} /></span>}
        action={<Badge tone={scoreTone(r.score)} className="num" title="Suitability score">{r.score}/100</Badge>} />
      <CardBody className="flex flex-1 flex-col text-sm">
        <p>{c.summary}</p>
        {OFFERS[c.key] ? <p className="mt-2 text-muted"><span className="font-medium text-foreground">Customer receives: </span>{OFFERS[c.key]!.deliverable}</p> : null}
        <div className="mt-3 grid gap-0.5">
          <Row label="Start-up cost (estimate)">{c.startupCostCents ? formatMoney(c.startupCostCents) : 'R0'}</Row>
          <Row label="First income in about">{c.weeksToFirstIncome} weeks</Row>
          <Row label="Time needed">{c.minHoursPerWeek}+ hours a week</Row>
          <Row label="Difficulty">{c.difficulty}</Row>
          <Row label="Earning model">{c.incomeModel} · {c.pricing.replace(' (illustrative)', '')}</Row>
        </div>
        <div className="mt-3 flex flex-wrap gap-1" aria-label="Required skills">
          {r.matched.map((m) => <Badge key={m.name} tone="positive"><Check className="size-3" />{m.name}</Badge>)}
          {r.missing.map((s) => <Badge key={s}><X className="size-3" />{s}</Badge>)}
        </div>
        <p className="mt-3 flex-1 rounded-md bg-accent-soft/50 px-3 py-2"><span className="font-medium">Why it suits you: </span>{whyBest(r)}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <Button size="sm" onClick={() => onOpen(c.key)}><BookOpen />Details</Button>
          {r.tracked ? <Badge tone="positive" className="self-center">In My opportunities</Badge> : <>
            <Button size="sm" variant="outline" onClick={() => onStart(r)}><Play />Pursue this</Button>
            <Button size="sm" variant="ghost" aria-pressed={saved} onClick={() => onToggleSave(c.key)}>{saved ? <BookmarkCheck /> : <Bookmark />}{saved ? 'Saved' : 'Save'}</Button>
          </>}
          <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-[13px] text-muted">
            <input type="checkbox" aria-label={`Compare ${c.name}`} checked={comparing} disabled={!comparing && compareFull} onChange={() => onCompare(c.key)} />Compare
          </label>
        </div>
      </CardBody>
    </Card>
  )
}

function CompareDialog({ open, onOpenChange, items, summaries }: { open: boolean; onOpenChange: (o: boolean) => void; items: Scored[]; summaries: Map<string, EvidenceSummary> }) {
  const rows: [string, (s: Scored) => ReactNode][] = [
    ['Suitability score', (s) => <span className="num">{s.score}/100</span>],
    ['Demand evidence', (s) => <EvidenceBadge summary={summaries.get(s.item.key)} />],
    ['Reaching a first customer', (s) => OFFERS[s.item.key]?.accessNote ?? '—'],
    ['Skills you have', (s) => s.matched.map((m) => m.name).join(', ') || 'None yet'],
    ['Skills to learn', (s) => s.missing.join(', ') || 'None'],
    ['Start-up cost (estimate)', (s) => (s.item.startupCostCents ? formatMoney(s.item.startupCostCents) : 'R0')],
    ['First income in about', (s) => `${s.item.weeksToFirstIncome} weeks`],
    ['Time needed', (s) => `${s.item.minHoursPerWeek}+ h/week`],
    ['Difficulty', (s) => s.item.difficulty],
    ['Where customers are', (s) => REACH_LABEL[s.item.reach]],
    ['Earning model (estimate)', (s) => `${s.item.incomeModel}: ${s.item.pricing.replace(' (illustrative)', '')}`],
    ['Repeat income', (s) => ['Very unlikely', 'Unlikely', 'Possible', 'Likely', 'Very likely'][s.item.ratings.recurring - 1]],
    ['Recurring version', (s) => OFFERS[s.item.key]?.recurring ?? '—'],
  ]
  return (
    <Dialog open={open} onOpenChange={onOpenChange} size="lg" title="Compare opportunities" description="Estimates are illustrative; market demand is from live evidence where you have checked it.">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr><th className="w-36" />{items.map((s) => <th key={s.item.key} className="px-2 py-1 text-left font-semibold">{s.item.name}</th>)}</tr></thead>
          <tbody className="divide-y divide-border">
            {rows.map(([label, cell]) => <tr key={label}><th scope="row" className="py-1.5 pr-2 text-left text-xs font-medium text-muted">{label}</th>{items.map((s) => <td key={s.item.key} className="px-2 py-1.5 align-top">{cell(s)}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
    </Dialog>
  )
}

// ── My opportunities ────────────────────────────────────────────────────────────────────────

function Mine({ opps, txs, onDiscover, onOpenGuide }: { opps: readonly Opportunity[]; txs: readonly Transaction[]; onDiscover: () => void; onOpenGuide: (k: string) => void }) {
  const [editing, setEditing] = useState<Opportunity | null>(null)
  const [toDelete, setToDelete] = useState<Opportunity | null>(null)
  const entries = useEntryDialog()

  if (opps.length === 0) {
    return <EmptyState icon={Compass} title="You’re not pursuing an opportunity yet" action={<Button onClick={onDiscover}>Explore Discover</Button>}>Pick one in Discover and add it here to get its plan, a first-customer workflow, deadlines and a record of what it actually earns.</EmptyState>
  }
  const order = ['earning', 'in-progress', 'finding-customers', 'preparing', 'researching', 'not-started', 'paused', 'completed', 'abandoned']
  const sorted = [...opps].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status))
  const active = sorted.filter((o) => isActive(o.status))
  const other = sorted.filter((o) => !isActive(o.status))
  const card = (o: Opportunity) => (
    <ActiveOpportunityCard key={o.id} o={o} txs={txs} entries={entries} defaultOpen={active.length === 1 && o === active[0]}
      onEdit={() => setEditing(o)} onDelete={() => setToDelete(o)} onOpenGuide={onOpenGuide} />
  )
  return (
    <>
      {entries.dialog}
      <div className="grid gap-4">
        {active.length ? active.map(card) : <EmptyState icon={Briefcase} title="No active opportunities" action={<Button onClick={onDiscover}>Explore Discover</Button>}>Everything below is paused, completed or abandoned. Reactivate one by changing its status, or start a new one.</EmptyState>}
        {other.length ? (
          <details className="grid gap-4">
            <summary className="cursor-pointer text-sm font-medium">Paused, completed and abandoned ({other.length})</summary>
            <div className="mt-3 grid gap-4">{other.map(card)}</div>
          </details>
        ) : null}
      </div>
      <OpportunityForm open={!!editing} opportunity={editing ?? undefined} onOpenChange={(v) => !v && setEditing(null)} />
      <ConfirmDialog open={!!toDelete} onOpenChange={(v) => !v && setToDelete(null)} title={`Delete “${toDelete?.name}”?`}
        description="Its tasks, leads, outstanding payments, notes and status are removed. Received income stays under Additional income (and still counts towards milestones); recorded expenses are kept and listed in Settings under data from removed features." confirmLabel="Delete opportunity"
        onConfirm={async () => { if (toDelete) { await deleteOpportunity(toDelete.id); toast.success('Opportunity deleted') } setToDelete(null) }} />
    </>
  )
}

function OpportunityForm({ open, opportunity, onOpenChange }: { open: boolean; opportunity?: Opportunity; onOpenChange: (o: boolean) => void }) {
  const blank = { name: '', description: '', notes: '', est: null as Cents | null, cost: null as Cents | null, target: null as Cents | null, deadline: '', startedOn: today(), category: 'Other income', startupCost: '', timeCommitment: '', earningModel: '', firstStep: '' }
  const [f, setF] = useState(blank)
  const [k, setK] = useState<unknown>(null)
  const cur = open ? opportunity ?? 'new' : null
  if (cur !== k) {
    setK(cur)
    const o = opportunity
    setF(o ? {
      name: o.name, description: o.description, notes: o.notes ?? '', est: o.estimatedMonthlyCents ?? null, cost: o.estimatedCostCents ?? null, target: o.targetIncomeCents ?? null,
      deadline: o.deadline ?? '', startedOn: o.startedOn ?? '', category: o.category ?? 'Other income', startupCost: o.startupCost, timeCommitment: o.timeCommitment, earningModel: o.earningModel, firstStep: o.firstSteps[0] ?? '',
    } : blank)
  }
  const set = (key: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [key]: e.target.value }))
  const fromCat = !!catalogItem(opportunity?.catalogKey)
  const submit = async () => {
    if (!f.name.trim()) return
    const firstStep = f.firstStep.trim()
    await saveOpportunity({
      ...(opportunity ?? { status: 'not-started' as const, skills: [], difficulty: 'Intermediate' as const, tasks: firstStep ? [{ id: newId(), text: firstStep, done: false }] : [] }),
      name: f.name.trim(), description: f.description.trim(), notes: f.notes.trim() || undefined,
      estimatedMonthlyCents: f.est ?? undefined, estimatedCostCents: f.cost ?? undefined, targetIncomeCents: f.target ?? undefined,
      deadline: f.deadline || undefined, startedOn: f.startedOn || undefined, category: fromCat ? opportunity?.category : f.category,
      startupCost: f.startupCost.trim(), timeCommitment: f.timeCommitment.trim(), earningModel: f.earningModel.trim(),
      firstSteps: firstStep ? [firstStep, ...(opportunity?.firstSteps.slice(1) ?? [])] : [],
    })
    toast.success(opportunity ? 'Opportunity updated' : 'Added to My opportunities')
    onOpenChange(false)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange} size="lg" title={opportunity ? `Edit ${opportunity.name}` : 'Add your own idea'}
      description={opportunity ? undefined : 'It goes straight into My opportunities, with the first-customer plan for its category.'}
      footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button disabled={!f.name.trim()} onClick={submit}>{opportunity ? 'Save changes' : 'Add opportunity'}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="o-name" className="sm:col-span-2"><Input id="o-name" value={f.name} maxLength={100} onChange={set('name')} /></Field>
        <Field label="Description" htmlFor="o-desc" className="sm:col-span-2"><Textarea id="o-desc" rows={2} value={f.description} maxLength={2000} onChange={set('description')} /></Field>
        {!fromCat ? <>
          <Field label="Category" htmlFor="o-cat" hint="Picks the first-customer plan that fits."><NativeSelect id="o-cat" value={f.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</NativeSelect></Field>
          <Field label="Pricing" htmlFor="o-model"><Input id="o-model" value={f.earningModel} maxLength={300} placeholder="e.g. R5 000 per project" onChange={set('earningModel')} /></Field>
          <Field label="Start-up cost (description)" htmlFor="o-cost"><Input id="o-cost" value={f.startupCost} maxLength={200} onChange={set('startupCost')} /></Field>
          <Field label="Time commitment" htmlFor="o-time"><Input id="o-time" value={f.timeCommitment} maxLength={200} onChange={set('timeCommitment')} /></Field>
          {!opportunity ? <Field label="First step" htmlFor="o-step" className="sm:col-span-2"><Input id="o-step" value={f.firstStep} maxLength={300} onChange={set('firstStep')} /></Field> : null}
        </> : null}
        <Field label="Date started" htmlFor="o-start"><Input id="o-start" type="date" value={f.startedOn} onChange={set('startedOn')} /></Field>
        <Field label="Target date" htmlFor="o-deadline"><Input id="o-deadline" type="date" value={f.deadline} onChange={set('deadline')} /></Field>
        <Field label="Target income" htmlFor="o-target" hint="What you want this opportunity to bring in. Compared with income received."><MoneyInput id="o-target" value={f.target} allowZero onChange={(v) => setF((p) => ({ ...p, target: v }))} /></Field>
        <Field label="Estimated monthly revenue" htmlFor="o-est" hint="Your estimate, shown next to actual results."><MoneyInput id="o-est" value={f.est} allowZero onChange={(v) => setF((p) => ({ ...p, est: v }))} /></Field>
        <Field label="Estimated start-up cost" htmlFor="o-ecost" hint="Compared with the start-up costs you record."><MoneyInput id="o-ecost" value={f.cost} allowZero onChange={(v) => setF((p) => ({ ...p, cost: v }))} /></Field>
        <Field label="Notes" htmlFor="o-notes" className="sm:col-span-2"><Textarea id="o-notes" rows={3} value={f.notes} maxLength={5000} onChange={set('notes')} /></Field>
      </div>
    </Dialog>
  )
}

