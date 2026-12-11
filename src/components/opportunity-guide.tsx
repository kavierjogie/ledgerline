import { useState } from 'react'
import { toast } from 'sonner'
import { ArrowLeft, Check, Copy, ExternalLink, Play, RotateCcw, X } from 'lucide-react'
import { Amount, MoneyInput } from '@/components/common'
import { Badge, Button, Card, CardBody, CardHeader, Field, Input } from '@/components/ui'
import type { IncomeProfile, Opportunity, ProjectionAssumptions } from '@/db/schema'
import { project, scenarios, whyBest, type Scored } from '@/lib/opportunities'
import { formatMoney } from '@/lib/money'

/** Full implementation guide for one opportunity, personalised with the user's profile and score. */
export function OpportunityGuide({ scored, profile, tracked, onBack, onStart, onSaveAssumptions }: {
  scored: Scored
  profile: IncomeProfile
  tracked?: Opportunity
  onBack: () => void
  onStart: (a: ProjectionAssumptions) => void
  onSaveAssumptions: (a: ProjectionAssumptions) => void
}) {
  const c = scored.item
  const showcase = profile.projects.filter((p) => c.showcase.keywords.some((k) => `${p.name} ${p.description}`.toLowerCase().includes(k)))
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft />All opportunities</Button>
        <span className="flex-1" />
        {tracked ? <Badge tone="positive">In your projects</Badge> : <Button onClick={() => onStart(c.defaults)}><Play />Start as a project</Button>}
      </div>

      <Card>
        <CardHeader title={<span className="text-xl">{c.name}</span>} description={`${c.category} · ${c.difficulty}`}
          action={<Badge tone={scored.score >= 70 ? 'positive' : scored.score >= 55 ? 'warning' : 'neutral'} className="num text-sm">{scored.score}/100</Badge>} />
        <CardBody className="grid gap-4 text-sm">
          <p className="rounded-md bg-accent-soft/50 px-3 py-2"><span className="font-medium">What to do: </span>{c.summary}</p>
          <dl className="grid gap-3 md:grid-cols-2">
            <Def label="The problem you solve">{c.problem}</Def>
            <Def label="Who pays">{c.customer}</Def>
            <Def label="Why it suits you">{whyBest(scored)}</Def>
            <Def label="Why it is commercially viable">{c.whyViable}</Def>
          </dl>
        </CardBody>
      </Card>

      <ScoreCard scored={scored} />

      <Card>
        <CardHeader title="What you need to get started" />
        <CardBody className="grid gap-4 text-sm md:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-muted">Skills</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {scored.matched.map((m) => <Badge key={m.name} tone="positive"><Check className="size-3" />{m.name} · {m.level}</Badge>)}
              {scored.missing.map((s) => <Badge key={s} tone="negative"><X className="size-3" />{s}</Badge>)}
              {c.otherSkills.map((s) => <Badge key={s}>{s}</Badge>)}
            </div>
          </div>
          <div><p className="text-xs font-medium text-muted">Initial costs</p><p className="mt-1">{c.costsNote}</p></div>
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
        <CardHeader title="Step-by-step plan" description={tracked ? 'Tick these off in My projects.' : 'Start this as a project to get these as a checklist with deadlines.'} />
        <CardBody>
          <ol className="grid gap-4">
            {c.stages.map((s, i) => (
              <li key={s.title}>
                <p className="font-medium">Stage {i + 1}: {s.title}</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{s.tasks.map((t) => <li key={t}>{t}</li>)}</ul>
              </li>
            ))}
          </ol>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Outreach message" description={c.outreach.context}
          action={<Button size="sm" variant="outline" onClick={async () => { await navigator.clipboard.writeText(c.outreach.message); toast.success('Copied') }}><Copy />Copy</Button>} />
        <CardBody>
          <pre className="whitespace-pre-wrap rounded-md bg-surface-2/60 p-3 font-sans text-sm">{c.outreach.message}</pre>
          <p className="mt-2 text-xs text-muted">Replace every [bracket] with real details. Only use publicly listed business contact details, and stop after two follow-ups with no reply.</p>
        </CardBody>
      </Card>

      <Projection key={tracked?.id ?? c.key} scored={scored} initial={tracked?.assumptions ?? c.defaults} canSave={!!tracked} onSave={onSaveAssumptions} />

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

function Def({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><dt className="text-xs font-medium text-muted">{label}</dt><dd className="mt-0.5">{children}</dd></div>
}

function List({ label, items }: { label: string; items: string[] }) {
  return <div><p className="text-xs font-medium text-muted">{label}</p><ul className="mt-1 list-disc pl-5">{items.map((t) => <li key={t}>{t}</li>)}</ul></div>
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
