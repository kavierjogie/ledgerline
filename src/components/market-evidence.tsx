import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { ExternalLink, Lock, RefreshCw, Search } from 'lucide-react'
import { Badge, Button, Card, CardBody, CardHeader } from '@/components/ui'
import type { CatalogItem } from '@/lib/opportunities'
import { countryOf } from '@/lib/countries'
import { SOURCES, ResearchUnavailable, type DemandAssessment, type DemandLevel, type Research, type SourceResult } from '@/lib/research'
import { runResearch } from '@/lib/profile'
import { formatDate } from '@/lib/dates'
import { formatMoney } from '@/lib/money'

const LEVEL_TONE: Record<DemandLevel, 'positive' | 'warning' | 'neutral' | 'negative'> = { strong: 'positive', moderate: 'positive', limited: 'warning', none: 'negative' }

/** Short evidence status for cards and lists. */
export function EvidenceBadge({ item, assessment }: { item: CatalogItem; assessment?: DemandAssessment }) {
  if (!item.research.length) return <Badge title="Job adverts don't measure demand for this">Exploratory</Badge>
  if (!assessment) return <Badge title="Demand is a catalogue estimate until checked">Demand not checked</Badge>
  if (assessment.exploratory) return <Badge title="No usable source">Exploratory: no evidence</Badge>
  return <Badge tone={assessment.stale ? 'warning' : LEVEL_TONE[assessment.level!]} title={`${assessment.confidence} confidence, checked ${formatDate(assessment.retrievedAt.slice(0, 10))}`}>
    {assessment.level![0]!.toUpperCase() + assessment.level!.slice(1)} demand{assessment.stale ? ' (old)' : ''}
  </Badge>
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
      <CardHeader title="Market evidence" description={`Is anyone paying for this, in ${c.name} or remotely? Checked against live job adverts.`}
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

        {item.research.length ? (
          <div className="border-t border-border pt-3">
            <p className="font-medium">Check it yourself <span className="font-normal text-muted">(not counted as evidence)</span></p>
            <p className="text-muted">Freelance marketplaces and business directories have no free data feed, so look at them directly:</p>
            <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              {item.research.slice(0, 2).flatMap((q) => [
                <li key={`u-${q}`}><Ext href={`https://www.upwork.com/nx/search/jobs/?q=${encodeURIComponent(q)}`}>Upwork: “{q}”</Ext></li>,
                <li key={`l-${q}`}><Ext href={`https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(q)}&location=${encodeURIComponent(c.name)}`}>LinkedIn jobs in {c.name}: “{q}”</Ext></li>,
              ])}
            </ul>
            <p className="mt-2 flex items-start gap-1.5 text-xs text-muted"><Lock className="mt-0.5 size-3 shrink-0" />A check sends only {sent} and your country ({country}) to Ledgerline’s research service. Nothing about you or your money is sent.</p>
          </div>
        ) : null}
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
