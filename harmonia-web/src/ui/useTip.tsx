import {
  useEffect,
  useId,
  useState,
  type FocusEvent,
  type MouseEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { showsTip, usePrefs, type TipKind } from '../lib/preferences'

type Anchor = { x: number; top: number; bottom: number }

/**
 * Info-bulle attachée à un élément : renvoie les props à poser sur l'élément
 * et la bulle à rendre à côté. Elle n'apparaît que si le niveau choisi dans
 * les réglages l'autorise (audio : paramètres de son ; interface : le reste).
 *
 * La bulle est rendue dans un portail en position fixe : elle n'est jamais
 * coupée par un conteneur en overflow: hidden.
 */
export function useTip(kind: TipKind, text: string | undefined | null) {
  const { tooltips } = usePrefs()
  const enabled = Boolean(text) && showsTip(tooltips, kind)
  const [anchor, setAnchor] = useState<Anchor | null>(null)
  const id = useId()

  // La bulle suit un élément fixe : on la ferme dès que la page défile
  useEffect(() => {
    if (!anchor) return
    const hide = () => setAnchor(null)
    window.addEventListener('scroll', hide, true)
    window.addEventListener('resize', hide)
    return () => {
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('resize', hide)
    }
  }, [anchor])

  const show = (e: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setAnchor({ x: r.left + r.width / 2, top: r.top, bottom: r.bottom })
  }
  const hide = () => setAnchor(null)

  if (!enabled) return { tipProps: {}, tip: null }

  const below = anchor ? anchor.top < 72 : false
  const tip = anchor
    ? createPortal(
        <span
          id={id}
          role="tooltip"
          className={`hm-tip${below ? ' hm-tip--below' : ''}`}
          style={{
            left: Math.min(Math.max(anchor.x, 136), window.innerWidth - 136),
            top: below ? anchor.bottom : anchor.top,
          }}
        >
          {text}
        </span>,
        document.body,
      )
    : null

  return {
    tipProps: {
      onMouseEnter: show,
      onMouseLeave: hide,
      onFocus: show,
      onBlur: hide,
      'aria-describedby': anchor ? id : undefined,
    },
    tip,
  }
}
