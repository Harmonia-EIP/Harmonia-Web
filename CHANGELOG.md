CHANGELOG.md 📜 - 03/12/2026
All notable changes to the Harmonia website will be documented in this file.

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
