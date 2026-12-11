import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { ExternalLink, Lock, Plus, RefreshCw, Search, Trash2 } from 'lucide-react'
import { Badge, Button, Card, CardBody, CardHeader, Field, Input, NativeSelect } from '@/components/ui'
import { CATEGORY_INFO, CONFIDENCE_INFO, EVIDENCE_CATEGORIES, evidenceItemSchema, type Confidence, type EvidenceCategory, type EvidenceItem, type EvidenceSummary } from '@/lib/evidence'
import { newId } from '@/db/db'
import { today } from '@/lib/dates'
import type { CatalogItem } from '@/lib/opportunities'
import { countryOf } from '@/lib/countries'
import { SOURCES, ResearchUnavailable, type DemandAssessment, type Research, type SourceResult } from '@/lib/research'
import { runResearch, saveFoundEvidence } from '@/lib/profile'
import { formatDate } from '@/lib/dates'
import { formatMoney } from '@/lib/money'

const CONF_TONE: Record<Confidence, 'positive' | 'warning'> = { strong: 'positive', moderate: 'positive', limited: 'warning' }

/** Evidence confidence for cards and lists: strong, moderate, limited or insufficient. */
export function EvidenceBadge({ summary }: { summary?: EvidenceSummary }) {
  if (summary?.confidence) return <Badge tone={CONF_TONE[summary.confidence]} title={CONFIDENCE_INFO[summary.confidence].meaning}>{CONFIDENCE_INFO[summary.confidence].label}</Badge>
  if (summary) return <Badge tone="negative" title={CONFIDENCE_INFO.insufficient.meaning}>{CONFIDENCE_INFO.insufficient.label}</Badge>
  return <Badge title="No evidence checked or recorded yet. Demand in the score is a catalogue estimate and counts for less.">Evidence not checked</Badge>
}

/** Runs research for an item, with honest error messages. Returns true on success. */
async function researchWithToast(item: CatalogItem, country: string) {
  try {
    await runResearch(item, country)
    return true
  } catch (e) {
    toast.error(e instanceof ResearchUnavailable ? e.message : 'Research failed. Try again later.')
    return false
  }
}

const Label = ({ kind }: { kind: 'verified' | 'observation' | 'estimate' | 'suggestion' }) => {
  const t = { verified: ['Verified evidence', 'positive'], observation: ['Market observation', 'neutral'], estimate: ['Estimate', 'warning'], suggestion: ['Suggestion to validate', 'neutral'] } as const
  return <Badge tone={t[kind][1]}>{t[kind][0]}</Badge>
}

/**
 * The research → analyse view for one opportunity. Each statement is labelled as verified evidence
 * (straight from a source), a market observation (derived from that evidence), an estimate
 * (catalogue figures) or a suggestion (the plan).
 */
export function MarketEvidence({ item, country, research, assessment }: { item: CatalogItem; country: string; research?: Research; assessment?: DemandAssessment }) {
  const [busy, setBusy] = useState(false)
  const c = countryOf(country)
  const run = async () => { setBusy(true); if (await researchWithToast(item, country)) toast.success('Market evidence updated'); setBusy(false) }
  const sent = item.research.map((q) => `“${q}”`).join(' and ')

  return (
    <Card>
      <CardHeader title="Employment demand: live job adverts" description={`Are employers in ${c.name} or remotely hiring for these skills? This shows the skills are wanted, not that anyone will buy your service.`}
        action={item.research.length ? <Button size="sm" variant={research ? 'outline' : 'default'} disabled={busy} onClick={() => void run()}>
          {research ? <RefreshCw className={busy ? 'animate-spin' : ''} /> : <Search />}{busy ? 'Checking…' : research ? 'Refresh' : 'Check live evidence'}
        </Button> : undefined} />
      <CardBody className="grid gap-4 text-sm">
        {!item.research.length ? (
          <p><Label kind="observation" /> Job adverts don’t measure demand for this kind of opportunity (products people buy online). Treat it as <strong>exploratory</strong>: validate it with a free version, pre-orders or a waiting list before investing time.</p>
        ) : !research || !assessment ? (
          <p className="text-muted">Not checked yet. Until it is, demand in the score is a catalogue <strong>estimate</strong> and counts for less. Checking takes a few seconds.</p>
        ) : (
          <>
            <div className="rounded-md bg-surface-2/60 px-3 py-2">
              <p className="flex flex-wrap items-center gap-2">
                <Label kind="observation" />
                {assessment.exploratory
                  ? <strong>Exploratory: no usable evidence was found, so this needs your own validation.</strong>
                  : <strong>{assessment.level![0]!.toUpperCase() + assessment.level!.slice(1)} demand · {assessment.confidence} confidence</strong>}
                <span className="text-xs text-muted">Checked {formatDate(research.retrievedAt.slice(0, 10))}{assessment.stale ? ' · out of date, refresh it' : ''}</span>
              </p>
              {assessment.observations.length ? <ul className="mt-1.5 grid list-disc gap-1 pl-5">{assessment.observations.map((o) => <li key={o}>{o}</li>)}</ul> : null}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <Scope title={`Local · ${c.name}`} results={research.results.filter((r) => r.scope === 'local')} country={country} relevant={item.reach !== 'international'} />
              <Scope title="International · remote" results={research.results.filter((r) => r.scope === 'international')} country={country} relevant={item.reach !== 'local'} />
            </div>
            <details>
              <summary className="cursor-pointer font-medium">Limitations of this evidence ({assessment.limitations.length})</summary>
              <ul className="mt-2 grid list-disc gap-1 pl-5 text-muted">{assessment.limitations.map((l) => <li key={l}>{l}</li>)}</ul>
            </details>
          </>
        )}

        <div className="grid gap-1 border-t border-border pt-3">
          <p><Label kind="estimate" /> Pricing ({item.pricing.replace(' (illustrative)', '')}), start-up cost and time to first income are Ledgerline’s illustrative South African figures, not live data.{country !== 'ZA' ? ` Check local prices in ${c.name}.` : ''} Validate them with real conversations.</p>
          <p><Label kind="suggestion" /> The plan and first-customer steps are a suggested approach, not evidence that it will work.</p>
        </div>

        {item.research.length ? <p className="flex items-start gap-1.5 border-t border-border pt-3 text-xs text-muted"><Lock className="mt-0.5 size-3 shrink-0" />A check sends only {sent} and your country ({country}) to Ledgerline’s research service. Nothing about you or your money is sent.</p> : null}
      </CardBody>
    </Card>
  )
}

function Scope({ title, results, country, relevant }: { title: string; results: SourceResult[]; country: string; relevant: boolean }) {
  return (
    <section aria-label={title} className="grid content-start gap-2 rounded-md border border-border p-3">
      <p className="flex items-center justify-between gap-2 font-medium">{title}{relevant ? null : <Badge>Less relevant here</Badge>}</p>
      {results.map((r) => <SourceBlock key={`${r.source}-${r.query}`} r={r} country={country} />)}
    </section>
  )
}

function SourceBlock({ r, country }: { r: SourceResult; country: string }) {
  const src = SOURCES[r.source]
  if (r.status !== 'ok') return <p className="text-muted">“{r.query}”: {src.name} not used. {r.note}</p>
  const open = r.locations ? Object.entries(r.locations).filter(([l]) => l).length : 0
  return (
    <div className="grid gap-1">
      <p className="flex flex-wrap items-center gap-1.5"><Label kind="verified" /><span><strong className="num">{r.count}{r.capped ? '+' : ''}</strong> adverts match “{r.query}” · last {r.windowDays} days</span></p>
      {r.meanSalary ? <p className="text-xs text-muted">Average advertised salary {country === 'ZA' ? formatMoney(r.meanSalary * 100) : r.meanSalary.toLocaleString()} a year (full-time employment pay, not freelance rates).</p> : null}
      {r.locations && open ? <p className="text-xs text-muted">Where applicants may live: {Object.entries(r.locations).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([l, n]) => `${l} (${n})`).join(', ')}</p> : null}
      {r.samples.length ? (
        <ul className="grid gap-0.5 text-[13px]">
          {r.samples.slice(0, 3).map((s) => (
            <li key={s.url} className="truncate"><Ext href={s.url}>{s.title}</Ext><span className="text-muted">{[s.company, s.location, s.posted && /^\d{4}-\d{2}-\d{2}/.test(s.posted) ? formatDate(s.posted.slice(0, 10)) : ''].filter(Boolean).map((x) => ` · ${x}`).join('')}</span></li>
          ))}
        </ul>
      ) : null}
      <p className="text-xs text-muted">Source: <Ext href={r.searchUrl}>{src.name}</Ext>, retrieved by Ledgerline.</p>
    </div>
  )
}

const Ext = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer noopener" className="text-accent underline-offset-4 hover:underline">{children}<ExternalLink className="ml-0.5 inline size-3" /></a>
)

const SCOPE_LABEL = { local: 'Local', remote: 'Remote' } as const

/** Where a person can look for each kind of evidence. Links to search, never evidence themselves. */
function lookHere(cat: EvidenceCategory, item: CatalogItem, countryName: string): { label: string; href: string }[] {
  const q = item.research[0] ?? item.name
  const e = encodeURIComponent
  switch (cat) {
    case 'freelance': return [{ label: `Upwork requests: “${q}”`, href: `https://www.upwork.com/nx/search/jobs/?q=${e(q)}` }]
    case 'small-business': return [
      { label: `Providers on Google Maps in ${countryName}`, href: `https://www.google.com/maps/search/${e(`${item.name} ${countryName}`)}` },
      { label: `Freelancers selling it on Fiverr: “${q}”`, href: `https://www.fiverr.com/search/gigs?query=${e(q)}` },
    ]
    case 'market': return [{ label: `Google Trends: “${q}”`, href: `https://trends.google.com/trends/explore?q=${e(q)}` }]
    default: return []
  }
}

/**
 * Demand evidence, classified: employment, freelance, small-business and market signals, each
 * with what it does and does not show. Confidence is per scope (local and remote are never mixed),
 * and every entry links to its original source.
 */
export function DemandEvidence({ item, country, summary, found }: { item: CatalogItem; country: string; summary?: EvidenceSummary; found: EvidenceItem[] }) {
  const c = countryOf(country)
  const entries = summary?.entries ?? []
  const save = (next: EvidenceItem[]) => saveFoundEvidence(item.key, next)
  const scopeRelevant = (s: 'local' | 'remote') => item.reach === 'both' || (s === 'local') === (item.reach === 'local')
  const ScopeConf = ({ scope, conf }: { scope: 'local' | 'remote'; conf: Confidence | null }) => (
    <div className="rounded-md border border-border px-3 py-2">
      <p className="text-xs text-muted">{scope === 'local' ? `Local · ${c.name}` : 'Remote · international'}{scopeRelevant(scope) ? '' : ' (less relevant here)'}</p>
      <p className="font-medium">{conf ? CONFIDENCE_INFO[conf].label : `No ${scope} evidence`}</p>
    </div>
  )
  return (
    <Card>
      <CardHeader title="Demand evidence" description="What the evidence actually shows, by type. Every item links to its original source; nothing here is generated." />
      <CardBody className="grid gap-4 text-sm">
        <div className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr]">
          <div className="rounded-md bg-surface-2/60 px-3 py-2">
            <p className="flex flex-wrap items-center gap-2"><EvidenceBadge summary={summary} /><span className="text-xs text-muted">for {item.reach === 'local' ? `customers in ${c.name}` : item.reach === 'international' ? 'customers online' : `customers in ${c.name} or online`}</span></p>
            <p className="mt-1 text-muted">{summary?.confidence ? CONFIDENCE_INFO[summary.confidence].meaning : summary?.checkedNothingFound ? 'Job adverts were checked and showed nothing relevant. Look for freelance requests and businesses buying this service.' : CONFIDENCE_INFO.insufficient.meaning}</p>
          </div>
          <ScopeConf scope="local" conf={summary?.local ?? null} />
          <ScopeConf scope="remote" conf={summary?.remote ?? null} />
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {EVIDENCE_CATEGORIES.map((cat) => {
            const info = CATEGORY_INFO[cat]
            const rows = entries.filter((e) => e.category === cat)
            const hosts = summary?.sources[cat] ?? 0
            return (
              <section key={cat} aria-label={info.label} className="grid content-start gap-1.5 rounded-md border border-border p-3">
                <p className="flex flex-wrap items-center justify-between gap-2 font-medium">{info.label}<Badge tone={info.direct ? 'accent' : 'neutral'}>{info.direct ? 'Direct evidence' : 'Indirect evidence'}</Badge></p>
                <p className="text-xs text-muted">{info.examples}</p>
                <p className="text-xs"><span className="font-medium">Shows: </span>{info.shows}</p>
                <p className="text-xs"><span className="font-medium">Does not show: </span>{info.doesNotShow}</p>
                {rows.length ? (
                  <ul className="mt-1 grid gap-1.5">
                    {rows.map((r) => (
                      <li key={`${r.origin}-${r.id ?? r.url}-${r.scope}`} className="flex items-start gap-2">
                        <span className="min-w-0 flex-1">
                          <Ext href={r.url}>{r.title}</Ext>
                          <span className="block text-xs text-muted">
                            {r.host} · {SCOPE_LABEL[r.scope]} · {r.date ? formatDate(r.date.slice(0, 10)) : 'no date'} · {r.origin === 'you' ? 'found by you' : 'live job adverts'}
                            {r.advertisedPrice ? ` · advertised ${r.advertisedPrice} (not a confirmed payment)` : ''}
                          </span>
                          {r.outdated ? <Badge tone="warning">Out of date, not counted</Badge> : null}
                        </span>
                        {r.origin === 'you' ? <Button size="icon-sm" variant="ghost" className="size-7" aria-label={`Remove evidence ${r.title}`} onClick={() => void save(found.filter((x) => x.id !== r.id))}><Trash2 /></Button> : null}
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-xs text-muted">{cat === 'employment' ? (item.research.length ? 'Nothing yet: check live job adverts below.' : 'Job adverts don’t measure this kind of opportunity.') : 'Nothing recorded yet.'}</p>}
                {hosts > 1 ? <p className="text-xs text-muted">{hosts} independent sources.</p> : null}
                {lookHere(cat, item, c.name).length ? (
                  <p className="text-xs text-muted">Look here: {lookHere(cat, item, c.name).map((l, i) => <span key={l.href}>{i ? ' · ' : ''}<Ext href={l.href}>{l.label}</Ext></span>)}</p>
                ) : null}
              </section>
            )
          })}
        </div>

        <AddEvidence found={found} reach={item.reach} onSave={save} />

        {summary?.limitations.length ? (
          <div>
            <p className="font-medium">Research limitations</p>
            <ul className="mt-1 grid list-disc gap-1 pl-5 text-muted">{summary.limitations.map((l) => <li key={l}>{l}</li>)}</ul>
          </div>
        ) : null}
        <p className="text-xs text-muted">Confidence counts independent websites, so many listings on one site count once. Strong needs at least two different sites with freelance or small-business evidence; job adverts and market signals alone are always limited. Items older than six months are not counted.</p>
      </CardBody>
    </Card>
  )
}

function AddEvidence({ found, reach, onSave }: { found: EvidenceItem[]; reach: CatalogItem['reach']; onSave: (next: EvidenceItem[]) => Promise<unknown> }) {
  const blank = { category: 'freelance' as EvidenceCategory, scope: (reach === 'international' ? 'remote' : 'local') as 'local' | 'remote', title: '', url: '', sourceDate: '', advertisedPrice: '' }
  const [f, setF] = useState(blank)
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }))
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const r = evidenceItemSchema.safeParse({
      id: newId(), category: f.category, scope: f.scope, title: f.title, url: f.url.trim(), addedOn: today(),
      ...(f.sourceDate ? { sourceDate: f.sourceDate } : {}), ...(f.advertisedPrice.trim() ? { advertisedPrice: f.advertisedPrice.trim() } : {}),
    })
    if (!r.success) { setError(r.error.issues[0]?.message ?? 'Check the details'); return }
    if (found.some((x) => x.url === r.data.url)) { setError('You have already recorded this link.'); return }
    await onSave([...found, r.data])
    setF(blank); setError(null)
    toast.success('Evidence recorded with its source')
  }
  return (
    <details className="rounded-md border border-border">
      <summary className="cursor-pointer px-3 py-2 font-medium"><Plus className="mr-1 inline size-4" />Record evidence you found</summary>
      <form onSubmit={submit} noValidate className="grid gap-3 px-3 pb-3 sm:grid-cols-2">
        <p className="text-xs text-muted sm:col-span-2">Record only what you have seen yourself, with the link to the original page. Ledgerline never adds evidence for you.</p>
        <Field label="Type of evidence" htmlFor="ev-cat"><NativeSelect id="ev-cat" value={f.category} onChange={set('category')}>{EVIDENCE_CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_INFO[c].label}: {CATEGORY_INFO[c].examples.toLowerCase()}</option>)}</NativeSelect></Field>
        <Field label="Where the customers are" htmlFor="ev-scope"><NativeSelect id="ev-scope" value={f.scope} onChange={set('scope')}><option value="local">Local (your country)</option><option value="remote">Remote (anywhere online)</option></NativeSelect></Field>
        <Field label="What you found" htmlFor="ev-title" className="sm:col-span-2"><Input id="ev-title" maxLength={200} value={f.title} placeholder="e.g. Guesthouse asking for someone to manage bookings emails" onChange={set('title')} /></Field>
        <Field label="Link to the original source" htmlFor="ev-url" className="sm:col-span-2"><Input id="ev-url" type="url" inputMode="url" maxLength={500} value={f.url} placeholder="https://" onChange={set('url')} /></Field>
        <Field label="Date on the listing (optional)" htmlFor="ev-date"><Input id="ev-date" type="date" value={f.sourceDate} onChange={set('sourceDate')} /></Field>
        <Field label="Advertised price or budget (optional)" htmlFor="ev-price" hint="Exactly as shown. Counted as advertised, never as paid."><Input id="ev-price" maxLength={80} value={f.advertisedPrice} placeholder="e.g. R1 500 fixed" onChange={set('advertisedPrice')} /></Field>
        {error ? <p role="alert" className="text-sm text-negative sm:col-span-2">{error}</p> : null}
        <Button type="submit" variant="outline" className="justify-self-start"><Plus />Add evidence</Button>
      </form>
    </details>
  )
}
