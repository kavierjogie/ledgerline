import * as React from 'react'
import {
  ArrowLeftRight, BarChart3, Briefcase, Gauge, Lightbulb, Menu, PiggyBank, Settings, TrendingDown,
  TrendingUp, Wallet, X, LineChart, FlaskConical, ShieldAlert,
} from 'lucide-react'
import { navigate, type Route } from '@/lib/store'
import { cn } from '@/lib/utils'
import { Button } from './ui'
import { useRecordCount, useSettings } from '@/hooks/data'
import { isDemoMode, setDemoMode } from '@/db/db'
import { differenceInCalendarDays } from 'date-fns'

const NAV: { route: Route; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { route: 'dashboard', label: 'Dashboard', icon: Gauge },
  { route: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
  { route: 'income', label: 'Income', icon: TrendingUp },
  { route: 'expenses', label: 'Expenses', icon: TrendingDown },
  { route: 'budgets', label: 'Budgets', icon: Wallet },
  { route: 'goals', label: 'Savings goals', icon: PiggyBank },
  { route: 'investments', label: 'Investments', icon: LineChart },
  { route: 'insights', label: 'Financial insights', icon: Lightbulb },
  { route: 'opportunities', label: 'Income opportunities', icon: Briefcase },
  { route: 'reports', label: 'Reports', icon: BarChart3 },
  { route: 'settings', label: 'Settings', icon: Settings },
]
export const routeLabel = (r: Route) => NAV.find((n) => n.route === r)?.label ?? ''

function Brand() {
  return (
    <a href="#/dashboard" className="flex items-center gap-2.5 px-2 py-1">
      <img src="/favicon.svg" alt="" className="size-7" />
      <span className="text-[17px] font-semibold tracking-tight">Ledgerline</span>
    </a>
  )
}

function NavList({ route, onNavigate }: { route: Route; onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="grid gap-0.5">
      {NAV.map(({ route: r, label, icon: Icon }) => (
        <a
          key={r}
          href={`#/${r}`}
          onClick={onNavigate}
          aria-current={route === r ? 'page' : undefined}
          className={cn(
            'flex items-center gap-3 rounded-md px-2.5 py-2 text-sm transition-colors',
            route === r ? 'bg-accent-soft font-medium text-foreground' : 'text-muted hover:bg-surface-2 hover:text-foreground',
          )}
        >
          <Icon className={cn('size-4', route === r && 'text-accent')} />
          {label}
        </a>
      ))}
    </nav>
  )
}

function SidebarFooter() {
  return (
    <p className="px-2.5 text-xs leading-relaxed text-muted">
      Your data is stored only in this browser. <a className="underline" href="#/settings">Back it up</a> regularly.
    </p>
  )
}

export function AppShell({ route, children }: { route: Route; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false)
  React.useEffect(() => setOpen(false), [route])
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="no-print sticky top-0 hidden h-dvh flex-col gap-6 border-r border-border bg-surface px-3 py-4 lg:flex">
        <Brand />
        <div className="flex-1 overflow-y-auto"><NavList route={route} /></div>
        <SidebarFooter />
      </aside>

      {/* Mobile top bar + drawer */}
      <div className="no-print sticky top-0 z-40 flex items-center justify-between border-b border-border bg-surface/95 px-3 py-2 backdrop-blur lg:hidden">
        <Brand />
        <Button variant="ghost" size="icon" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}><Menu /></Button>
      </div>
      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col gap-6 bg-surface px-3 py-4 shadow-xl">
            <div className="flex items-center justify-between">
              <Brand />
              <Button variant="ghost" size="icon" aria-label="Close menu" onClick={() => setOpen(false)}><X /></Button>
            </div>
            <div className="flex-1 overflow-y-auto"><NavList route={route} onNavigate={() => setOpen(false)} /></div>
            <SidebarFooter />
          </div>
        </div>
      ) : null}

      <div className="min-w-0">
        <Banners />
        <main className="mx-auto w-full max-w-[1240px] px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  )
}

function Banners() {
  const settings = useSettings()
  const records = useRecordCount()
  const demo = isDemoMode()
  if (!settings) return null
  const last = typeof settings.lastBackupAt === 'string' ? settings.lastBackupAt : null
  const days = typeof settings.backupReminderDays === 'number' ? settings.backupReminderDays : 14
  const snoozed = typeof settings.backupSnoozedUntil === 'string' && settings.backupSnoozedUntil > new Date().toISOString()
  const age = last ? differenceInCalendarDays(new Date(), new Date(last)) : null
  const needsBackup = !demo && !snoozed && days > 0 && (records ?? 0) > 0 && (age === null || age >= days)

  return (
    <div className="no-print">
      {demo ? (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-warning-soft px-4 py-2 text-center text-[13px] text-warning">
          <FlaskConical className="size-4" />
          <span>Demo mode: you're looking at sample data in a separate database. Your real records are untouched.</span>
          <button className="font-medium underline cursor-pointer" onClick={() => setDemoMode(false)}>Exit demo</button>
        </div>
      ) : null}
      {needsBackup ? (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-border bg-surface px-4 py-2 text-center text-[13px]">
          <ShieldAlert className="size-4 text-warning" />
          <span>{age === null ? "You haven't backed up your data yet." : `Last backup was ${age} days ago.`} Browser storage can be cleared without warning.</span>
          <button className="font-medium text-accent underline cursor-pointer" onClick={() => navigate('settings')}>Back up now</button>
        </div>
      ) : null}
    </div>
  )
}
