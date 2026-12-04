import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import './InstallGuideModal.css'

/**
 * Modal du guide d'installation Harmonia (VST3 / Standalone).
 *
 * Usage :
 *   const [open, setOpen] = useState(false);
 *   <button onClick={() => setOpen(true)}>Guide d'installation</button>
 *   <InstallGuideModal open={open} onClose={() => setOpen(false)} />
 *
 * Style : celui des modales du site (FeedbackModal), couleur d'accent comprise.
 */

type Tab = 'vst3' | 'standalone'

type Step = {
  title: string
  text: string
  rows?: [string, string][]
}

type Guide = {
  label: string
  intro: string
  steps: Step[]
  note: string
}

type Props = {
  open: boolean
  onClose: () => void
  defaultTab?: Tab
}

const GUIDES: Record<Tab, Guide> = {
  vst3: {
    label: 'VST3 plugin',
    intro: 'Use it in your DAW (FL Studio, Ableton, Reaper…).',
    steps: [
      {
        title: 'Download and extract',
        text: 'Click “Download the plugin” at the top of the page, then extract the .zip archive.',
      },
      {
        title: 'Copy the .vst3 to your VST3 folder',
        text: 'Put Harmonia.vst3 in the VST3 folder of your system:',
        rows: [
          ['Windows', 'C:\\Program Files\\Common Files\\VST3'],
          ['macOS', '/Library/Audio/Plug-Ins/VST3'],
          ['Linux', '~/.vst3'],
        ],
      },
      {
        title: 'Rescan plugins in your DAW',
        text: 'Run the plugin scan again:',
        rows: [
          ['FL Studio', 'Options > Manage plugins > Find installed plugins'],
          ['Ableton Live', 'Preferences > Plug-ins > Rescan'],
          ['Reaper', 'Preferences > Plug-ins > VST > Re-scan'],
          ['Cubase', 'Studio > Plug-in Manager > Update'],
        ],
      },
      {
        title: 'Add Harmonia to your project',
        text: 'Open the plugin browser of your DAW and add Harmonia. You are ready.',
      },
    ],
    note: 'Harmonia does not show up? Check that the .vst3 is out of the .zip and in a scanned folder, then restart your DAW.',
  },
  standalone: {
    label: 'Standalone',
    intro: 'A standalone app, no DAW needed. Windows only.',
    steps: [
      {
        title: 'Download the archive',
        text: 'Click “Download standalone” at the top of the page.',
      },
      {
        title: 'Extract the .zip',
        text: 'Right-click the archive, then “Extract all…”.',
      },
      {
        title: 'Run Harmonia.exe',
        text: 'Double-click Harmonia.exe in the extracted folder.',
      },
    ],
    note: 'If Windows shows “Windows protected your PC”, click “More info”, then “Run anyway”.',
  },
}

const GAP = 12 // px entre les cartes
const DRAG_START = 6 // px avant de considérer que c'est un swipe

/**
 * Wrapper : ne monte le contenu que lorsque la modale est ouverte.
 * L'état interne (onglet, étape, drag) repart donc de zéro à chaque
 * ouverture, sans avoir besoin de useEffect + setState.
 */
export default function InstallGuideModal(props: Props) {
  if (!props.open) return null
  return <ModalContent {...props} />
}

function ModalContent({ onClose, defaultTab = 'vst3' }: Props) {
  const [tab, setTab] = useState<Tab>(defaultTab)
  const [step, setStep] = useState(0)
  const [dragX, setDragX] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [stride, setStride] = useState(0) // largeur d'une carte + gap

  const closeRef = useRef<HTMLButtonElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const gesture = useRef<{
    id: number
    startX: number
    active: boolean
  } | null>(null)

  const guide = GUIDES[tab]
  const total = guide.steps.length
  const isLast = step === total - 1

  const goTo = (i: number) => setStep(Math.min(total - 1, Math.max(0, i)))

  // Changement d'onglet : retour à la 1re carte (fait au clic, pas dans un effet)
  const changeTab = (t: Tab) => {
    setTab(t)
    setStep(0)
    setDragX(0)
    setDragging(false)
  }

  // Mesure la largeur d'une carte (le callback du ResizeObserver
  // est appelé une première fois dès l'observation)
  useLayoutEffect(() => {
    const el = trackRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const card = el.firstElementChild as HTMLElement | null
      if (card) setStride(card.offsetWidth + GAP)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // --- Swipe (souris, tactile, stylet) ---
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    gesture.current = { id: e.pointerId, startX: e.clientX, active: false }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    let dx = e.clientX - g.startX

    if (!g.active) {
      if (Math.abs(dx) < DRAG_START) return
      g.active = true
      setDragging(true)
      e.currentTarget.setPointerCapture(e.pointerId)
    }

    // Résistance aux extrémités
    if ((step === 0 && dx > 0) || (step === total - 1 && dx < 0)) dx *= 0.3
    setDragX(dx)
  }

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    gesture.current = null
    if (!g.active) return

    const dx = e.clientX - g.startX
    const threshold = Math.min(60, stride * 0.15)
    setDragging(false)
    setDragX(0)
    if (dx < -threshold) goTo(step + 1)
    else if (dx > threshold) goTo(step - 1)
  }

  // Échap pour fermer, flèches pour naviguer, blocage du scroll de la page
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') goTo(step + 1)
      if (e.key === 'ArrowLeft') goTo(step - 1)
    }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
    closeRef.current?.focus()
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', onKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose, step, total])

  return createPortal(
    <div
      className="igm-overlay"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="igm-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="igm-title"
      >
        <div className="igm-head">
          <div>
            <p className="igm-eyebrow">User guide</p>
            <h2 className="igm-title" id="igm-title">
              Install Harmonia
            </h2>
            <p className="igm-sub">{guide.intro}</p>
          </div>
          <button
            ref={closeRef}
            className="igm-close"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={16} strokeWidth={2} />
          </button>
        </div>

        <div className="igm-tabs" role="tablist">
          {(Object.keys(GUIDES) as Tab[]).map((key) => (
            <button
              key={key}
              role="tab"
              className="igm-tab"
              aria-selected={tab === key}
              onClick={() => changeTab(key)}
            >
              {GUIDES[key].label}
            </button>
          ))}
        </div>

        <div
          className={`igm-viewport${dragging ? ' igm-dragging' : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          style={{ overflow: 'hidden', touchAction: 'pan-y' }}
        >
          <div
            className="igm-track"
            ref={trackRef}
            style={{
              display: 'flex',
              flexDirection: 'row',
              flexWrap: 'nowrap',
              gap: GAP,
              width: '100%',
              transform: `translateX(${-step * stride + dragX}px)`,
            }}
          >
            {guide.steps.map((s: Step, i: number) => (
              <div
                className="igm-card"
                key={`${tab}-${s.title}`}
                data-active={i === step}
                style={{
                  flex: '0 0 100%',
                  minWidth: 0,
                  boxSizing: 'border-box',
                }}
              >
                <p className="igm-count">
                  Step {i + 1} of {total}
                </p>
                <h3>{s.title}</h3>
                <p className="igm-text">{s.text}</p>
                {s.rows && (
                  <ul className="igm-rows">
                    {s.rows.map(([k, v]: [string, string]) => (
                      <li key={k}>
                        <b>{k}</b>
                        <code>{v}</code>
                      </li>
                    ))}
                  </ul>
                )}
                {i === total - 1 && <p className="igm-note">{guide.note}</p>}
              </div>
            ))}
          </div>
        </div>

        <div className="igm-foot">
          <button
            className="igm-btn"
            onClick={() => goTo(step - 1)}
            disabled={step === 0}
          >
            Back
          </button>

          <div className="igm-dots">
            {guide.steps.map((s: Step, i: number) => (
              <button
                key={s.title}
                className="igm-dot"
                aria-label={`Go to step ${i + 1}`}
                aria-current={i === step}
                onClick={() => goTo(i)}
              />
            ))}
          </div>

          <button
            className="igm-btn igm-btn--primary"
            onClick={() => (isLast ? onClose() : goTo(step + 1))}
          >
            {isLast ? 'Done' : 'Next'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
