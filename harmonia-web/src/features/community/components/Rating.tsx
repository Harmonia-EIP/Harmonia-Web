import { Star } from 'lucide-react'
import '../community.css'

export function RatingSummary({
  avg,
  count,
}: {
  avg: number | null
  count: number
}) {
  return (
    <span
      className="cm-rating"
      aria-label={
        avg === null
          ? 'No ratings yet'
          : `Rated ${avg.toFixed(1)} out of 5 by ${count} ${count === 1 ? 'person' : 'people'}`
      }
    >
      <Star size={14} strokeWidth={2} aria-hidden="true" />
      <span aria-hidden="true">
        {avg === null ? '—' : avg.toFixed(1)}
        <small> ({count})</small>
      </span>
    </span>
  )
}

/** Étoiles cliquables (1 à 5). */
export function StarInput({
  value,
  onChange,
  disabled,
}: {
  value: number | null
  onChange: (stars: number) => void
  disabled?: boolean
}) {
  return (
    <div className="cm-stars" role="radiogroup" aria-label="Your rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n === 1 ? '' : 's'}`}
          className={`cm-star${value !== null && n <= value ? ' is-on' : ''}`}
          disabled={disabled}
          onClick={() => onChange(n)}
        >
          <Star size={22} strokeWidth={1.8} />
        </button>
      ))}
    </div>
  )
}
