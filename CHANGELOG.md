CHANGELOG.md 📜 - 07/12/2026
All notable changes to the Harmonia website will be documented in this file.

[2.3.1] - Metrics link
Fixed
The "Open the metrics page" button of the project page opens `/metrics` instead of the old dashboard, and the text beside it describes what that page shows.

[2.3.0] - Metrics
Added
`/metrics`: the four released AI models measured on the same 383 prompts (closeness to real recordings, match with the text, speed, memory), the blind listening rounds, five prompts to hear with each model, what V4 learned from, the tests of each repository, and the response time of the API and the latest plugin version read live. Linked from the home and project pages, loaded only when opened.
Its figures live in one file, `src/features/metrics/metrics.json`, written with the clips of `public/metrics-audio/` by `HARMONIA/scripts/metrics/export_metrics.py` in Harmonia-AI: run it again rather than editing them.
Tests
Address of the page, consistency of the figures, chart layout, sound selection, clips and live values.

[2.2.0] - Sound library
Added
macOS download, next to Windows: one installer per system (`HarmoniaSetup.exe`, `HarmoniaSetup.pkg`, about 1.3 GB), with the VST3 plugin, the standalone app and the sound library that the Harmonia V4 presets use.
Install guide per system (Windows / macOS) instead of per format, opened on the visitor's one, with the credits and licences of the sounds and a text version in English and French.
Changed
The buttons point to the installers of the latest GitHub release of Harmonia-App; the old zips (`Harmonia.vst3.zip`, `Harmonia.exe.zip`) stay published but are no longer linked.
Tests
Download links, system detection and the new guide.

[2.1.0] - Cassettes
Added
Gallery as cassettes: each preset gets its own colour, its name and first tag on the label, and a wave drawn from its parameters (oscillators, mix, filter, drive, volume envelope, tremolo, FM for DX7); the reels spin on hover. Parameters are read from the public preset page when the cassette comes into view, then kept for the session.
The plugin picture on the home page flips over to show the user guide (VST3 / Standalone), with a link to the full step-by-step guide; it floats gently and tilts toward the mouse.
"Back" button on every page: returns to the previous page (filters, tabs and sections don't count), or to the home page when the page was opened directly.
Changed
Home: "Gallery" button with a disk icon instead of "Community"; the round buttons are larger, keep their size on hover (name in a bubble below) and their icons animate (the wave is redrawn, the book opens, the profile nods).
Home and project texts: 48 parameters, several AI models to choose from, still evolving; formats are VST3 and Standalone (AU / CLAP removed); version badges.
Gallery background: the usual animated waves, on black.
Removed
"User guide" buttons in the home bar: the guide is on the back of the plugin picture.
Tests
Wave drawing, gallery cassettes, flipping guide and back navigation; the history test waits longer for the first render of the whole app.

[2.0.0] - Community
Added
Community (F21-F34): gallery of published presets (search, tags, sort), preset page with rating, comments, version proposals and remixes.
"My presets": the same list as in the plugin, refreshed when you come back to the tab; status menu (private / shared with friends / published).
Shared with me, Friends (requests, accept, decline, remove) and notifications (bell, unread count, preferences).
Save a generation from the history to "My presets" (private, shared or published).
Propose a version from a preset file exported by the plugin; download a preset as a plugin file (`hel.json`, charter 3.0.0).
Settings: plugin colours and tooltip level, applied in the plugin too.
Account page as a hub: large profile, then My presets, History, Shared and Friends.
Changed
Code organised by feature (`features/`) on top of a shared layer (`lib/`, `hooks/`, `ui/`, `styles/`); a feature may import the shared layer, never the other way round.
Single API client (`lib/api/`), shared modal, pagination, section header and loading / empty / error states.
Error messages chosen from the backend `error_code` (`lib/errors.ts`).
Removed
AI generated / AI refined / manual badges: a preset is just a Harmonia preset.
Tests
Tests moved next to their feature, plus new tests for the app shell, auth, community pages, notifications, landing, settings, router and errors.
