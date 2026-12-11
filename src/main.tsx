import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { applyTheme } from './lib/store'

applyTheme()
// A deploy can remove the lazy page chunks an open tab still points at: reload once to pick up the new build.
// The session flag stops an endless reload loop if the chunk is genuinely missing (e.g. offline with a stale cache).
window.addEventListener('vite:preloadError', () => {
  if (sessionStorage.getItem('ll-chunk-reload')) return
  sessionStorage.setItem('ll-chunk-reload', '1')
  location.reload()
})
window.addEventListener('load', () => setTimeout(() => sessionStorage.removeItem('ll-chunk-reload'), 10_000))
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
