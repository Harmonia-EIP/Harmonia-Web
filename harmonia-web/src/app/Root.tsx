import { Suspense, lazy } from 'react'
import App from './App'

// Page à part (/metrics), chargée seulement quand on l'ouvre
const MetricsPage = lazy(() => import('../features/metrics/MetricsPage'))

/** Le site, ou la page des métriques quand l'adresse est /metrics. */
export default function Root({ metrics }: { metrics: boolean }) {
  return metrics ? (
    <Suspense fallback={null}>
      <MetricsPage />
    </Suspense>
  ) : (
    <App />
  )
}
