import * as api from '../api'
import { displayName } from '../format'
import { ErrorState, Loading } from '../../../ui/States'
import { useResource } from '../../../hooks/useResource'
import '../community.css'

/** Tags à cocher (liste fixe du backend), 5 au maximum. */
export function TagPicker({
  tags,
  onChange,
}: {
  tags: string[]
  onChange: (tags: string[]) => void
}) {
  const tagList = useResource(() => api.getTags(), 'tags')
  const toggle = (slug: string) =>
    onChange(
      tags.includes(slug)
        ? tags.filter((t) => t !== slug)
        : tags.length >= api.LIMITS.tags
          ? tags
          : [...tags, slug],
    )

  return (
    <fieldset className="cm-chipset">
      <legend className="hm-field-label">
        Tags ({tags.length}/{api.LIMITS.tags})
      </legend>
      {tagList.error ? (
        <ErrorState error={tagList.error} />
      ) : !tagList.data ? (
        <Loading label="Loading tags…" />
      ) : (
        tagList.data.map((t) => {
          const checked = tags.includes(t.slug)
          const full = !checked && tags.length >= api.LIMITS.tags
          return (
            <label
              key={t.slug}
              className={`ac-chip${checked ? ' is-active' : ''}${full ? ' is-disabled' : ''}`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={checked}
                disabled={full}
                onChange={() => toggle(t.slug)}
              />
              {t.label}
            </label>
          )
        })
      )}
    </fieldset>
  )
}

/** Amis à cocher. */
export function FriendPicker({
  friends,
  selected,
  onChange,
}: {
  friends: api.Author[]
  selected: number[]
  onChange: (ids: number[]) => void
}) {
  return (
    <fieldset className="cm-chipset">
      <legend className="sr-only">Friends to share with</legend>
      {friends.map((f) => {
        const checked = selected.includes(f.id)
        return (
          <label key={f.id} className={`ac-chip${checked ? ' is-active' : ''}`}>
            <input
              type="checkbox"
              className="sr-only"
              checked={checked}
              onChange={() =>
                onChange(
                  checked
                    ? selected.filter((id) => id !== f.id)
                    : [...selected, f.id],
                )
              }
            />
            {displayName(f)}
          </label>
        )
      })}
    </fieldset>
  )
}
