import { useState } from 'react'
import { toast } from 'sonner'
import { Lock, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react'
import { MoneyInput } from '@/components/common'
import { Button, Card, CardBody, CardHeader, Field, Input, NativeSelect } from '@/components/ui'
import { ConfirmDialog } from '@/components/ui/dialog'
import { ACTIVITIES, SERVICE_TYPES, SKILL_LEVELS, WORK_MODES, type IncomeProfile, type SkillLevel } from '@/db/schema'
import { DEFAULT_PROFILE, OPPORTUNITY_CATALOG } from '@/lib/opportunities'
import { COUNTRIES } from '@/lib/countries'
import { profileCountry, saveProfile } from '@/lib/profile'

/** Everyday skills offered as one-tap picks. Names match the catalogue's skill names. */
const COMMON_SKILLS = [
  'Excel', 'Administration', 'Communication', 'Customer service', 'Writing', 'Data analysis', 'Bookkeeping', 'Teaching',
  'Graphic design', 'Canva', 'Photography', 'Photo editing', 'Marketing', 'HTML and CSS', 'JavaScript', 'Python',
] as const
/** Every skill name Ledgerline knows, for the add-skill suggestions. */
const KNOWN_SKILLS = [...new Set([...COMMON_SKILLS, ...OPPORTUNITY_CATALOG.flatMap((c) => [...c.skills, ...c.buildsOn])])].sort()

const PRIVACY = 'Stays on this device. When you check market evidence, only the opportunity’s search phrases and your country are sent; never your skills, area, income or expenses.'

async function save(p: IncomeProfile) {
  const error = await saveProfile(p)
  if (error) toast.error(error)
}

const chip = (on: boolean) => `cursor-pointer rounded-full border px-3 py-1 text-[13px] transition-colors ${on ? 'border-accent bg-accent-soft text-foreground' : 'border-border-strong text-muted hover:text-foreground'}`
const toggle = <T,>(list: readonly T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

/** First-run card: the minimum needed for useful recommendations, in under a minute. */
export function SkillsQuickStart({ profile }: { profile: IncomeProfile }) {
  const [picked, setPicked] = useState<string[]>([])
  const [country, setCountry] = useState(profileCountry(profile))
  const [hours, setHours] = useState(profile.hoursPerWeek)
  const [budget, setBudget] = useState<number | null>(profile.startupBudgetCents)
  const submit = async () => {
    const error = await saveProfile({
      ...profile, country, hoursPerWeek: hours, startupBudgetCents: budget ?? 0,
      skills: [...profile.skills, ...picked.map((name) => ({ name, level: 'intermediate' as const, enjoy: false, improve: false }))],
    })
    if (error) toast.error(error)
    else toast.success('Profile saved. Your recommendations are below.')
  }
  return (
    <Card className="border-accent/40">
      <CardHeader title={<span className="flex items-center gap-2"><Sparkles className="size-4 text-accent" />What can you already do?</span>}
        description="Pick the skills you use at work or at home. Ledgerline matches them to opportunities people pay for, and shows what you could learn next." />
      <CardBody className="grid gap-5">
        <Chips label="Your skills (tap all that apply)" options={COMMON_SKILLS} value={picked} onChange={setPicked} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Country" htmlFor="qs-country" hint="Used to research local demand.">
            <NativeSelect id="qs-country" value={country} onChange={(e) => setCountry(e.target.value)}>{COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</NativeSelect>
          </Field>
          <Field label="Hours a week you could spare" htmlFor="qs-hours">
            <Input id="qs-hours" type="number" min={0} max={80} value={hours} onChange={(e) => setHours(Math.max(0, Math.min(80, Number(e.target.value) || 0)))} />
          </Field>
          <Field label="Most you'd spend to start" htmlFor="qs-budget"><MoneyInput id="qs-budget" allowZero value={budget} onChange={setBudget} /></Field>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={!picked.length} onClick={() => void submit()}>Show my opportunities</Button>
          <p className="flex items-center gap-1.5 text-xs text-muted"><Lock className="size-3.5" />{PRIVACY}</p>
        </div>
      </CardBody>
    </Card>
  )
}

export function IncomeProfileEditor({ profile }: { profile: IncomeProfile }) {
  const p = profile
  const update = (patch: Partial<IncomeProfile>) => save({ ...p, ...patch })
  const [newSkill, setNewSkill] = useState('')
  const [resetting, setResetting] = useState(false)
  const addSkill = () => {
    const name = newSkill.trim()
    if (!name) return
    if (p.skills.some((s) => s.name.toLowerCase() === name.toLowerCase())) { toast.error(`${name} is already listed`); return }
    void update({ skills: [...p.skills, { name, level: 'beginner', enjoy: false, improve: false }] })
    setNewSkill('')
  }
  return (
    <div className="grid gap-5">
      <p className="flex items-start gap-1.5 text-sm text-muted"><Lock className="mt-0.5 size-3.5 shrink-0" />Recommendations are calculated from this profile. Skill levels change the score: beginner counts half as much as advanced. {PRIVACY}</p>

      <Card>
        <CardHeader title="Where you are" description="Your country decides which local job market is researched. International remote work is always included." />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <Field label="Country" htmlFor="pf-country">
            <NativeSelect id="pf-country" value={profileCountry(p)} onChange={(e) => void update({ country: e.target.value })}>{COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</NativeSelect>
          </Field>
          <Field label="General area (optional)" htmlFor="pf-region" hint="City or province, for your own reference. Not sent anywhere.">
            <Input id="pf-region" maxLength={80} defaultValue={p.region ?? ''} key={p.region ?? ''} placeholder="e.g. Durban"
              onBlur={(e) => { const v = e.target.value.trim(); if (v !== (p.region ?? '')) void update({ region: v || undefined }) }} />
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Skills" description="Set an honest level. Mark skills you enjoy or want to improve." />
        <CardBody>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted"><th className="py-1 font-medium">Skill</th><th className="py-1 font-medium">Level</th><th className="py-1 text-center font-medium">Enjoy</th><th className="py-1 text-center font-medium">Improve</th><th /></tr></thead>
              <tbody className="divide-y divide-border">
                {p.skills.map((s, i) => {
                  const set = (patch: Partial<typeof s>) => update({ skills: p.skills.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
                  return (
                    <tr key={s.name}>
                      <td className="py-1.5 pr-2">{s.name}</td>
                      <td className="py-1.5 pr-2">
                        <NativeSelect aria-label={`${s.name} level`} className="h-8 w-36 text-[13px]" value={s.level} onChange={(e) => void set({ level: e.target.value as SkillLevel })}>
                          {SKILL_LEVELS.map((l) => <option key={l} value={l}>{l[0]!.toUpperCase() + l.slice(1)}</option>)}
                        </NativeSelect>
                      </td>
                      <td className="py-1.5 text-center"><input type="checkbox" aria-label={`Enjoy ${s.name}`} checked={s.enjoy} onChange={(e) => void set({ enjoy: e.target.checked })} /></td>
                      <td className="py-1.5 text-center"><input type="checkbox" aria-label={`Improve ${s.name}`} checked={s.improve} onChange={(e) => void set({ improve: e.target.checked })} /></td>
                      <td className="py-1.5 text-right"><Button size="icon-sm" variant="ghost" aria-label={`Remove ${s.name}`} onClick={() => void update({ skills: p.skills.filter((_, j) => j !== i) })}><Trash2 /></Button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); addSkill() }}>
            <Input aria-label="New skill" placeholder="Add a skill, e.g. Excel" maxLength={60} list="known-skills" value={newSkill} onChange={(e) => setNewSkill(e.target.value)} />
            <datalist id="known-skills">{KNOWN_SKILLS.map((k) => <option key={k} value={k} />)}</datalist>
            <Button type="submit" variant="outline" disabled={!newSkill.trim()}><Plus />Add</Button>
          </form>
        </CardBody>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <TextList title="Experience and strengths" items={p.experience} max={300} onChange={(experience) => update({ experience })} />
        <TextList title="Certifications" items={p.certifications} max={200} onChange={(certifications) => update({ certifications })} />
      </div>

      <ProjectList profile={p} onChange={(projects) => update({ projects })} />

      <Card>
        <CardHeader title="Preferences and resources" />
        <CardBody className="grid gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Hours available per week" htmlFor="pf-hours">
              <Input id="pf-hours" type="number" min={0} max={80} defaultValue={p.hoursPerWeek} key={p.hoursPerWeek}
                onBlur={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= 0 && v <= 80 && v !== p.hoursPerWeek) void update({ hoursPerWeek: v }) }} />
            </Field>
            <Field label="Start-up budget" htmlFor="pf-budget" hint="The most you're willing to spend before earning anything.">
              <BudgetInput value={p.startupBudgetCents} onSave={(startupBudgetCents) => update({ startupBudgetCents })} />
            </Field>
          </div>
          <Chips label="Preferred ways of working" options={WORK_MODES} value={p.workModes} onChange={(workModes) => update({ workModes })} />
          <Chips label="Services you're comfortable selling" options={SERVICE_TYPES} value={p.services} onChange={(services) => update({ services })} />
          <Chips label="Activities you'd prefer to avoid" options={ACTIVITIES} value={p.avoid} onChange={(avoid) => update({ avoid })} />
        </CardBody>
      </Card>

      <div><Button variant="ghost" onClick={() => setResetting(true)}><RotateCcw />Reset profile to the starting profile</Button></div>
      <ConfirmDialog open={resetting} onOpenChange={setResetting} title="Reset your profile?" description="Your skills, experience, projects and preferences go back to the starting profile. Projects and recorded money are not affected."
        confirmLabel="Reset profile" onConfirm={async () => { await save(DEFAULT_PROFILE); setResetting(false); toast.success('Profile reset') }} />
    </div>
  )
}

function BudgetInput({ value, onSave }: { value: number; onSave: (v: number) => void }) {
  const [v, setV] = useState<number | null>(value)
  return (
    <div className="flex gap-2">
      <div className="flex-1"><MoneyInput id="pf-budget" allowZero value={v} onChange={setV} /></div>
      <Button variant="outline" disabled={v === null || v === value} onClick={() => v !== null && onSave(v)}>Save</Button>
    </div>
  )
}

function Chips<T extends string>({ label, options, value, onChange }: { label: string; options: readonly T[]; value: readonly T[]; onChange: (v: T[]) => void }) {
  return (
    <div>
      <p className="text-[13px] font-medium">{label}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o} type="button" role="checkbox" aria-checked={value.includes(o)} className={chip(value.includes(o))} onClick={() => onChange(toggle(value, o))}>
            {o[0]!.toUpperCase() + o.slice(1)}
          </button>
        ))}
      </div>
    </div>
  )
}

function TextList({ title, items, max, onChange }: { title: string; items: string[]; max: number; onChange: (v: string[]) => void }) {
  const [text, setText] = useState('')
  return (
    <Card>
      <CardHeader title={title} />
      <CardBody>
        {items.length ? (
          <ul className="grid gap-1 text-sm">
            {items.map((t, i) => (
              <li key={`${i}-${t}`} className="flex items-start justify-between gap-2">
                <span>{t}</span>
                <Button size="icon-sm" variant="ghost" aria-label={`Remove ${t}`} onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 /></Button>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted">None listed.</p>}
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { onChange([...items, text.trim()]); setText('') } }}>
          <Input aria-label={`Add to ${title}`} placeholder="Add" maxLength={max} value={text} onChange={(e) => setText(e.target.value)} />
          <Button type="submit" variant="outline" disabled={!text.trim()}><Plus />Add</Button>
        </form>
      </CardBody>
    </Card>
  )
}

function ProjectList({ profile, onChange }: { profile: IncomeProfile; onChange: (v: IncomeProfile['projects']) => void }) {
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  return (
    <Card>
      <CardHeader title="Portfolio projects" description="Guides suggest which of these to show to customers." />
      <CardBody>
        <ul className="grid gap-1 text-sm">
          {profile.projects.map((pr, i) => (
            <li key={`${i}-${pr.name}`} className="flex items-start justify-between gap-2">
              <span><span className="font-medium">{pr.name}</span>{pr.description ? <span className="text-muted"> — {pr.description}</span> : null}</span>
              <Button size="icon-sm" variant="ghost" aria-label={`Remove ${pr.name}`} onClick={() => onChange(profile.projects.filter((_, j) => j !== i))}><Trash2 /></Button>
            </li>
          ))}
        </ul>
        <form className="mt-3 grid gap-2 sm:grid-cols-[1fr_2fr_auto]" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { onChange([...profile.projects, { name: name.trim(), description: desc.trim() }]); setName(''); setDesc('') } }}>
          <Input aria-label="Project name" placeholder="Project name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          <Input aria-label="Project description" placeholder="Short description" maxLength={300} value={desc} onChange={(e) => setDesc(e.target.value)} />
          <Button type="submit" variant="outline" disabled={!name.trim()}><Plus />Add</Button>
        </form>
      </CardBody>
    </Card>
  )
}
