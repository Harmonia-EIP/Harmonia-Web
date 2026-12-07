/** Contenu du guide d'installation : modale et dos de l'image du plugin. */

import type { Os } from '../../lib/platform'

export type Tab = Os

export type Step = {
  title: string
  text: string
  rows?: [string, string][]
}

export type Guide = {
  label: string
  intro: string
  steps: Step[]
  note: string
}

const INTRO =
  'One installer for the VST3 plugin, the standalone app and the sound library. Nothing else to copy.'

const open = (app: string): Step => ({
  title: 'Open Harmonia',
  text: 'Restart your DAW and scan the plugins again, or open the standalone app:',
  rows: [
    ['FL Studio', 'Options > Manage plugins > Find installed plugins'],
    ['Ableton Live', 'Preferences > Plug-ins > Rescan'],
    ['Reaper', 'Preferences > Plug-ins > VST > Re-scan'],
    ['Cubase', 'Studio > Plug-in Manager > Update'],
    ['Standalone app', app],
  ],
})

const NOTE =
  'An older HarmoniaPlugin.vst3 in your VST3 folder? Delete it: it has the same identifier. Sound library: Salamander Grand Piano by Alexander Holm (CC BY 3.0), VSCO 2 CE (CC0), VCSL (CC0).'

export const GUIDES: Record<Tab, Guide> = {
  windows: {
    label: 'Windows',
    intro: INTRO,
    steps: [
      {
        title: 'Run the installer',
        text: 'Click “Download for Windows” at the top of the page, then open HarmoniaSetup.exe (about 1.3 GB: Windows may take a moment to check it). If it shows “Windows protected your PC”:',
        rows: [['SmartScreen', 'More info > Run anyway']],
      },
      open('Start menu > Harmonia'),
    ],
    note: NOTE,
  },
  macos: {
    label: 'macOS',
    intro: INTRO,
    steps: [
      {
        title: 'Open the installer',
        text: 'Click “Download for macOS” at the top of the page, then open HarmoniaSetup.pkg (about 1.3 GB). It needs macOS 11 or later, on an Intel or Apple Silicon Mac.',
      },
      {
        title: 'Allow it once',
        text: 'macOS blocks the installer the first time, because it is not signed by Apple. Allow it, then open it again:',
        rows: [
          ['System Settings', 'Privacy & Security > scroll down > Open Anyway'],
        ],
      },
      open('Applications > Harmonia'),
    ],
    note: NOTE,
  },
}
