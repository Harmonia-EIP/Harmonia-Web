import { useState } from 'react'
import { X } from 'lucide-react'
import * as api from '../api'
import { errorMessage } from '../errors'
import Frame, { PageHead, SignInGate } from '../Frame'
import { useCommunity } from '../session'
import { Empty, ErrorState, Loading, PresetRow } from '../ui'
import { useResource } from '../useResource'

/** « Ma liste » (F28) : la même liste que dans le plugin, 100 presets maximum. */
export default function LibraryPage() {
  const { token, toast } = useCommunity()
  const [removing, setRemoving] = useState<number | null>(null)

  const res = useResource(
    token ? () => api.getLibrary(token) : null,
    `${token}`,
  )

  const remove = async (preset: api.PresetDetail) => {
    setRemoving(preset.id)
    try {
      await api.removeFromLibrary(token, preset.id)
      res.setData(
        (prev) =>
          prev && {
            ...prev,
            count: prev.count - 1,
            items: prev.items.filter((i) => i.preset.id !== preset.id),
          },
      )
      toast({ kind: 'ok', text: `“${preset.name}” removed from your list.` })
    } catch (e) {
      toast({ kind: 'error', text: errorMessage(e) })
    } finally {
      setRemoving(null)
    }
  }

  return (
    <Frame active="library">
      <PageHead
        title="My list"
        lead="The presets you can load in the plugin. Presets that become unavailable leave the list on their own."
      >
        {res.data && (
          <span
            className={`cm-counter${res.data.count >= res.data.limit ? ' is-full' : ''}`}
          >
            {res.data.count} / {res.data.limit}
          </span>
        )}
      </PageHead>

      {!token ? (
        <SignInGate what="your list" />
      ) : res.error ? (
        <ErrorState error={res.error} />
      ) : !res.data ? (
        <Loading />
      ) : res.data.items.length === 0 ? (
        <Empty>
          Your list is empty. Add presets from the gallery or from a preset
          page.
        </Empty>
      ) : (
        <div className="cm-list">
          {res.data.items.map(({ preset }) => (
            <PresetRow
              key={preset.id}
              preset={preset}
              actions={
                <button
                  type="button"
                  className="am-chip-btn"
                  disabled={removing === preset.id}
                  onClick={() => void remove(preset)}
                >
                  <X size={14} strokeWidth={2} />
                  {removing === preset.id ? 'Removing…' : 'Remove'}
                </button>
              }
            />
          ))}
        </div>
      )}
    </Frame>
  )
}
