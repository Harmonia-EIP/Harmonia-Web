import { useMemo, type CSSProperties } from 'react'
import { Download } from 'lucide-react'
import { routes } from '../../../lib/router'
import type { PresetSummary } from '../api'
import { useCommunity } from '../session'
import { displayName } from '../format'
import { AuthorChip } from '../components/PresetRow'
import { RatingSummary } from '../components/Rating'
import { presetHue, wavePath } from './presetWave'
import { usePresetParameters } from './usePresetParameters'
import './cassette.css'

/** Bobine de la fenêtre : tourne au survol de la cassette. */
function Reel() {
  return (
    <svg className="cs-reel" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <rect
          key={a}
          x="11"
          y="3.2"
          width="2"
          height="4.2"
          rx="1"
          transform={`rotate(${a} 12 12)`}
        />
      ))}
      <circle cx="12" cy="12" r="3.4" className="cs-reel-hub" />
    </svg>
  )
}

/**
 * Preset de la galerie en cassette : étiquette à sa couleur, nom écrit
 * dessus et l'onde dessinée à partir de ses paramètres.
 */
export function Cassette({ preset }: { preset: PresetSummary }) {
  const { token } = useCommunity()
  const { ref, parameters } = usePresetParameters<HTMLElement>(token, preset.id)
  // Pas encore lus : trait plat en pointillés, l'onde se dessine ensuite
  const wave = useMemo(
    () => (parameters ? wavePath(parameters, 200, 44) : 'M0 22 L200 22'),
    [parameters],
  )
  const style = {
    '--cs-h': presetHue(preset.name, preset.id),
  } as CSSProperties

  return (
    <article ref={ref} className="cs-card" style={style}>
      <a
        className="cs-tape"
        href={routes.preset(preset.id)}
        aria-label={`${preset.name}, by ${displayName(preset.author)}`}
      >
        <span className="cs-screws" aria-hidden="true" />
        <span className="cs-label">
          <span className="cs-name">{preset.name}</span>
          {preset.tags[0] && (
            <span className="cs-side" aria-hidden="true">
              {preset.tags[0]}
            </span>
          )}
          <svg
            className={`cs-wave${parameters ? ' is-ready' : ''}`}
            viewBox="0 0 200 44"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {/* longueur ramenée à 1 : l'animation de tracé la parcourt en entier */}
            <path d={wave} pathLength={parameters ? 1 : undefined} />
          </svg>
          <span className="cs-window" aria-hidden="true">
            <Reel />
            <span className="cs-strip" />
            <Reel />
          </span>
        </span>
        <span className="cs-foot" aria-hidden="true" />
      </a>

      <div className="cs-meta">
        <AuthorChip author={preset.author} />
        <span className="cs-stats">
          <RatingSummary avg={preset.rating_avg} count={preset.rating_count} />
          <span
            className="cs-saves"
            title="Number of people who added this preset to their presets"
          >
            <Download size={12} strokeWidth={2} aria-hidden="true" />
            <span aria-hidden="true">{preset.saves_count}</span>
            <span className="sr-only">
              Added by {preset.saves_count} people
            </span>
          </span>
        </span>
      </div>
    </article>
  )
}
