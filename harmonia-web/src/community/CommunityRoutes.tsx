import Frame from './Frame'
import FriendsPage from './pages/FriendsPage'
import GalleryPage from './pages/GalleryPage'
import LibraryPage from './pages/LibraryPage'
import MyPresetsPage from './pages/MyPresetsPage'
import NotificationSettingsPage from './pages/NotificationSettingsPage'
import PresetPage from './pages/PresetPage'
import SharedPage from './pages/SharedPage'
import { Empty } from './ui'

/**
 * Pages de la partie communautaire, choisies d'après le hash :
 *   #/gallery · #/presets · #/presets/:id · #/shared · #/library
 *   #/friends · #/notifications/settings
 * Chargé à la demande (code splitting) : la landing ne télécharge pas ce code.
 */
export default function CommunityRoutes({ segments }: { segments: string[] }) {
  const [root, sub] = segments

  switch (root) {
    case 'gallery':
      return <GalleryPage />
    case 'shared':
      return <SharedPage />
    case 'library':
      return <LibraryPage />
    case 'friends':
      return <FriendsPage />
    case 'notifications':
      return <NotificationSettingsPage />
    case 'presets': {
      if (!sub) return <MyPresetsPage />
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
