import { Check } from 'lucide-react'
import { JOURNEY } from '@/lib/journey'
import { cn } from '@/lib/utils'

/** Discover → Research → Validate → First customer → Repeat business → Additional income, with the next step. */
export function JourneySteps({ stage, compact }: { stage: number; compact?: boolean }) {
  const cur = JOURNEY[stage]!
  return (
    <div className="grid gap-2">
      <ol className="flex flex-wrap items-center gap-x-1 gap-y-1 text-xs" aria-label="Your journey to a first paying customer">
        {JOURNEY.map((s, i) => (
          <li key={s.key} className="flex items-center gap-1" aria-current={i === stage ? 'step' : undefined}>
            <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5',
              i < stage ? 'bg-positive/15 text-positive' : i === stage ? 'bg-accent text-accent-foreground font-medium' : 'bg-surface-2 text-muted')}>
              {i < stage ? <Check className="size-3" aria-label="Done" /> : <span className="num">{i + 1}</span>}{s.title}
            </span>
            {i < JOURNEY.length - 1 ? <span aria-hidden className="text-muted">→</span> : null}
          </li>
        ))}
      </ol>
      {compact ? null : <p className="text-sm"><span className="font-medium">{cur.question} </span><span className="text-muted">{cur.next}</span></p>}
    </div>
  )
}
