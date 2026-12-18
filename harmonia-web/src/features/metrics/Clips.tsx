import { useEffect, useRef, useState } from 'react'
import { MODELS, report } from './data'

/** Le même prompt joué par chaque modèle ; un seul son à la fois. */
export default function Clips() {
  const audio = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => () => audio.current?.pause(), [])

  const toggle = (file: string) => {
    audio.current?.pause()
    if (playing === file) {
      setPlaying(null)
      return
    }
    const next = new Audio(`/metrics-audio/${file}`)
    audio.current = next
    next.onended = () => setPlaying(null)
    setFailed(false)
    setPlaying(file)
    next.play().catch((error: unknown) => {
      // Arrêté par un autre clic : ce n'est pas une panne
      if (error instanceof DOMException && error.name === 'AbortError') return
      setPlaying(null)
      setFailed(true)
    })
  }

  return (
    <>
      <div className="mx-scroll">
        <table className="mx-table mx-clips">
          <thead>
            <tr>
              <th scope="col">Text given to the model</th>
              {MODELS.map((m) => (
                <th key={m} scope="col">
                  {m.toUpperCase()}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {report.clips.map((clip) => (
              <tr key={clip.prompt}>
                <th scope="row">{clip.prompt}</th>
                {MODELS.map((m) => {
                  const file = clip.files[m]
                  const on = playing === file
                  return (
                    <td key={m}>
                      <button
                        type="button"
                        className={`mx-play mx-play--${m}`}
                        aria-pressed={on}
                        aria-label={`${on ? 'Stop' : 'Play'} ${clip.prompt}, ${m.toUpperCase()}`}
                        onClick={() => toggle(file)}
                      >
                        <svg viewBox="0 0 16 16" aria-hidden="true">
                          {on ? (
                            <rect x="3" y="3" width="10" height="10" />
                          ) : (
                            <path d="M4 2 L14 8 L4 14 Z" />
                          )}
                        </svg>
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {failed && (
        <p role="alert" className="mx-note">
          This clip did not load. Check your connection and press play again.
        </p>
      )}
    </>
  )
}
