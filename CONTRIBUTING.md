# Contributing to Harmonia-Web

Thank you for taking a look at Harmonia. This repository holds the website: presentation, downloads, accounts and community presets, in TypeScript with React.

Harmonia is source-available under the [PolyForm Noncommercial License 1.0.0](LICENSE). By sending a contribution, you agree that it is published under that license.

## Where to start

1. Open the [issues](https://github.com/Harmonia-EIP/Harmonia-Web/issues) and look for the `good first issue` label.
2. Leave a comment to say that you are working on it.
3. Nothing fits? Open an issue that describes the problem or the idea before you write a large change.

You do not need to write code to help: a detailed bug report, a documentation fix or a missing test is welcome.

### Reporting a bug

Please include what you did, what you expected, what happened, your system and version, and the error message or logs.

Found a security problem? Do not open a public issue: write to harmoniaeip@gmail.com.

## What we accept

- Bug fixes
- Accessibility and mobile display
- Missing tests
- Documentation fixes and translations

What stays with the team:

- The visual identity
- The deployment and the production configuration
- The license

## Set up the project

Follow [Démarrage rapide](README.md#démarrage-rapide) in the README (in French). In short, with Node.js 22 or later:

```bash
cd harmonia-web
npm install
cp .env.example .env
npm run dev
```

The site then opens on http://localhost:5173. For accounts and presets, run [Harmonia-Backend](https://github.com/Harmonia-EIP/Harmonia-Backend) on port 8000.

## Before you open a pull request

From `harmonia-web/`:

```bash
npm run lint
npm run format:check
npm run coverage
npm run build
```

The CI runs the same checks, and fails if the coverage goes below the minimum set in `vite.config.ts`.

## Send your change

1. Fork the repository and create a branch from `dev`, with a name that describes the change (`fix/...`, `feature/...`, `docs/...`).
2. Keep one subject per pull request.
3. Start commit messages with a tag: `[ADD]`, `[FIX]`, `[UPDATE]`, `[REFACTOR]`, `[TEST]` or `[DOCS]`. Example: `[FIX] clearer message when the server is down`.
4. Open the pull request **against `dev`**, not `main`: the CI refuses any other branch into `main`.
5. Explain what changes and why, how you tested it, and link the issue (`Closes #12`).

## Code style

- Prettier formats the code: `npm run format`.
- One folder per feature in `src/features/`. Shared code never imports a feature.
- Every page must fit a 320 px wide screen without horizontal scrolling.

## Review

- The lint, the tests and the build must pass.
- A maintainer who did not write the change reviews it, and may ask for modifications.
- We aim to give a first answer within 2 weeks.
- If we refuse a change, we explain why in the pull request.
- If we disagree, we discuss it in the pull request. Without an agreement, the maintainer in charge of the repository decides and writes down the reason.
