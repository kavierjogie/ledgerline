import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { applyTheme } from './lib/store'

applyTheme()
// A deploy can remove the lazy page chunks an open tab still points at: reload to pick up the new build.
window.addEventListener('vite:preloadError', () => location.reload())
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
