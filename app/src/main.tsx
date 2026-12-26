import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Self-hosted fonts (SIL Open Font License 1.1) - bundled by Vite, no third-party font request.
// AP-09.1D: Hanken Grotesk (interface, variable) and Cormorant Garamond (display), latin + latin-ext subsets,
// vendored under src/assets/fonts with their OFL licences; see docs/design/design-system.md §4.
import './assets/fonts/fonts.css'
// Bifrost styles (AP-09.1, re-themed in AP-09.1D; see docs/design/design-system.md), in cascade order.
import './styles/tokens.css'
import './styles/base.css'
import './styles/components.css'
import './styles/shell.css'
import './styles/pages.css'
import './styles/planner.css'
import './styles/research.css'
import './styles/compare.css'
import './styles/country.css'
import './styles/discover.css'
import './styles/profile.css'
import './styles/workspace.css'
import './styles/brand.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
