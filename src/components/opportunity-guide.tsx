import { useState } from 'react'
import { toast } from 'sonner'
import { ArrowLeft, Bookmark, BookmarkCheck, Check, CircleDashed, Copy, ExternalLink, Play, RotateCcw, X } from 'lucide-react'
import { Amount, MoneyInput } from '@/components/common'
import { Badge, Button, Card, CardBody, CardHeader, Field, Input } from '@/components/ui'
import type { IncomeProfile, Opportunity, ProjectionAssumptions, Transaction } from '@/db/schema'
import { catalogItem, isLongTerm, learningPath, opportunityFinance, project, scenarios, whyBest, type Scored } from '@/lib/opportunities'
import { DemandEvidence, EvidenceBadge, MarketEvidence } from '@/components/market-evidence'
import { JourneySteps } from '@/components/journey'
import type { DemandAssessment, Research } from '@/lib/research'
import { validationCounts, type Playbook } from '@/lib/acquisition'
import { validationSteps, type EvidenceItem, type EvidenceSummary } from '@/lib/evidence'
import { journeyStage } from '@/lib/journey'
import { OFFERS, pricingResearch } from '@/lib/offers'
import { countryOf } from '@/lib/countries'
import { today } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'

const REACH = { local: 'Customers near you', international: 'Sold online, anywhere', both: 'Local or online' } as const

/** Full detail view for one opportunity in Discover, personalised with the user's profile and score. */
export function OpportunityGuide({ scored, profile, country, research, assessment, summary, found, txs, tracked, saved, playbook, onBack, onStart, onToggleSave, onSaveAssumptions }: {
  scored: Scored
  country: string
  research?: Research
  assessment?: DemandAssessment
  summary?: EvidenceSummary
  found: EvidenceItem[]
  txs: readonly Transaction[]
  profile: IncomeProfile
  tracked?: Opportunity
  saved: boolean
  playbook: Playbook
  onBack: () => void
  onStart: (a: ProjectionAssumptions) => void
  onToggleSave: () => void
  onSaveAssumptions: (a: ProjectionAssumptions) => void
}) {
  const c = scored.item
  const showcase = profile.projects.filter((p) => c.showcase.keywords.some((k) => `${p.name} ${p.description}`.toLowerCase().includes(k)))
  const first = c.stages[0]!.tasks[0]!
  const path = learningPath(c, profile)
  const offer = OFFERS[c.key]
  const fin = tracked ? opportunityFinance(tracked, txs, today()) : undefined
  const stage = journeyStage({ tracked: !!tracked, evidence: found.length, prospects: tracked?.prospects, revenueCents: fin?.revenue, repeatCustomers: fin?.repeatCustomers })
  const findTasks = c.stages.find((s) => /find/i.test(s.title))?.tasks ?? []
  const place = countryOf(country)
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft />Back</Button>
        <span className="flex-1" />
        {tracked ? <Badge tone="positive">In My opportunities</Badge> : <>
          <Button variant="outline" onClick={onToggleSave} aria-pressed={saved}>{saved ? <BookmarkCheck /> : <Bookmark />}{saved ? 'Saved' : 'Save for later'}</Button>
          <Button onClick={() => onStart(c.defaults)}><Play />Add to My opportunities</Button>
        </>}
      </div>

      <Card>
        <CardHeader title={<span className="text-xl">{c.name}</span>}
          description={<span className="flex flex-wrap items-center gap-1.5">{c.category} · {c.difficulty} · {c.incomeModel}<Badge>{isLongTerm(c) ? 'Longer term' : 'Short term'}</Badge><Badge>{REACH[c.reach]}</Badge><EvidenceBadge summary={summary} /></span>}
          action={<Badge tone={scored.score >= 70 ? 'positive' : scored.score >= 55 ? 'warning' : 'neutral'} className="num text-sm" title="Suitability score">{scored.score}/100</Badge>} />
        <CardBody className="grid gap-4 text-sm">
          <JourneySteps stage={stage} />
          <dl className="grid grid-cols-2 gap-3 rounded-md bg-surface-2/60 px-3 py-2 sm:grid-cols-4">
            <Def label="Start-up cost">{c.startupCostCents ? formatMoney(c.startupCostCents) : 'R0'}</Def>
            <Def label="First income in about">{c.weeksToFirstIncome} weeks</Def>
            <Def label="Time needed">{c.minHoursPerWeek}+ hours a week</Def>
            <Def label="Earning model">{c.pricing}</Def>
          </dl>
          <p className="rounded-md border border-accent/40 bg-accent-soft/50 px-3 py-2"><span className="font-medium">Your first practical action: </span>{first}</p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="The opportunity" />
        <CardBody>
          <ol className="grid gap-4 text-sm md:grid-cols-2">
            <Section n={1} title="What it is">{c.summary}</Section>
            <Section n={2} title="What problem it solves">{c.problem}</Section>
            <Section n={3} title="Who might pay, and why">{c.customer} {c.whyViable}</Section>
            <Section n={4} title="What they would receive">
              {offer ? <>{offer.deliverable}<span className="mt-1 block"><span className="font-medium">Starter package: </span>{offer.starterPackage}</span></> : c.summary}
            </Section>
            <Section n={5} title="Where to find these customers">
              <ul className="list-disc space-y-0.5 pl-5">{findTasks.slice(0, 3).map((t) => <li key={t}>{t}</li>)}</ul>
              <span className="mt-1 block text-muted">{c.reach === 'local' ? `Mainly customers near you in ${place.name}.` : c.reach === 'international' ? 'Mainly remote customers online. International rates may not match local prices.' : `Local customers in ${place.name} first; remote clients online are a separate market with different prices and competition.`}</span>
            </Section>
            <Section n={6} title="Why it suits you: your skills">
              {whyBest(scored)}
              <span className="mt-2 flex flex-wrap gap-1">
                {scored.matched.map((m) => <Badge key={m.name} tone="positive"><Check className="size-3" />{m.name} · {m.level}</Badge>)}
                {scored.missing.map((s) => <Badge key={s} tone="negative"><X className="size-3" />{s}</Badge>)}
              </span>
              {path.learn.length ? (
                <span className="mt-2 block rounded-md bg-surface-2/60 px-3 py-2">
                  <span className="font-medium">What to learn: </span>{path.learn.join(', ')}.{' '}
                  {path.have.length ? <>You already know {path.have.join(' and ')}, so you are not starting from zero.</> : 'This is new ground for you, so allow extra time.'}
                </span>
              ) : null}
            </Section>
          </ol>
        </CardBody>
      </Card>

      <DemandEvidence item={c} country={country} summary={summary} found={found} />
      <MarketEvidence item={c} country={country} research={research} assessment={assessment} />
      <ValidateDemand c={c} found={found} tracked={tracked} revenueCents={fin?.revenue ?? 0} starter={offer?.starterPackage} playbook={playbook} />

      <Card>
        <CardHeader title={<><Num n={7} />What you need to get started</>} />
        <CardBody className="grid gap-4 text-sm md:grid-cols-2">
          <div><p className="text-xs font-medium text-muted">Money</p><p className="mt-1">{c.costsNote}</p></div>
          <div>
            <p className="text-xs font-medium text-muted">Other useful skills</p>
            <div className="mt-1 flex flex-wrap gap-1">{c.otherSkills.map((s) => <Badge key={s}>{s}</Badge>)}</div>
          </div>
          <List label="Software and tools" items={c.tools} />
          <List label="Knowledge you may need to add" items={c.knowledgeGaps} />
          <div className="md:col-span-2">
            <p className="text-xs font-medium text-muted">Projects to show as examples</p>
            <p className="mt-1">{showcase.length ? showcase.map((p) => p.name).join(', ') : profile.projects.length ? `None of your listed projects match closely. Pick from: ${profile.projects.map((p) => p.name).join(', ')}.` : 'Add your projects on the Profile tab.'}</p>
            <p className="mt-1 text-muted">{c.showcase.advice}</p>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={<><Num n={8} />Your first-customer strategy</>} description={`Playbook for ${playbook.label.toLowerCase()}. These are research suggestions, not verified leads: Ledgerline never invents customers or contact details.`} />
        <CardBody className="grid gap-5">
          {offer ? <p className="rounded-md bg-surface-2/60 px-3 py-2 text-sm"><span className="font-medium">What to offer first: </span>{offer.starterPackage} <span className="text-muted">Nothing here guarantees a reply or a sale.</span></p> : null}
          <FirstCustomerSteps playbook={playbook} />
          <Templates playbook={playbook} firstMessage={c.outreach.message} firstContext={c.outreach.context} />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={<><Num n={9} />How you make money</>} description={`${c.incomeModel}. ${c.pricing}.`} />
        <CardBody className="grid gap-2 pt-0 text-sm">
          <p className="text-muted">Adjust the assumptions below. They are illustrative, not guaranteed earnings or verified market rates. Aim for your first R500 before planning for more.</p>
          <p className="font-medium">How to research a realistic price</p>
          <ol className="list-decimal space-y-0.5 pl-5">{pricingResearch(c, place.name, country === 'ZA').map((t) => <li key={t}>{t}</li>)}</ol>
        </CardBody>
      </Card>
      <Projection key={tracked?.id ?? c.key} scored={scored} initial={tracked?.assumptions ?? c.defaults} canSave={!!tracked} onSave={onSaveAssumptions} />

      <Card>
        <CardHeader title={<><Num n={10} />Growth potential</>} description="Once you have a customer: how a once-off job becomes repeat business." />
        <CardBody className="grid gap-3 text-sm md:grid-cols-2">
          <div><p className="text-xs font-medium text-muted">Recurring version</p><p className="mt-1">{offer?.recurring ?? 'Ask each customer what they would want done every month.'}</p></div>
          <div><p className="text-xs font-medium text-muted">Related services for existing customers</p><ul className="mt-1 list-disc pl-5">{(offer?.extras ?? []).map((t) => <li key={t}>{t}</li>)}</ul></div>
          <div className="md:col-span-2"><p className="text-xs font-medium text-muted">Related opportunities in Ledgerline</p><p className="mt-1">{c.complements.map((k) => catalogItem(k)?.name).filter(Boolean).join(' · ')}</p>
            <p className="mt-1 text-muted">Ask every happy customer for a referral, and reuse your templates so each job takes less time.</p></div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={<><Num n={11} />Challenges to expect</>} />
        <CardBody className="text-sm">
          <ul className="list-disc space-y-1 pl-5">{c.challenges.map((t) => <li key={t}>{t}</li>)}</ul>
          <p className="mt-3 text-muted">{c.validate}</p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={<><Num n={12} />Your first practical action</>} description={tracked ? 'It is the first task in your checklist under My opportunities.' : 'Add the opportunity to get the full plan below as a checklist with deadlines.'} />
        <CardBody className="grid gap-4 text-sm">
          <p className="font-medium">{first}</p>
          <details>
            <summary className="cursor-pointer text-[13px] text-accent">The full step-by-step plan ({c.stages.reduce((n, s) => n + s.tasks.length, 0)} tasks)</summary>
            <ol className="mt-3 grid gap-4">
              {c.stages.map((s, i) => (
                <li key={s.title}>
                  <p className="font-medium">Stage {i + 1}: {s.title}</p>
                  <ul className="mt-1 list-disc space-y-1 pl-5">{s.tasks.map((t) => <li key={t}>{t}</li>)}</ul>
                </li>
              ))}
            </ol>
          </details>
        </CardBody>
      </Card>

      <details className="rounded-lg border border-border bg-surface">
        <summary className="cursor-pointer px-5 py-3 text-sm font-medium">How the suitability score was worked out</summary>
        <div className="px-0 pb-1"><ScoreCard scored={scored} /></div>
      </details>

      <Card>
        <CardHeader title="Practical resources" description="General starting points, not live research. Links open external sites." />
        <CardBody>
          <ul className="grid gap-2 text-sm">
            {c.resources.map((r) => (
              <li key={r.label}>
                {r.url ? <a className="inline-flex items-center gap-1 font-medium text-accent underline" href={r.url} target="_blank" rel="noreferrer noopener">{r.label}<ExternalLink className="size-3" /></a> : <span className="font-medium">{r.label}</span>}
                <span className="text-muted"> — {r.note}</span>
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>
    </div>
  )
}

/** Validate the demand: what has actually been shown, and how to find out the rest yourself. */
function ValidateDemand({ c, found, tracked, revenueCents, starter, playbook }: { c: Scored['item']; found: EvidenceItem[]; tracked?: Opportunity; revenueCents: number; starter?: string; playbook: Playbook }) {
  const steps = validationSteps(found, tracked?.prospects, revenueCents)
  const v = validationCounts(tracked?.prospects)
  const todo = [
    `Identify about 10 potential customers (${playbook.label.toLowerCase()}) you could realistically contact. This is a target, not proof of demand: don’t assume a business needs this just because of its industry; look for a visible sign of the problem.`,
    'Check freelance marketplaces for real client requests, and record any you find above with the link.',
    'Compare 2–3 providers already offering this: what they include, their advertised prices and who they serve.',
    `Prepare one simple offer${starter ? `: ${starter}` : ''} and ask potential customers for honest feedback on it.`,
    'Contact them and record every response in the validation tracker. Count only real buying signals: a request for a quotation, or a payment.',
  ]
  return (
    <Card>
      <CardHeader title="Validate the demand" description="Check that real customers need this before you build a business around it. Similar services existing does not validate it." />
      <CardBody className="grid gap-4 text-sm">
        <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-label="What has been shown so far">
          {steps.map((s, i) => (
            <li key={s.key} className={cn('rounded-md border px-3 py-2', s.reached ? 'border-positive/50' : 'border-border')}>
              <p className="flex items-center gap-1.5 font-medium">{s.reached ? <Check className="size-4 text-positive" aria-label="Shown" /> : <CircleDashed className="size-4 text-muted" aria-label="Not shown yet" />}{i + 1}. {s.label}</p>
              <p className="mt-0.5 text-xs text-muted">{s.basis}</p>
            </li>
          ))}
        </ol>
        <p className={cn('rounded-md px-3 py-2', steps[3]!.reached ? 'bg-positive/10' : 'bg-surface-2/60')}>
          {steps[3]!.reached ? 'Validated by a real sale. Now aim for a repeat customer.' : steps[2]!.reached ? 'Some willingness to pay is shown, but not yet a confirmed sale. This is not fully validated.' : 'Not validated yet. That’s normal at this stage: the steps below are how you find out.'}
        </p>
        <div>
          <p className="font-medium">How to validate it yourself</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5">{todo.map((t) => <li key={t}>{t}</li>)}</ol>
          <p className="mt-2 text-muted">{c.validate}</p>
        </div>
        <p className="text-xs text-muted">
          {tracked ? `Your validation tracker: ${v.leads} leads · ${v.contacted} contacted · ${v.responded} responded · ${v.interested} interested · ${v.quoteRequested} asked for a quote · ${v.paying} paying. Update it in My opportunities → Validate & first customers.`
            : 'Add this opportunity to My opportunities to track who you contact, their responses and buying interest.'}
        </p>
      </CardBody>
    </Card>
  )
}

const Num = ({ n }: { n: number }) => <span className="mr-2 inline-flex size-5 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent num">{n}</span>

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return <li><p className="flex items-center font-medium"><Num n={n} />{title}</p><div className="mt-1 pl-7">{children}</div></li>
}

function Def({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><dt className="text-xs font-medium text-muted">{label}</dt><dd className="mt-0.5">{children}</dd></div>
}

function List({ label, items }: { label: string; items: string[] }) {
  return <div><p className="text-xs font-medium text-muted">{label}</p><ul className="mt-1 list-disc pl-5">{items.map((t) => <li key={t}>{t}</li>)}</ul></div>
}

/** The five first-customer steps. `current` (0–4, or 5 when a lead has paid) highlights where you are. */
export function FirstCustomerSteps({ playbook, current }: { playbook: Playbook; current?: number }) {
  return (
    <ol className="grid gap-3">
      {playbook.steps.map((s, i) => {
        const done = current !== undefined && i < current
        const here = current === i
        return (
          <li key={s.title} className={cn('rounded-md border px-3 py-2 text-sm', here ? 'border-accent/60 bg-accent-soft/40' : 'border-border')}>
            <p className="flex items-center gap-2 font-medium">
              <span className={cn('inline-flex size-5 items-center justify-center rounded-full text-xs num', done ? 'bg-positive text-accent-foreground' : 'bg-surface-2')}>{done ? <Check className="size-3" /> : i + 1}</span>
              {s.title}{here ? <Badge tone="accent">You are here</Badge> : null}
            </p>
            <ul className={cn('mt-1 list-disc space-y-0.5 pl-12', done && 'text-muted')}>{s.points.map((p) => <li key={p}>{p}</li>)}</ul>
          </li>
        )
      })}
    </ol>
  )
}

/** Reusable messages: first contact (from the opportunity), follow-up, reply to interest, proposal. */
export function Templates({ playbook, firstMessage, firstContext }: { playbook: Playbook; firstMessage: string; firstContext: string }) {
  const items = [
    { title: 'First message', note: firstContext, text: firstMessage },
    { title: 'Follow-up (after 4–5 days)', note: 'Send once. Stop after two follow-ups with no reply.', text: playbook.followUp },
    { title: 'Reply when someone is interested', note: 'Answer the same day and move to a short call.', text: playbook.interested },
    { title: 'Proposal', note: 'Send after the conversation, once you understand the problem.', text: playbook.proposal },
  ]
  return (
    <div>
      <p className="text-xs font-medium text-muted">Templates · channels: {playbook.channels.join(', ').toLowerCase()}</p>
      <div className="mt-2 grid gap-2">
        {items.map((t) => (
          <details key={t.title} className="rounded-md border border-border">
            <summary className="cursor-pointer px-3 py-2 text-sm font-medium">{t.title}</summary>
            <div className="px-3 pb-3">
              <p className="text-xs text-muted">{t.note}</p>
              <pre className="mt-2 whitespace-pre-wrap rounded-md bg-surface-2/60 p-3 font-sans text-sm">{t.text}</pre>
              <Button size="sm" variant="outline" className="mt-2" onClick={async () => { await navigator.clipboard.writeText(t.text); toast.success('Copied') }}><Copy />Copy</Button>
            </div>
          </details>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">Replace every [bracket] with real details. Only use contact details people or businesses publish themselves (POPIA).</p>
    </div>
  )
}

export function ScoreCard({ scored }: { scored: Scored }) {
  return (
    <Card>
      <CardHeader title="How the score was worked out" description="Each factor is rated 0–100% and multiplied by its weight; weights add up to 100. Feasibility factors carry the most weight." />
      <CardBody>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-muted"><th className="py-1 font-medium">Factor</th><th className="py-1 font-medium">Why</th><th className="py-1 text-right font-medium">Points</th></tr></thead>
          <tbody className="divide-y divide-border">
            {scored.factors.map((f) => (
              <tr key={f.key} className="align-top">
                <td className="py-1.5 pr-3 whitespace-nowrap">{f.label}</td>
                <td className="py-1.5 pr-3 text-muted">{f.reason}</td>
                <td className="py-1.5 text-right num whitespace-nowrap">{f.points.toFixed(1)} / {f.weight}</td>
              </tr>
            ))}
            {scored.adjustments.map((a) => (
              <tr key={a.label} className="align-top">
                <td className="py-1.5 pr-3">Personal adjustment</td>
                <td className="py-1.5 pr-3 text-muted">{a.label}</td>
                <td className={`py-1.5 text-right num ${a.points < 0 ? 'text-negative' : 'text-positive'}`}>{a.points > 0 ? '+' : '−'}{Math.abs(a.points)}</td>
              </tr>
            ))}
            <tr className="font-medium"><td className="py-1.5" colSpan={2}>Total (rounded, limited to 0–100)</td><td className="py-1.5 text-right num">{scored.score}</td></tr>
          </tbody>
        </table>
        <p className="mt-2 text-xs text-muted">Demand, competition and income ratings are catalogue estimates, not live market research. Validate them with real conversations.</p>
      </CardBody>
    </Card>
  )
}

function Projection({ scored, initial, canSave, onSave }: { scored: Scored; initial: ProjectionAssumptions; canSave: boolean; onSave: (a: ProjectionAssumptions) => void }) {
  const c = scored.item
  const [a, setA] = useState(initial)
  const set = <K extends keyof ProjectionAssumptions>(k: K) => (v: ProjectionAssumptions[K] | null) => setA((p) => ({ ...p, [k]: v ?? 0 }))
  const num = (k: 'customersPerMonth' | 'hoursPerCustomer') => (e: { target: { value: string } }) => {
    const v = Number(e.target.value)
    setA((p) => ({ ...p, [k]: Number.isFinite(v) && v >= 0 ? Math.min(v, 1000) : 0 }))
  }
  const r = project(a)
  return (
    <Card>
      <CardHeader title="Financial projection" description={`Illustrative assumptions, not guaranteed earnings or verified market rates. ${c.pricing}.`}
        action={<Button size="sm" variant="ghost" onClick={() => setA(c.defaults)}><RotateCcw />Defaults</Button>} />
      <CardBody className="grid gap-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Price per customer / sale" htmlFor="p-price"><MoneyInput id="p-price" allowZero value={a.pricePerCustomerCents} onChange={set('pricePerCustomerCents')} /></Field>
          <Field label={c.volumeLabel} htmlFor="p-vol"><Input id="p-vol" type="number" min={0} step="0.25" value={a.customersPerMonth} onChange={num('customersPerMonth')} /></Field>
          <Field label="Hours per customer / sale" htmlFor="p-hours"><Input id="p-hours" type="number" min={0} step="0.5" value={a.hoursPerCustomer} onChange={num('hoursPerCustomer')} /></Field>
          <Field label="Cost per customer (fees, usage)" htmlFor="p-var"><MoneyInput id="p-var" allowZero value={a.costPerCustomerCents} onChange={set('costPerCustomerCents')} /></Field>
          <Field label="Fixed monthly costs" htmlFor="p-fixed"><MoneyInput id="p-fixed" allowZero value={a.fixedMonthlyCents} onChange={set('fixedMonthlyCents')} /></Field>
          <Field label="Start-up cost (once)" htmlFor="p-start"><MoneyInput id="p-start" allowZero value={a.startupCostCents} onChange={set('startupCostCents')} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3 rounded-md bg-surface-2/60 p-3 text-sm sm:grid-cols-4">
          <div><p className="text-xs text-muted">Revenue / month</p><Amount cents={r.revenue} className="font-semibold" /></div>
          <div><p className="text-xs text-muted">Expenses / month</p><Amount cents={r.expenses} className="font-semibold" /></div>
          <div><p className="text-xs text-muted">Net profit / month (before tax)</p><Amount cents={r.net} tone="auto" className="font-semibold" /></div>
          <div><p className="text-xs text-muted">Time / month</p><span className="font-semibold num">{r.hours} h</span>{r.netPerHour !== null ? <span className="block text-xs text-muted">{formatMoney(r.netPerHour)} per hour</span> : null}</div>
          <p className="col-span-full text-xs text-muted">
            Start-up cost {formatMoney(a.startupCostCents)}: {r.paybackMonths === 0 ? 'nothing to recover.' : r.paybackMonths === null ? 'not recovered at these figures.' : `recovered in about ${r.paybackMonths} month${r.paybackMonths === 1 ? '' : 's'} at this net profit.`}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted"><th className="py-1 font-medium">Scenario</th><th className="py-1 text-right font-medium">{c.volumeLabel}</th><th className="py-1 text-right font-medium">Revenue</th><th className="py-1 text-right font-medium">Expenses</th><th className="py-1 text-right font-medium">Net profit</th><th className="py-1 text-right font-medium">Hours</th></tr></thead>
            <tbody className="divide-y divide-border">
              {scenarios(c, a).map((s) => (
                <tr key={s.name}>
                  <td className="py-1.5">{s.name}</td><td className="py-1.5 text-right num">{s.customersPerMonth}</td>
                  <td className="py-1.5 text-right"><Amount cents={s.revenue} /></td><td className="py-1.5 text-right"><Amount cents={s.expenses} /></td>
                  <td className="py-1.5 text-right"><Amount cents={s.net} tone="auto" /></td><td className="py-1.5 text-right num">{s.hours} h</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted">Scenarios use your price and costs with the catalogue’s volumes. {c.validate} Income tax is not deducted.</p>
        </div>
        {canSave ? <div><Button size="sm" variant="outline" onClick={() => { onSave(a); toast.success('Assumptions saved to your project') }}>Save these assumptions to my project</Button></div> : null}
      </CardBody>
    </Card>
  )
}
