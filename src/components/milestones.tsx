import { useState } from 'react'
import { toast } from 'sonner'
import { Check, NotebookPen } from 'lucide-react'
import { Amount } from './common'
import { Button, Field, Textarea } from './ui'
import { Dialog } from './ui/dialog'
import { setSetting } from '@/db/repo'
import { MILESTONE_REVIEWS_KEY, type MilestoneReviews } from '@/db/schema'
import { formatDate, today } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import type { MilestoneProgress, MilestoneState } from '@/lib/milestones'
import { cn } from '@/lib/utils'

/** R500 → R2 000 → R5 000, from income actually received. */
export function MilestoneTrack({ progress: p, className }: { progress: MilestoneProgress; className?: string }) {
  return (
    <ol className={cn('grid grid-cols-3 gap-2', className)} aria-label="Income milestones">
      {p.milestones.map((m, i) => {
        const done = m.reachedOn !== null
        const current = p.current === i
        const pct = done ? 100 : current ? p.pct : 0
        return (
          <li key={m.target} aria-current={current ? 'step' : undefined}>
            <div className="flex flex-wrap items-center justify-between gap-x-1 text-xs">
              <span className={cn('font-medium num', done ? 'text-positive' : current ? 'text-foreground' : 'text-muted')}>
                {done ? <Check className="mr-0.5 inline size-3.5" /> : null}{formatMoney(m.target, { compact: true })}
              </span>
              <span className="text-muted num">{done ? formatDate(m.reachedOn!).slice(0, 5) : current ? `${pct}%` : ''}</span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${m.title}: ${pct}%`}>
              <div className={cn('h-full transition-[width]', done ? 'bg-positive' : 'bg-accent')} style={{ width: `${pct}%` }} />
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/** The full milestone panel for the Income opportunities dashboard. */
export function MilestonePanel({ progress: p, reviews }: { progress: MilestoneProgress; reviews: MilestoneReviews }) {
  const [reviewing, setReviewing] = useState<MilestoneState | null>(null)
  const cur = p.current === null ? null : p.milestones[p.current]!
  const completed = p.milestones.filter((m) => m.reachedOn)
  return (
    <div className="grid gap-4">
      <MilestoneTrack progress={p} />
      {cur ? (
        <div>
          <p className="text-sm"><span className="font-semibold">{cur.title}:</span> <span className="text-muted">{cur.goal}</span></p>
          <p className="mt-1 text-sm">
            <Amount cents={p.received} className="font-semibold" /> received of <span className="num">{formatMoney(cur.target)}</span>
            <span className="text-muted"> · <span className="num">{formatMoney(p.remaining)}</span> to go · <span className="num">{p.pct}%</span></span>
          </p>
          <details className="mt-1 text-sm">
            <summary className="cursor-pointer text-xs text-accent">What this milestone is about</summary>
            <ul className="mt-1 list-disc pl-5 text-muted">{cur.focus.map((f) => <li key={f}>{f}</li>)}</ul>
          </details>
        </div>
      ) : <p className="text-sm font-medium text-positive">All three milestones reached: <Amount cents={p.received} /> of additional income received.</p>}

      <dl className="grid grid-cols-3 gap-3 rounded-md bg-surface-2/60 px-3 py-2 text-sm">
        <div><dt className="text-xs text-muted">Received</dt><dd><Amount cents={p.received} className="font-medium" /></dd></div>
        <div><dt className="text-xs text-muted">Opportunity costs</dt><dd><Amount cents={p.expenses} className="font-medium" /></dd></div>
        <div><dt className="text-xs text-muted">Net profit</dt><dd><Amount cents={p.net} tone="auto" className="font-medium" /></dd></div>
      </dl>

      {completed.length ? (
        <ul className="grid gap-2 text-sm">
          {completed.map((m) => {
            const r = reviews[String(m.target)]
            return (
              <li key={m.target} className="flex flex-wrap items-start gap-2 border-t border-border pt-2">
                <Check className="mt-0.5 size-4 text-positive" />
                <div className="min-w-0 flex-1">
                  <p><span className="font-medium">{m.title}</span> <span className="text-muted">reached {formatDate(m.reachedOn!)}</span></p>
                  {r ? <p className="mt-0.5 whitespace-pre-wrap text-muted">{r.note}</p> : null}
                </div>
                <Button size="sm" variant="ghost" onClick={() => setReviewing(m)}><NotebookPen />{r ? 'Edit review' : 'Review'}</Button>
              </li>
            )
          })}
        </ul>
      ) : null}
      <p className="text-xs text-muted">Counts only additional income you have recorded as received (not projections or unpaid invoices). Record income on an opportunity, or under Income → Additional income.</p>
      <ReviewDialog milestone={reviewing} reviews={reviews} onClose={() => setReviewing(null)} />
    </div>
  )
}

function ReviewDialog({ milestone, reviews, onClose }: { milestone: MilestoneState | null; reviews: MilestoneReviews; onClose: () => void }) {
  const [note, setNote] = useState('')
  const [k, setK] = useState<MilestoneState | null>(null)
  if (milestone !== k) { setK(milestone); setNote(milestone ? reviews[String(milestone.target)]?.note ?? '' : '') }
  const save = async () => {
    if (!milestone) return
    await setSetting(MILESTONE_REVIEWS_KEY, { ...reviews, [String(milestone.target)]: { note: note.trim(), reviewedOn: today() } })
    toast.success('Review saved')
    onClose()
  }
  return (
    <Dialog open={!!milestone} onOpenChange={(o) => !o && onClose()} title={`Review: ${milestone?.title ?? ''}`}
      description="A few lines for your future self: what got you paid, and what you'd change."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={!note.trim()} onClick={save}>Save review</Button></>}>
      <Field label="What worked, what didn’t, what you’ll do differently" htmlFor="ms-note">
        <Textarea id="ms-note" rows={6} maxLength={3000} value={note} onChange={(e) => setNote(e.target.value)}
          placeholder={'Where did the paying customer come from?\nWhat did they value most?\nWhat took longer than expected?\nWhat will you repeat for the next milestone?'} />
      </Field>
    </Dialog>
  )
}
