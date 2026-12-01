import { useEffect, useState, type FormEvent } from 'react'
import { Search } from 'lucide-react'
import { href, navigate, useHashLocation } from '../../router'
import * as api from '../api'
import { ORIGIN_LABELS } from '../format'
import Frame, { PageHead } from '../Frame'
import { useCommunity } from '../session'
import { Empty, ErrorState, Loading, Pagination, PresetRow } from '../ui'
import { useResource } from '../useResource'

const SORTS: { key: api.GallerySort; label: string }[] = [
  { key: 'recent', label: 'Recent' },
  { key: 'rating', label: 'Top rated' },
  { key: 'popular', label: 'Popular' },
]
const ORIGINS = Object.keys(ORIGIN_LABELS) as api.Origin[]

/** Galerie publique (F27) : accessible sans compte. L'état vit dans l'URL. */
export default function GalleryPage() {
  const { token } = useCommunity()
  const { query } = useHashLocation()

  const sort = (SORTS.find((s) => s.key === query.get('sort'))?.key ??
    'recent') as api.GallerySort
  const tags = query.getAll('tags')
  const origins = query
    .getAll('origin')
    .filter((o): o is api.Origin => ORIGINS.includes(o as api.Origin))
  const q = query.get('q') ?? ''
  const page = Math.max(1, Number(query.get('page')) || 1)

  const [search, setSearch] = useState(q)
  // Suit le champ si l'URL change (bouton retour du navigateur…)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSearch(q)
  }, [q])

  const tagList = useResource(() => api.getTags(), 'tags')

  const res = useResource(
    () => api.getGallery(token, { sort, tags, origin: origins, q, page }),
    JSON.stringify([token, sort, tags, origins, q, page]),
  )

  /** Met à jour l'URL (retour à la page 1 dès qu'un filtre change). */
  const update = (changes: {
    sort?: string
    tags?: string[]
    origin?: string[]
    q?: string
    page?: number
  }) => {
    const next = {
      sort,
      tags,
      origin: origins as string[],
      q,
      page: 1,
      ...changes,
    }
    const params = new URLSearchParams()
    if (next.sort !== 'recent') params.set('sort', next.sort)
    next.tags.forEach((t) => params.append('tags', t))
    next.origin.forEach((o) => params.append('origin', o))
    if (next.q) params.set('q', next.q)
    if (next.page > 1) params.set('page', String(next.page))
    const qs = params.toString()
    navigate(`${href('/gallery')}${qs ? `?${qs}` : ''}`)
  }

  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value]

  const onSearch = (e: FormEvent) => {
    e.preventDefault()
    update({ q: search.trim() })
  }

  return (
    <Frame active="gallery">
      <PageHead
        title="Gallery"
        lead="Presets published by the Harmonia community. Open one to see its parameters, comments and versions."
      />

      <div className="cm-filters">
        <form className="ac-search" role="search" onSubmit={onSearch}>
          <Search size={15} strokeWidth={2} aria-hidden="true" />
          <input
            type="search"
            placeholder="Search by name"
            aria-label="Search presets by name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </form>

        <div className="am-tabs" role="group" aria-label="Sort">
          {SORTS.map((s) => (
            <button
              key={s.key}
              type="button"
              className="am-tab"
              aria-pressed={sort === s.key}
              onClick={() => update({ sort: s.key })}
            >
              {s.label}
            </button>
          ))}
        </div>

        <fieldset className="cm-chipset">
          <legend>Badge (any of)</legend>
          {ORIGINS.map((o) => (
            <label
              key={o}
              className={`ac-chip${origins.includes(o) ? ' is-active' : ''}`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={origins.includes(o)}
                onChange={() => update({ origin: toggle(origins, o) })}
              />
              {ORIGIN_LABELS[o]}
            </label>
          ))}
        </fieldset>

        {tagList.data && tagList.data.length > 0 && (
          <fieldset className="cm-chipset">
            <legend>Tags (all of)</legend>
            {tagList.data.map((t) => (
              <label
                key={t.slug}
                className={`ac-chip${tags.includes(t.slug) ? ' is-active' : ''}`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={tags.includes(t.slug)}
                  onChange={() => update({ tags: toggle(tags, t.slug) })}
                />
                {t.label}
              </label>
            ))}
          </fieldset>
        )}
      </div>

      {res.error ? (
        <ErrorState error={res.error} />
      ) : !res.data ? (
        <Loading />
      ) : res.data.items.length === 0 ? (
        <Empty>No presets found.</Empty>
      ) : (
        <>
          <p className="cm-count">
            {res.data.total} preset{res.data.total === 1 ? '' : 's'}
          </p>
          <div className="cm-list">
            {res.data.items.map((p) => (
              <PresetRow key={p.id} preset={p} />
            ))}
          </div>
          <Pagination
            page={res.data.page}
            total={res.data.total}
            pageSize={res.data.page_size}
            onPage={(n) => update({ page: n })}
          />
        </>
      )}
    </Frame>
  )
}
