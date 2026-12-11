import { useEffect, useState } from 'react'

// ── Hash routing (works on any static host, no rewrites needed) ───────────────────────────────
export const ROUTES = ['dashboard', 'income', 'expenses', 'opportunities', 'my-opportunities', 'settings'] as const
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
