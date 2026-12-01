import { href, navigate, useHashLocation } from '../../router'
import * as api from '../api'
import Frame, { PageHead, SignInGate } from '../Frame'
import { useCommunity } from '../session'
import { Empty, ErrorState, Loading, Pagination, PresetRow } from '../ui'
import { useResource } from '../useResource'

/** « Partagés avec moi » (F26) : presets que mes amis ont partagés avec moi. */
export default function SharedPage() {
  const { token } = useCommunity()
  const { query } = useHashLocation()
  const page = Math.max(1, Number(query.get('page')) || 1)

  const res = useResource(
    token ? () => api.getSharedWithMe(token, page) : null,
    `${token}|${page}`,
  )

  return (
    <Frame active="shared">
      <PageHead
        title="Shared with me"
        lead="Presets your friends chose to share with you."
      />
      {!token ? (
        <SignInGate what="the presets shared with you" />
      ) : res.error ? (
        <ErrorState error={res.error} />
      ) : !res.data ? (
        <Loading />
      ) : res.data.items.length === 0 ? (
        <Empty>No preset has been shared with you yet.</Empty>
      ) : (
        <>
          <div className="cm-list">
            {res.data.items.map((p) => (
              <PresetRow key={p.id} preset={p} />
            ))}
          </div>
          <Pagination
            page={res.data.page}
            total={res.data.total}
            pageSize={res.data.page_size}
            onPage={(n) => navigate(href('/shared', { page: n }))}
          />
        </>
      )}
    </Frame>
  )
}
