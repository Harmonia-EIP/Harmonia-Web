import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ROWS, averageOf, report, score, scoreOf, type RowId } from './data'
import { swarm } from './swarm'

const DOMAIN = [-0.1, 1]
const TICKS = [0, 0.2, 0.4, 0.6, 0.8, 1]
const sounds = report.sounds

type Props = { selected: number; onSelect: (index: number) => void }

/** Un point par son et par modèle ; le son choisi est relié d'une ligne à l'autre. */
export default function SoundChart({ selected, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(960)
  const [hovered, setHovered] = useState<number | null>(null)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => setWidth(el.clientWidth || 960)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const narrow = width < 680
  const radius = narrow ? 2.4 : 3.8
  const left = narrow ? 6 : 150
  const right = narrow ? 6 : 76

  const { rows, height, x } = useMemo(() => {
    const scale = (v: number) =>
      left +
      ((v - DOMAIN[0]) / (DOMAIN[1] - DOMAIN[0])) * (width - left - right)
    const gap = narrow ? 34 : 16
    const placed: {
      id: RowId
      label: string
      middle: number
      reach: number
      /** Place de chaque son ; null quand il n'a pas de valeur sur cette ligne */
      dots: ([number, number] | null)[]
    }[] = []
    for (const row of ROWS) {
      const values = sounds.map((s) => s[row.id])
      const known = values.flatMap((v, i) => (v === null ? [] : [i]))
      const xs = known.map((i) => scale(values[i] as number))
      const ys = swarm(xs, radius)
      const dots: ([number, number] | null)[] = values.map(() => null)
      known.forEach((i, k) => {
        dots[i] = [xs[k], ys[k]]
      })
      const reach = Math.max(18, ...ys.map(Math.abs)) + radius
      const last = placed.at(-1)
      const middle = (last ? last.middle + last.reach : 0) + gap + reach
      placed.push({
        ...row,
        middle,
        reach,
        dots,
      })
    }
    const end = placed[placed.length - 1]
    return { rows: placed, height: end.middle + end.reach + 12, x: scale }
  }, [width, narrow, radius, left, right])

  const shown = hovered ?? selected
  const sound = sounds[shown]
  const picked = rows.flatMap((row) => {
    const dot = row.dots[shown]
    return dot ? [{ id: row.id, x: dot[0], y: row.middle + dot[1] }] : []
  })

  // Le point le plus proche de la souris, dans un rayon de 18 px
  const nearest = (event: React.PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const px = event.clientX - rect.left
    const py = event.clientY - rect.top
    let best: number | null = null
    let distance = 18
    for (const row of rows) {
      if (Math.abs(py - row.middle) > row.reach + 18) continue
      row.dots.forEach((dot, i) => {
        if (!dot) return
        const d = Math.hypot(px - dot[0], py - row.middle - dot[1])
        if (d < distance) {
          distance = d
          best = i
        }
      })
    }
    return best
  }

  return (
    <div className="mx-chart" ref={box}>
      <svg
        width={width}
        height={height + 24}
        role="img"
        aria-label={`Closeness to real recordings of ${sounds.length} sounds for each model. The same numbers are in the table below.`}
        onPointerMove={(e) => setHovered(nearest(e))}
        onPointerLeave={() => setHovered(null)}
        onClick={(e) => {
          const i = nearest(e as unknown as React.PointerEvent<SVGSVGElement>)
          if (i !== null) onSelect(i)
        }}
      >
        {TICKS.map((t) => (
          <g key={t}>
            <line
              className="mx-grid"
              x1={x(t)}
              x2={x(t)}
              y1={narrow ? 26 : 8}
              y2={height}
            />
            <text className="mx-tick" x={x(t)} y={height + 18}>
              {t}
            </text>
          </g>
        ))}

        {rows.map((row) => {
          const mean = averageOf(row.id)
          const labelY = narrow ? row.middle - row.reach - 8 : row.middle + 5
          return (
            <g key={row.id} className={`mx-row mx-row--${row.id}`}>
              <text className="mx-row-label" x={0} y={labelY}>
                {row.label}
              </text>
              {row.dots.map(
                (dot, i) =>
                  dot && (
                    <circle
                      key={i}
                      cx={dot[0]}
                      cy={row.middle + dot[1]}
                      r={radius - 0.5}
                    />
                  ),
              )}
              <line
                className="mx-mean"
                x1={x(mean)}
                x2={x(mean)}
                y1={row.middle - row.reach}
                y2={row.middle + row.reach}
              />
              <text className="mx-row-mean" x={width} y={labelY}>
                {score(mean)}
              </text>
            </g>
          )
        })}

        <polyline
          className="mx-trace"
          points={picked.map((p) => `${p.x},${p.y}`).join(' ')}
        />
        {picked.map((p) => (
          <circle
            key={p.id}
            className={`mx-pick mx-row--${p.id}`}
            cx={p.x}
            cy={p.y}
            r={narrow ? 5.5 : 7}
          />
        ))}
      </svg>

      <p className="mx-readout" aria-live="polite">
        <strong>{sound.name}</strong>
        {ROWS.map((row) => (
          <span key={row.id}>
            {row.label} <b>{scoreOf(sound, row.id)}</b>
          </span>
        ))}
      </p>
    </div>
  )
}
