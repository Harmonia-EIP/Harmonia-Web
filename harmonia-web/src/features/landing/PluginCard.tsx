import { useRef, useState, type PointerEvent } from 'react'
import { BookOpen, Maximize2, RotateCcw } from 'lucide-react'
import { detectOs } from '../../lib/platform'
import { GUIDES, type Tab } from './guideContent'

/**
 * Image du plugin sur l'accueil. Un clic la retourne : au dos, le guide
 * d'installation en bref (Windows / macOS), et un lien vers le guide
 * complet (modale, avec les dossiers et les menus de chaque DAW).
 */
export default function PluginCard({
  onOpenGuide,
}: {
  onOpenGuide: (tab: Tab) => void
}) {
  const [flipped, setFlipped] = useState(false)
  const [tab, setTab] = useState<Tab>(detectOs)
  const guide = GUIDES[tab]
  const tilt = useRef<HTMLDivElement>(null)

  // Inclinaison vers la souris : jusqu'à ~9° de côté, ~7° en hauteur
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = tilt.current
    if (!el || e.pointerType !== 'mouse') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    el.style.setProperty('--hm-tilt-y', `${(x * 18).toFixed(2)}deg`)
    el.style.setProperty('--hm-tilt-x', `${(-y * 14).toFixed(2)}deg`)
  }
  const onLeave = () => {
    tilt.current?.style.removeProperty('--hm-tilt-x')
    tilt.current?.style.removeProperty('--hm-tilt-y')
  }

  return (
    <div
      className={`harmonia-synth-preview hm-flip${flipped ? ' is-flipped' : ''}`}
    >
      {/* Inclinaison à la souris (enveloppe) ; retournement (dedans) */}
      <div
        ref={tilt}
        className="hm-tilt"
        onPointerMove={onMove}
        onPointerLeave={onLeave}
      >
        <div className="hm-flip-inner">
          {/* Recto : l'image, cliquable en entier */}
          <button
            type="button"
            className="hm-flip-face hm-flip-front"
            onClick={() => setFlipped(true)}
            aria-label="Show the user guide"
            aria-hidden={flipped}
            inert={flipped}
          >
            <img src="/harmonia-v1-visual.png" alt="" />
            <span className="hm-flip-hint" aria-hidden="true">
              <BookOpen size={14} strokeWidth={2} />
              User guide
            </span>
          </button>

          {/* Verso : le guide en bref */}
          <section
            className="hm-flip-face hm-flip-back"
            aria-label="User guide"
            aria-hidden={!flipped}
            inert={!flipped}
          >
            <header className="hm-flip-head">
              <strong>User guide</strong>
              <button
                type="button"
                className="hm-flip-icon"
                onClick={() => setFlipped(false)}
                aria-label="Back to the plugin picture"
              >
                <RotateCcw size={15} strokeWidth={2} />
              </button>
            </header>

            <div className="hm-flip-tabs" role="group" aria-label="System">
              {(Object.keys(GUIDES) as Tab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={tab === t}
                  className={tab === t ? 'is-active' : undefined}
                  onClick={() => setTab(t)}
                >
                  {GUIDES[t].label}
                </button>
              ))}
            </div>

            <p className="hm-flip-intro">{guide.intro}</p>
            <ol className="hm-flip-steps">
              {guide.steps.map((s) => (
                <li key={s.title}>{s.title}</li>
              ))}
            </ol>

            <button
              type="button"
              className="hm-flip-more"
              onClick={() => onOpenGuide(tab)}
            >
              <Maximize2 size={13} strokeWidth={2} />
              Full guide, step by step
            </button>
          </section>
        </div>
      </div>
    </div>
  )
}
