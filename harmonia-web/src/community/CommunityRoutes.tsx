import Frame from './Frame'
import GalleryPage from './pages/GalleryPage'
import NotificationSettingsPage from './pages/NotificationSettingsPage'
import PresetPage from './pages/PresetPage'
import { routes } from '../router'
import { useLayoutEffect } from 'react'
import { Empty } from './ui'

/**
 * Pages de la partie communautaire, choisies d'après le hash :
 *   #/gallery · #/presets/:id · #/notifications/settings
 * Les anciennes pages #/presets, #/shared, #/friends, #/library, #/history
 * sont devenues des sections de la page compte : on y redirige.
 * Chargé à la demande (code splitting) : la landing ne télécharge pas ce code.
 */
export default function CommunityRoutes({ segments }: { segments: string[] }) {
  const [root, sub] = segments

  switch (root) {
    case 'gallery':
      return <GalleryPage />
    case 'shared':
      return <Redirect to={routes.shared} />
    case 'library': // ancienne « My list », fusionnée dans My presets
      return <Redirect to={routes.myPresets} />
    case 'friends':
      return <Redirect to={routes.friends} />
    case 'history':
      return <Redirect to={routes.history} />
    case 'notifications':
      return <NotificationSettingsPage />
    case 'presets': {
      if (!sub) return <Redirect to={routes.myPresets} />
      const id = Number(sub)
      if (Number.isInteger(id) && id > 0) return <PresetPage key={id} id={id} />
      break
    }
  }

  return (
    <Frame active={null}>
      <Empty>Page or resource not found.</Empty>
    </Frame>
  )
}

/** Remplace l'entrée d'historique (le bouton retour ne reboucle pas). */
function Redirect({ to }: { to: string }) {
  useLayoutEffect(() => {
    window.location.replace(to)
  }, [to])
  return null
}
