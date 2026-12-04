/**
 * Aide affichée au survol d'un paramètre de son (info-bulles « audio »).
 * Noms et plages repris de Harmonia-App (src/parameters/HarmoniaCharter.h).
 */

const ANALOG: Record<string, string> = {
  engine: 'Synthesis engine: Analog (subtractive) or DX7 (FM).',
  osc_1_waveform: 'Shape of oscillator 1: sine, triangle, saw or pulse.',
  osc_2_waveform: 'Shape of oscillator 2: sine, triangle, saw or pulse.',
  osc_mix: 'Balance between oscillator 1 (0) and oscillator 2 (1).',
  osc_2_detune: 'Detunes oscillator 2 (0–100 cents) for a thicker sound.',
  osc_1_coarse: 'Transposes oscillator 1 (−24 to +24 semitones).',
  osc_2_coarse: 'Transposes oscillator 2 (−24 to +24 semitones).',
  noise_level: 'Amount of white noise added to the oscillators.',
  pulse_width: 'Width of the pulse wave. 0.5 is a square wave.',
  osc_sync: 'Restarts oscillator 2 with oscillator 1 for a harder tone.',
  fm_amount: 'Oscillator 1 modulates the pitch of oscillator 2 (0–48 st).',
  ring_mod: 'Multiplies both oscillators: metallic, bell-like tones.',
  unison_voices: 'Number of stacked voices per note (1–16).',
  unison_detune: 'Spread between unison voices (0–50 cents).',
  stereo_width: 'Spreads the voices across left and right.',
  filter_cutoff: 'Frequency where the filter starts (20 Hz – 20 kHz).',
  filter_resonance: 'Boost around the cutoff. High values whistle.',
  filter_type:
    'Low-pass keeps the lows, high-pass the highs, band-pass the middle.',
  filter_slope: 'How steeply the filter cuts: 12 or 24 dB per octave.',
  filter_keytrack: 'Opens the filter more on higher notes.',
  velocity_to_filter: 'Playing harder opens the filter.',
  filter_env_amount:
    'How far the filter envelope moves the cutoff (±10 octaves).',
  filter_env_attack: 'Time for the filter envelope to rise (1 ms – 5 s).',
  filter_env_decay: 'Time for the filter envelope to fall to sustain.',
  filter_env_sustain: 'Filter envelope level while the key is held.',
  filter_env_release: 'Filter envelope fade after the key is released.',
  amp_attack: 'Time for the sound to reach full volume (1 ms – 5 s).',
  amp_decay: 'Time to fall from full volume to the sustain level.',
  amp_sustain: 'Volume while the key is held.',
  amp_release: 'Fade-out time after the key is released.',
  velocity_to_amp: 'Playing harder makes the note louder.',
  pitch_env_amount: 'Pitch sweep at the start of each note (±24 semitones).',
  pitch_env_decay: 'How fast the pitch sweep returns to the note.',
  lfo_waveform:
    'Shape of the LFO: sine, triangle, saw, square or sample & hold.',
  lfo_rate: 'Speed of the LFO (0.05–40 Hz).',
  lfo_delay: 'Time before the LFO starts after a note begins.',
  lfo_to_pitch: 'Vibrato: how much the LFO moves the pitch (cents).',
  lfo_to_cutoff: 'Wah: how much the LFO moves the filter (octaves).',
  lfo_to_amp: 'Tremolo: how much the LFO moves the volume.',
  lfo_to_pw: 'How much the LFO moves the pulse width.',
  distortion_mix: 'Amount of saturation (drive).',
  chorus_mix: 'Amount of chorus: a wider, shimmering sound.',
  delay_time: 'Time between echoes (10 ms – 2 s).',
  delay_feedback: 'Number of echoes: higher values repeat longer.',
  delay_mix: 'Volume of the echoes.',
  reverb_mix: 'Amount of reverb (room sound).',
  reverb_size: 'Size of the simulated room.',
  dx7_algorithm: 'DX7 algorithm (1–32): how the 6 operators are connected.',
  dx7_feedback: 'Operator feedback: adds harmonics, then noise.',
  dx7_osc_key_sync: 'Restarts the operators at each new note.',
  dx7_transpose: 'Transposes the whole DX7 voice.',
  dx7_pitch_mod_sens: 'How much the LFO moves the pitch.',
  dx7_lfo_speed: 'Speed of the DX7 LFO.',
  dx7_lfo_delay: 'Time before the DX7 LFO starts.',
  dx7_lfo_pitch_mod_depth: 'Vibrato depth of the DX7 LFO.',
  dx7_lfo_amp_mod_depth: 'Tremolo depth of the DX7 LFO.',
  dx7_lfo_key_sync: 'Restarts the DX7 LFO at each new note.',
  dx7_lfo_wave: 'Shape of the DX7 LFO.',
}

const DX7_OPERATOR: Record<string, string> = {
  output_level: 'volume of this operator (0–99)',
  osc_mode: 'ratio (follows the note) or fixed frequency',
  freq_coarse: 'frequency ratio, coarse',
  freq_fine: 'frequency ratio, fine',
  detune: 'slight detune (−7 to +7)',
  rate_scaling: 'makes the envelope faster on higher notes',
  amp_mod_sens: 'how much the LFO moves its volume',
  key_vel_sens: 'how much velocity changes its volume',
  kbd_breakpoint: 'note where keyboard scaling starts',
  kbd_left_depth: 'level change below the break point',
  kbd_right_depth: 'level change above the break point',
  kbd_left_curve: 'curve of the scaling below the break point',
  kbd_right_curve: 'curve of the scaling above the break point',
}

export function paramTip(key: string): string | undefined {
  if (ANALOG[key]) return ANALOG[key]

  const op = /^dx7_op([1-6])_(.+)$/.exec(key)
  if (op) {
    const [, n, rest] = op
    const eg = /^eg_(rate|level)_([1-4])$/.exec(rest)
    if (eg) {
      return `Operator ${n} envelope ${eg[1]} ${eg[2]} (0–99).`
    }
    if (DX7_OPERATOR[rest]) return `Operator ${n}: ${DX7_OPERATOR[rest]}.`
  }

  const pitch = /^dx7_pitch_eg_(rate|level)_([1-4])$/.exec(key)
  if (pitch) return `Pitch envelope ${pitch[1]} ${pitch[2]} (0–99).`

  return undefined
}
