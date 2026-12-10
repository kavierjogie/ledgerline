import { lazy, Suspense, useEffect, type ComponentType } from 'react'
import { Toaster, toast } from 'sonner'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { AppShell } from './components/shell'
import { useRoute, type Route } from './lib/store'
import { useCurrencySync } from './hooks/data'

// Pages load on demand so the shell paints first; the service worker precaches all of them for offline use.
const pages: Record<Route, ComponentType> = {
  dashboard: lazy(() => import('./pages/Dashboard')),
  transactions: lazy(() => import('./pages/Transactions')),
  income: lazy(() => import('./pages/Income')),
  expenses: lazy(() => import('./pages/Expenses')),
  budgets: lazy(() => import('./pages/Budgets')),
  goals: lazy(() => import('./pages/Goals')),
  investments: lazy(() => import('./pages/Investments')),
  insights: lazy(() => import('./pages/Insights')),
  opportunities: lazy(() => import('./pages/Opportunities')),
  reports: lazy(() => import('./pages/Reports')),
  settings: lazy(() => import('./pages/Settings')),
}

function PwaUpdates() {
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW()
  useEffect(() => {
    if (needRefresh) toast('A new version of Ledgerline is available.', { duration: Infinity, action: { label: 'Reload', onClick: () => void updateServiceWorker(true) } })
  }, [needRefresh, updateServiceWorker])
  return null
}

export default function App() {
  const route = useRoute()
  useCurrencySync()
  useEffect(() => {
    // Ask the browser not to evict our IndexedDB under storage pressure (best effort).
    void navigator.storage?.persist?.()
  }, [])
  const Page = pages[route]
  return (
    <AppShell route={route}>
      <Suspense fallback={<div className="h-40" aria-busy="true" />}>
        <Page key={route} />
      </Suspense>
      <Toaster position="bottom-right" toastOptions={{ className: '!bg-surface !text-foreground !border-border' }} />
      <PwaUpdates />
    </AppShell>
  )
}
