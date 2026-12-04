import { useId, useState } from 'react'
import Tip from '../../../ui/Tip'
import { paramTip } from '../../../lib/paramInfo'
import type { ParameterChange } from '../api'
import { formatParam } from '../format'
import '../community.css'
import { Empty } from '../../../ui/States'

/** Paramètres d'un preset, en lecture seule. */
export function ParamsTable({
  parameters,
}: {
  parameters: Record<string, number>
}) {
  const rows = Object.entries(parameters)
  if (!rows.length) return <Empty>No parameters.</Empty>
  return (
    <dl className="ac-params">
      {rows.map(([key, value]) => (
        <div className="ac-param" key={key}>
          <dt>
            <Tip kind="audio" text={paramTip(key)}>
              {key.replace(/[_-]+/g, ' ')}
            </Tip>
          </dt>
          <dd>{formatParam(value)}</dd>
          {value >= 0 && value <= 1 && (
            <span className="ac-param-bar" aria-hidden="true">
              <i style={{ width: `${value * 100}%` }} />
            </span>
          )}
        </div>
      ))}
    </dl>
  )
}

/** Tableau des paramètres modifiés par une proposition (F32). */
export function ChangesTable({ changes }: { changes: ParameterChange[] }) {
  if (!changes.length) return <Empty>No parameter changed.</Empty>
  return (
    <table className="cm-changes">
      <thead>
        <tr>
          <th scope="col">Parameter</th>
          <th scope="col">Before</th>
          <th scope="col">After</th>
        </tr>
      </thead>
      <tbody>
        {changes.map((c) => (
          <tr key={c.name}>
            <th scope="row">
              <Tip kind="audio" text={paramTip(c.name)}>
                {c.name.replace(/[_-]+/g, ' ')}
              </Tip>
            </th>
            <td>{c.old === null ? <em>added</em> : formatParam(c.old)}</td>
            <td>{c.new === null ? <em>removed</em> : formatParam(c.new)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Nom lisible d'un paramètre : « filter_cutoff » → « filter cutoff ». */
const label = (name: string) => name.replace(/[_-]+/g, ' ')

/**
 * Paramètres changés, repliés : un résumé (nombre et premiers noms) et le
 * tableau complet seulement si on le demande. Une version peut toucher des
 * dizaines de paramètres.
 */
export function ChangesDetails({ changes }: { changes: ParameterChange[] }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  if (!changes.length) return <Empty>No parameter changed.</Empty>
  const shown = changes.slice(0, 3).map((c) => label(c.name))
  const more = changes.length - shown.length
  return (
    <div className="cm-changes-details">
      <p className="cm-changes-summary">
        <span>
          <strong>
            {changes.length} parameter{changes.length === 1 ? '' : 's'} changed
          </strong>
          {': '}
          {shown.join(', ')}
          {more > 0 && `, +${more} more`}
        </span>
        <button
          type="button"
          className="cm-link-btn"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? 'Hide details' : 'Show details'}
        </button>
      </p>
      {open && (
        <div id={id}>
          <ChangesTable changes={changes} />
        </div>
      )}
    </div>
  )
}
