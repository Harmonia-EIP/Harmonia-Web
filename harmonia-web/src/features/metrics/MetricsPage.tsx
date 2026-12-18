import { useState } from 'react'
import dataUrl from './metrics.json?url'
import {
  MODELS,
  ROWS,
  averageOf,
  closeness,
  count,
  duration,
  longDate,
  report,
  score,
  scoreOf,
  signed,
  type ModelId,
} from './data'
import Clips from './Clips'
import SoundChart from './SoundChart'
import { useLive } from './useLive'
import './metrics.css'

const AI_REPO = 'https://github.com/Harmonia-EIP/Harmonia-AI'
const sounds = report.sounds
const byV4 = sounds.map((s, i) => ({ ...s, i })).sort((a, b) => b.v4 - a.v4)
const closest = byV4.slice(0, 8)
const furthest = byV4.slice(-8).reverse()
const tests = report.tests.reduce((sum, t) => sum + t.passed, 0)
const modelOf = (id: ModelId) => report.models.find((m) => m.id === id)!

type Measure = keyof typeof report.measures

/** Moyenne et intervalle de confiance d'une mesure, pour chaque modèle. */
const measured = (measure: Measure) => (id: ModelId) => {
  const m = report.measures[measure].models[id]
  return (
    <>
      {score(m.mean)}
      <small>
        {score(m.low)} to {score(m.high)}
      </small>
    </>
  )
}

const COMPARISON: {
  label: string
  detail: string
  cell: (id: ModelId) => React.ReactNode
}[] = [
  {
    label: 'Closeness to real recordings',
    detail: `${closeness.models.v4.n} kinds of sound`,
    cell: measured('real_classes'),
  },
  {
    label: 'Everyday descriptions, English',
    detail: 'closeness to the recording described, 100 sentences',
    cell: measured('real_descriptions_en'),
  },
  {
    label: 'The same descriptions, French',
    detail: 'machine-translated',
    cell: measured('real_descriptions_fr'),
  },
  {
    label: 'Match with the text',
    detail: `all ${report.measures.text_all.models.v4.n} prompts`,
    cell: measured('text_all'),
  },
  {
    label: 'Time per preset',
    detail: `laptop limited to ${report.speed.threads} cores`,
    cell: (id) => duration(modelOf(id).seconds),
  },
  {
    label: 'First request on our server',
    detail: 'one request, model loading included',
    cell: (id) => {
      const seconds = modelOf(id).server_first_request
      return seconds === null ? 'Not measured' : duration(seconds)
    },
  },
  {
    label: 'Peak memory',
    detail: 'whole process',
    cell: (id) => `${modelOf(id).memory_gb.toFixed(1)} GB`,
  },
  {
    label: 'Model download',
    detail: 'sound library not included',
    cell: (id) => `${modelOf(id).download_mb} MB`,
  },
  {
    label: 'Released',
    detail: '',
    cell: (id) => longDate(modelOf(id).released),
  },
]

function Extremes({
  title,
  items,
  onSelect,
}: {
  title: string
  items: typeof byV4
  onSelect: (i: number) => void
}) {
  return (
    <div>
      <h3>{title}</h3>
      <ul className="mx-bars">
        {items.map((s) => (
          <li key={s.name}>
            <button type="button" onClick={() => onSelect(s.i)}>
              <span className="mx-bars-name">{s.name}</span>
              <span className="mx-bars-plot" aria-hidden="true">
                <span
                  className="mx-bars-fill"
                  style={{ width: `${Math.max(0, s.v4) * 100}%` }}
                />
                {s.real !== null && (
                  <span
                    className="mx-bars-real"
                    style={{ left: `${s.real * 100}%` }}
                  />
                )}
              </span>
              <span className="mx-bars-value">{score(s.v4)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function MetricsPage() {
  const [selected, setSelected] = useState(() =>
    Math.max(
      0,
      sounds.findIndex((s) => s.name === 'church bell'),
    ),
  )
  const { api, release } = useLive()

  return (
    <div className="mx-page">
      <header className="mx-top">
        <a className="mx-home" href="/">
          <img src="/harmonia-logo.png" alt="" width="44" height="44" />
          Harmonia
        </a>
        <nav aria-label="Page links">
          <a href={dataUrl} download="harmonia-metrics.json">
            Download the data
          </a>
          <a href={AI_REPO}>Source code</a>
        </nav>
      </header>

      <main>
        <section className="mx-intro">
          <h1>Harmonia metrics</h1>
          <p>
            Harmonia turns a sentence into a synthesizer preset. Here is how
            close its four released models get to the sound that was asked for,
            how fast they answer, and where they still fail.
          </p>
          <p>
            Our latest model, V4, scores {score(averageOf('v4'))} for closeness
            to real recordings. Compared the same way, a real recording scores{' '}
            {score(averageOf('real'))}. V1 scored {score(averageOf('v1'))}, no
            better than settings drawn at random.
          </p>
        </section>

        <section aria-labelledby="mx-sounds">
          <h2 id="mx-sounds">Closeness to real recordings</h2>
          <p className="mx-text">
            Each dot is one of {sounds.length} sounds, from accordion to wind.
            The model gets its name, the Harmonia synth plays the preset, and a
            listening model that took no part in training compares the result
            with real recordings. 1 means identical. The black bar is the
            average.
          </p>
          <label className="mx-select">
            Follow one sound across the models
            <select
              value={selected}
              onChange={(e) => setSelected(Number(e.target.value))}
            >
              {sounds.map((s, i) => (
                <option key={s.name} value={i}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <SoundChart selected={selected} onSelect={setSelected} />

          <div className="mx-pair">
            <Extremes
              title="What V4 does best"
              items={closest}
              onSelect={setSelected}
            />
            <Extremes
              title="Where V4 fails"
              items={furthest}
              onSelect={setSelected}
            />
          </div>
          <p className="mx-note">
            The black mark is the score of real recordings. It is missing for
            the {sounds.filter((s) => s.real === null).length} sounds that have
            a single recording. Choose a sound to see it in the chart above.
          </p>

          <details className="mx-details">
            <summary>All {sounds.length} sounds in a table</summary>
            <div className="mx-scroll mx-scroll--tall">
              <table className="mx-table mx-table--dense">
                <thead>
                  <tr>
                    <th scope="col">Sound</th>
                    {ROWS.map((r) => (
                      <th key={r.id} scope="col">
                        {r.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sounds.map((s) => (
                    <tr key={s.name}>
                      <th scope="row">{s.name}</th>
                      {ROWS.map((r) => (
                        <td key={r.id}>{scoreOf(s, r.id)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>

        <section aria-labelledby="mx-listen">
          <h2 id="mx-listen">Hear the difference</h2>
          <p className="mx-text">
            The same five texts given to each model, all played at the same
            loudness. We picked them to show progress and one clear failure: no
            version makes a convincing slamming door (“Porte qui claque”).
          </p>
          <Clips />
        </section>

        <section aria-labelledby="mx-models">
          <h2 id="mx-models">The four models side by side</h2>
          <div className="mx-scroll">
            <table className="mx-table mx-compare">
              <thead>
                <tr>
                  <td />
                  {MODELS.map((m) => (
                    <th key={m} scope="col" className={`mx-col--${m}`}>
                      {m.toUpperCase()}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMPARISON.map((row) => (
                  <tr key={row.label}>
                    <th scope="row">
                      {row.label}
                      {row.detail && <small>{row.detail}</small>}
                    </th>
                    {MODELS.map((m) => (
                      <td key={m} className={`mx-col--${m}`}>
                        {row.cell(m)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mx-text">
            V3 and V4 take seconds because they play and listen to about 32
            presets before answering. V1 and V2 answer at once, without
            listening. The small figures are 95% confidence intervals.
          </p>
        </section>

        <section aria-labelledby="mx-ear">
          <h2 id="mx-ear">Blind listening tests</h2>
          <p className="mx-text">
            One member of the team rated each sound from 1 to 5 without knowing
            which model made it. Each square is one text.
          </p>
          <div className="mx-rounds">
            {report.listening.map((r) => (
              <div key={r.new}>
                <h3>
                  {r.new} against {r.old}
                </h3>
                <p className="mx-marks">
                  {r.old} <b>{r.old_mean.toFixed(1)}</b>, {r.new}{' '}
                  <b>{r.new_mean.toFixed(1)}</b> out of 5
                </p>
                <div className="mx-squares" aria-hidden="true">
                  {Array.from({ length: r.prompts }, (_, i) => (
                    <span
                      key={i}
                      className={
                        i < r.wins
                          ? 'is-win'
                          : i < r.wins + r.ties
                            ? 'is-tie'
                            : 'is-loss'
                      }
                    />
                  ))}
                </div>
                <ul className="mx-key">
                  <li>
                    <span className="is-win" /> {r.new} better: {r.wins}
                  </li>
                  <li>
                    <span className="is-tie" /> Same rating: {r.ties}
                  </li>
                  <li>
                    <span className="is-loss" /> {r.old} better: {r.losses}
                  </li>
                </ul>
                <p className="mx-note">
                  Average difference {signed(r.gain.mean)}, 95% interval{' '}
                  {signed(r.gain.low)} to {signed(r.gain.high)}.{' '}
                  {r.gain.low > 0
                    ? 'The gain is clear.'
                    : `With ${r.prompts} texts, this could still be chance.`}
                </p>
              </div>
            ))}
          </div>
          <p className="mx-note">
            V4.0 was never released. V4.1 is the V4 in the plugin, rated here
            just before its last setting, which changes the sound of 16 prompts
            out of 383.
          </p>
        </section>

        <div className="mx-pair">
          <section aria-labelledby="mx-data">
            <h2 id="mx-data">What V4 learned from</h2>
            <dl className="mx-facts">
              <div>
                <dt>Presets for the Yamaha DX7</dt>
                <dd>{count(report.training.dx7_voices)}</dd>
              </div>
              <div>
                <dt>Pairs of text and sound</dt>
                <dd>{count(report.training.text_sound_pairs)}</dd>
              </div>
              <div>
                <dt>Real recordings imitated by the synth</dt>
                <dd>{count(report.training.recordings_imitated)}</dd>
              </div>
              <div>
                <dt>Instruments in the sound library</dt>
                <dd>{count(report.training.instruments)}</dd>
              </div>
              <div>
                <dt>Recorded notes in the sound library</dt>
                <dd>{count(report.training.recorded_notes)}</dd>
              </div>
            </dl>
            <p className="mx-note">
              The right family of instrument comes out{' '}
              {Math.round(report.training.instrument_family.right * 100)}% of
              the time on {report.training.instrument_family.titles} titles V4
              has never seen. Woodwinds, organs and harps are missed most often.
            </p>
          </section>

          <section aria-labelledby="mx-product">
            <h2 id="mx-product">The plugin and the service</h2>
            <dl className="mx-facts">
              <div>
                <dt>API response, from your browser</dt>
                <dd aria-live="polite">
                  {api.state === 'ok'
                    ? `${Math.round(api.value)} ms`
                    : api.state === 'loading'
                      ? 'Measuring'
                      : 'No answer'}
                </dd>
              </div>
              <div>
                <dt>
                  Latest plugin version
                  {release.state === 'ok' &&
                    `, ${longDate(release.value.date)}`}
                </dt>
                <dd>
                  {release.state === 'ok' ? (
                    <a href={release.value.url}>{release.value.tag}</a>
                  ) : release.state === 'loading' ? (
                    'Loading'
                  ) : (
                    <a href="https://github.com/Harmonia-EIP/Harmonia-App/releases/latest">
                      See GitHub
                    </a>
                  )}
                </dd>
              </div>
              <div>
                <dt>Settings in a preset</dt>
                <dd>
                  {report.charter.analog} analog or {report.charter.dx7} DX7
                </dd>
              </div>
              <div>
                <dt>Automated tests passed</dt>
                <dd>{count(tests)}</dd>
              </div>
              {report.tests.map((t) => (
                <div key={t.repo} className="mx-facts-sub">
                  <dt>
                    <a href={`https://github.com/Harmonia-EIP/${t.repo}`}>
                      {t.part}
                    </a>
                  </dt>
                  <dd>{count(t.passed)}</dd>
                </div>
              ))}
            </dl>
            <p className="mx-note">
              Test counts come from the last automated checks of{' '}
              {longDate(report.tests_date)}.
            </p>
          </section>
        </div>

        <section aria-labelledby="mx-method">
          <h2 id="mx-method">How we measure</h2>
          <div className="mx-method">
            <p>
              <strong>Same test for every model.</strong> {sounds.length} sound
              names from the FSD50K dataset, 100 descriptions written by the
              people who recorded the sounds, the same 100 in French, and 18
              prompts from the team. Each model gets one try per prompt, and
              today’s synth plays every preset. The descriptions, the team’s
              prompts and the recordings we compare with were kept out of
              training. One search setting of V2 was tuned on those recordings,
              which can only help V2.
            </p>
            <p>
              <strong>An outside judge.</strong> Microsoft CLAP 2023 scores the
              sounds. It is not the listening model that Harmonia trains and
              searches with. It recognises the kind of sound well, but not how
              realistic it is. In our largest blind test, when our listener
              preferred one of two sounds, the judge agreed 74% of the time.
            </p>
            <p>
              <strong>Speed.</strong> Average of {report.speed.generations}{' '}
              presets per model on an {report.speed.machine} limited to{' '}
              {report.speed.threads} cores, like our server, which is slower.
              The server figures are from {longDate(report.server.date)}. There,
              a time limit makes V3 and V4 try fewer presets when they run late.
            </p>
            <p>
              <strong>Run it yourself.</strong> The scripts are in{' '}
              <a href={`${AI_REPO}/tree/dev/HARMONIA/scripts`}>
                the Harmonia-AI repository
              </a>
              , and this page is built from <a href={dataUrl}>one data file</a>.
            </p>
          </div>
        </section>
      </main>

      <footer className="mx-foot">
        <p>
          Measured on {longDate(report.speed.date)}. Harmonia is an Epitech
          Innovative Project. <a href="/">Back to the website</a>
        </p>
        <p>
          The V4 piano and bell clips play recorded instruments from the
          Versilian Community Sample Library (CC0).
        </p>
      </footer>
    </div>
  )
}
