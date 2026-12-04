import * as api from '../api'

export type DialogProps = {
  preset: api.PresetDetail
  onClose: () => void
  /** Preset renvoyé par l'API après l'action (statut compris). */
  onChanged: (preset: api.PresetDetail) => void
}
