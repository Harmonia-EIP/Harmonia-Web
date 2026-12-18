import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Styles communs, chargés une fois pour tout le site (l'ordre compte) :
// base, coque, cadre de page, modales et champs, composants du compte, src/ui.
// Chaque fonctionnalité n'importe ensuite que son propre fichier CSS.
import './styles/index.css'
import './styles/shell.css'
import './styles/page.css'
import './styles/modal.css'
import './styles/account-shared.css'
import './styles/ui.css'
import Root from './app/Root.tsx'
import { isMetricsPath } from './features/metrics/path'
import { startHistory } from './lib/router'

const onMetrics = isMetricsPath(window.location.pathname)

if (onMetrics) {
  document.title = 'Harmonia metrics'
  document.body.classList.add('mx-body')
} else {
  // Suit les pages visitées pour les boutons « Back »
  startHistory()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root metrics={onMetrics} />
  </StrictMode>,
)
