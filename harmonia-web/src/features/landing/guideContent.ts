/** Contenu du guide d'installation : modale et dos de l'image du plugin. */

export type Tab = 'vst3' | 'standalone'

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

export const GUIDES: Record<Tab, Guide> = {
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
