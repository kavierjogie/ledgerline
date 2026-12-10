import { create } from 'zustand'
import { useEffect, useState } from 'react'
import { periodContaining, shiftPeriod, today, type Period, type PeriodType } from './dates'

/** UI-only state. Financial records live in IndexedDB and are read via live queries. */
interface UIState {
  period: Period
  setPeriodType: (t: PeriodType) => void
  shift: (by: number) => void
  resetPeriod: () => void
}

export const useUI = create<UIState>((set) => ({
  period: periodContaining(today(), 'month'),
  setPeriodType: (t) => set((s) => ({ period: periodContaining(s.period.start > today() ? today() : s.period.start, t) })),
  shift: (by) => set((s) => ({ period: shiftPeriod(s.period, by) })),
  resetPeriod: () => set((s) => ({ period: periodContaining(today(), s.period.type) })),
}))

// ── Hash routing (works on any static host, no rewrites needed) ───────────────────────────────
export const ROUTES = ['dashboard', 'transactions', 'income', 'expenses', 'budgets', 'goals', 'investments', 'insights', 'opportunities', 'reports', 'settings'] as const
export type Route = (typeof ROUTES)[number]

const parse = (): Route => {
  const r = location.hash.replace(/^#\/?/, '').split('?')[0] as Route
  return ROUTES.includes(r) ? r : 'dashboard'
}

export function useRoute() {
  const [route, setRoute] = useState<Route>(parse)
  useEffect(() => {
    const on = () => { setRoute(parse()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
export const navigate = (r: Route) => { location.hash = `/${r}` }

// ── Theme (small preference → localStorage) ─────────────────────────────────────────────────
export type Theme = 'light' | 'dark' | 'system'
const THEME_KEY = 'ledgerline:theme'
export const getTheme = (): Theme => (localStorage.getItem(THEME_KEY) as Theme) || 'system'
export function applyTheme(t: Theme = getTheme()) {
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
}
export function setTheme(t: Theme) {
  localStorage.setItem(THEME_KEY, t)
  applyTheme(t)
}

/** Read a ?key=value from the hash, e.g. #/transactions?tab=recurring */
export const hashParam = (key: string) => new URLSearchParams(location.hash.split('?')[1] ?? '').get(key)
