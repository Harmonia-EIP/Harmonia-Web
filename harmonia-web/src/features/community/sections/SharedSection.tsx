import { useState } from 'react'
import * as api from '../api'
import { SignInGate } from '../Frame'
import { useCommunity } from '../session'
import { Empty, ErrorState, Loading } from '../../../ui/States'
import { Pagination } from '../../../ui/Pagination'
import { PresetRow } from '../components/PresetRow'
import { SectionHead } from '../../../ui/SectionHead'
import { useResource } from '../../../hooks/useResource'
import '../community.css'

/** « Partagés avec moi » (F26) : presets que mes amis ont partagés avec moi. */
export default function SharedSection() {
  const { token } = useCommunity()
  const [page, setPage] = useState(1)

  const res = useResource(
    token ? () => api.getSharedWithMe(token, page) : null,
    `${token}|${page}`,
    { refreshOnFocus: true },
  )

  return (
    <>
      <SectionHead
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
            onPage={setPage}
          />
        </>
      )}
    </>
  )
}
