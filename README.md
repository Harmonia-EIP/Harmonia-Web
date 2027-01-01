# Harmonia — Web

Site vitrine de **Harmonia**, un Epitech Innovation Project : un générateur de
presets de synthétiseur à partir de texte, grâce à l'IA.

Le site présente le projet, permet de télécharger Harmonia (plugin VST3 et
application standalone, Windows et macOS) avec sa bibliothèque de sons, de créer un compte pour retrouver l'historique
de ses générations, et d'envoyer du feedback.

- **Production** : https://harmonia-eip.com
- **API** : https://api.harmonia-eip.com ([Harmonia-Backend](https://github.com/Harmonia-EIP/Harmonia-Backend))

**Stack** : React 19 · TypeScript · Vite · lucide-react · Vitest · Testing Library · ESLint · Prettier

---

## Démarrage rapide

Prérequis : **Node.js 22+** (version dans `harmonia-web/.nvmrc`) et npm.

```bash
cd harmonia-web
npm install
cp .env.example .env    # puis renseigner les variables (voir plus bas)
npm run dev             # http://localhost:5173
```

## Commandes

Toutes les commandes se lancent depuis le dossier `harmonia-web/`.

| Commande               | Rôle                                                      |
| ---------------------- | --------------------------------------------------------- |
| `npm run dev`          | Serveur de dev Vite avec rechargement à chaud             |
| `npm run build`        | Vérification des types (`tsc -b`) puis build dans `dist/` |
| `npm run preview`      | Sert le build de `dist/` en local                         |
| `npm run lint`         | ESLint                                                    |
| `npm run format`       | Formate tout le code avec Prettier                        |
| `npm run format:check` | Vérifie le formatage sans rien modifier (utilisé en CI)   |
| `npm run typecheck`    | Vérification TypeScript seule                             |
| `npm test`             | Lance les tests une fois                                  |
| `npm run test:watch`   | Relance les tests à chaque modification                   |
| `npm run coverage`     | Tests avec la couverture et son seuil minimal             |

Avant de pousser, lance `npm run lint && npm run format:check && npm run coverage && npm run build` :
c'est ce que vérifie la CI.

> **Windows** : si `format:check` signale des fichiers que tu n'as pas touchés,
> c'est généralement Git qui convertit les fins de ligne en CRLF
> (`core.autocrlf=true`). Les fichiers commités restent en LF et la CI passe.

## Variables d'environnement

Elles sont lues au **build** par Vite (préfixe `VITE_`), dans `harmonia-web/.env`.

| Variable                    | Rôle                                                             | Défaut                  |
| --------------------------- | ---------------------------------------------------------------- | ----------------------- |
| `VITE_API_URL`              | URL de l'API Harmonia (auth, profil, historique)                 | `http://localhost:8000` |
| `VITE_WEB3FORMS_ACCESS_KEY` | Clé [Web3Forms](https://web3forms.com) du formulaire de feedback | clé du projet           |

- **API en local** : lance [Harmonia-Backend](https://github.com/Harmonia-EIP/Harmonia-Backend)
  sur le port 8000. L'API de production n'autorise que l'origine
  `https://harmonia-eip.com` (CORS), donc on ne peut pas s'y connecter depuis
  `localhost`.
- **Feedback** : les messages sont envoyés par e-mail à `harmoniaeip@gmail.com`
  via Web3Forms. Une clé Web3Forms est publique par conception : ce n'est pas un
  secret.

## Pages

Le routage se fait par hash (`#/…`) : le build statique fonctionne sur n'importe
quel hébergeur, sans configuration serveur.

| Route        | Composant      | Contenu                                                                     |
| ------------ | -------------- | --------------------------------------------------------------------------- |
| `#/`         | `Landing`      | Hero, téléchargements, guide d'installation, accès au compte                |
| `#/project`  | `ProjectPage`  | Présentation : pipeline, composants, stack, dépôts, lien vers les métriques |
| `#/account`  | `AccountPage`  | Profil, statistiques et sections (`?section=`, voir plus bas)               |
| `#/settings` | `SettingsPage` | Profil, e-mail, mot de passe, couleurs du plugin, info-bulles (`?tab=`)     |

La page des métriques est à part : `/metrics` est une vraie adresse, sans `#`, choisie dans
`app/Root.tsx` et chargée seulement quand on l'ouvre. Elle présente les mesures des modèles
d'IA, avec des extraits à écouter. En production : https://harmonia-eip.com/metrics.

La partie communautaire (`src/features/community/`) est chargée à la demande dans un
bundle séparé. Elle utilise les routes `/presets`, `/library`, `/comments`,
`/friends` et `/notifications` du backend (voir le Swagger `/docs`). Les messages
d'erreur sont choisis d'après `error_code` (`lib/errors.ts`), jamais
d'après le texte renvoyé.

**Page compte** : un grand profil avec les statistiques de génération. Les
onglets **My presets**, **History**, **Shared with me** et **Friends** ouvrent
une section sous le profil (`#/account?section=presets|history|shared|friends`) :
le profil se réduit et les statistiques se replient, avec une animation. Les
anciennes routes `#/presets`, `#/history`, `#/shared`, `#/friends` et
`#/library` redirigent vers la section. La galerie (`#/gallery`, publique) et
la page d'un preset (`#/presets/:id`) restent des pages.

**History** : chaque génération peut être sauvegardée dans My presets
(`POST /presets`), en Private, partagée avec des amis ou publiée directement.

**My presets** est une seule liste, la même que dans le plugin :
elle affiche `GET /library` (100 presets maximum). Les presets sauvegardés
depuis le plugin y sont ajoutés automatiquement par le backend ; ceux des
autres y arrivent par « Add to my presets ». Mes presets s'y gèrent (statut,
suppression), ceux des autres se retirent.

**Réglages d'interface** (`lib/preferences.ts`) :

- **Couleurs du plugin** : la palette du plugin (3 couleurs + celle
  sélectionnée), liée au compte (`palette` et `last_color_id` de
  `GET /profile/me`). Depuis le web on choisit la couleur sélectionnée
  (`PUT /profile/{id}/palette` avec `last_color_id`) et on modifie une couleur
  (`colors`, envoyé au clic sur Save, pas à chaque mouvement du curseur).
  Connecté, le site prend la couleur sélectionnée via les variables CSS
  `--hm-accent-rgb` / `--hm-accent-2-rgb` (`index.css`) : dans le CSS, utiliser
  `rgb(var(--hm-accent-rgb) / 0.4)` plutôt qu'un bleu en dur. Une couleur trop
  sombre est éclaircie sur le site pour rester lisible.
- **Info-bulles** : tout, paramètres audio seulement, ou aucune (comme dans le
  plugin). Gardé dans le navigateur. Une info-bulle passe par `Tip` /
  `useTip` avec son type (`audio` ou `interface`) ; les textes d'aide des
  paramètres sont dans `lib/paramInfo.ts`.

Les modales **Feedback**, **Connexion / inscription** et **Guide d'installation**
s'ouvrent par-dessus n'importe quelle page.

## Architecture

Le code est rangé **par fonctionnalité** (`features/`), au-dessus d'une couche
partagée (`lib/`, `hooks/`, `ui/`, `styles/`). Règle : une feature peut
importer la couche partagée, la couche partagée n'importe jamais une feature.

```
Harmonia-Web/
├── .github/workflows/          CI, PR automatiques, déploiement
└── harmonia-web/
    ├── index.html              Point d'entrée HTML (SEO, Open Graph, polices)
    ├── public/                 Fichiers statiques servis tels quels (logo, visuels)
    ├── vite.config.ts          Vite + Vitest (seuils de couverture)
    ├── eslint.config.js
    └── src/
        ├── main.tsx            Montage React + import des styles globaux
        ├── app/
        │   ├── Root.tsx        Choisit entre le site et la page /metrics
        │   └── App.tsx         Routeur par hash, session, modales, boutons fixes
        ├── lib/                Code sans React
        │   ├── api/client.ts   request(), ApiError, gestion de session expirée
        │   ├── api/account.ts  ROUTES, Profile, auth, profil, avatar, historique
        │   ├── router.ts       Routes par hash (segments + paramètres)
        │   ├── errors.ts       Message affiché pour chaque error_code
        │   ├── preferences.ts  Palette du plugin (copie locale) et info-bulles
        │   └── paramInfo.ts    Texte d'aide de chaque paramètre de son
        ├── hooks/              useAction (action async + message), useResource (chargement)
        ├── ui/                 Composants génériques, sans logique métier
        │   ├── forms.tsx       Field, NoticeBox, Avatar
        │   ├── Modal.tsx       Modal (portail) et ConfirmDialog
        │   ├── States.tsx      Loading, ErrorState, Empty
        │   ├── Pagination.tsx, SectionHead.tsx, PageFrame.tsx
        │   ├── Tip.tsx, useTip.tsx   Info-bulle filtrée selon le niveau choisi
        │   └── WavesCanvas.tsx Fond animé en canvas
        ├── styles/             CSS globaux, importés une seule fois par main.tsx
        │   ├── index.css       Variables, reset, utilitaires (.sr-only)
        │   ├── shell.css       Coque : fond, nav, actions fixes (feedback, e-mail)
        │   ├── page.css        Cadre des pages intérieures (hm-project, hm-section…)
        │   ├── modal.css       Modales et champs (hm-modal, hm-input…)
        │   ├── account-shared.css, ui.css   Styles des composants de ui/
        ├── features/
        │   ├── landing/        Accueil, page projet, téléchargements, feedback, guide d'installation
        │   ├── auth/           AuthModal, useAuth (session en localStorage)
        │   ├── account/        Page compte (hub) et section History
        │   ├── metrics/        Page /metrics : mesures des modèles (metrics.json) et extraits
        │   ├── settings/       Réglages : formulaires du compte, couleurs, info-bulles
        │   └── community/      Partie communautaire (F21–F34)
        │       ├── api.ts, format.ts, session.ts, presetFile.ts (export JSON du plugin)
        │       ├── CommunityRoutes.tsx, Frame.tsx, NotificationBell.tsx
        │       ├── components/ StatusSelect, Rating, ParamsTable, PresetRow
        │       ├── dialogs/    Édition, partage, statut Shared, sauvegarde en preset
        │       ├── preset/     Page d'un preset, commentaires, versions
        │       ├── gallery/    Galerie publique
        │       ├── sections/   Sections du compte : mes presets, partagés, amis
        │       ├── notifications/  Préférences de notifications
        │       └── community.css
        └── test/
            ├── setup.ts        jest-dom, nettoyage
            └── community.tsx   Aides de test : mockApi, fixtures, renderAt, renderSection
```

### Flux principaux

- **Authentification** : `useAuth` (instancié une seule fois dans `App`) garde
  `{ token, profile }` dans le `localStorage` (clé `harmonia.session`). Au
  chargement, le profil est rafraîchi via `GET /profile/me`. Si le token est
  refusé (401, 403 ou 404), l'utilisateur est déconnecté.
- **Appels API** : tout passe par `request()` dans `lib/api/client.ts`. Cette
  fonction ajoute le header `Bearer`, gère le JSON et les envois multipart, et
  transforme les erreurs FastAPI (`detail`, erreurs de validation Pydantic,
  `error_code`) en `ApiError` lisibles. Les routes du compte sont dans l'objet
  `ROUTES` de `lib/api/account.ts`, celles de la communauté dans
  `features/community/api.ts`.
- **Téléchargements** : les liens sont définis uniquement dans
  `features/landing/downloads.ts` (installateurs Windows et macOS, guide en
  texte). Ils mènent à la dernière release GitHub de
  [Harmonia-App](https://github.com/Harmonia-EIP/Harmonia-App/releases), que son CI
  publie : rien à changer ici pour une nouvelle version.

### Conventions

- Un dossier par fonctionnalité ; un fichier n'est dans `lib/`, `hooks/` ou
  `ui/` que s'il sert à plusieurs features.
- Composants et pages en `PascalCase.tsx`, hooks en `useXxx.ts`, tests à côté
  du code (`*.test.ts(x)`).
- CSS : les styles globaux sont dans `styles/` (importés par `main.tsx`) ;
  chaque feature importe seulement son propre fichier CSS. Préfixes :
  `harmonia-` (coque), `hm-` (pages et modales), `am-` / `ac-` (compte),
  `cm-` (communauté), `st-` (réglages), `igm-` (guide d'installation).
- **Responsive** : chaque page doit tenir sans scroll horizontal à 320 px.
  Points de rupture utilisés : 900 px (réglages en une colonne) et 720 px
  (navigations en bandeau défilant, boutons fixes compacts).
- Prettier : pas de point-virgule, guillemets simples, virgules finales.

## Tests

Les tests utilisent **Vitest**, **jsdom** et **Testing Library**. Ils sont placés
à côté du code ; la configuration est dans `vite.config.ts`, le setup dans
`src/test/setup.ts` et les aides communes (faux backend `mockApi`, fixtures,
rendu d'une page ou d'une section) dans `src/test/community.tsx`.

| Fichier                                         | Ce qui est testé                                                  |
| ----------------------------------------------- | ----------------------------------------------------------------- |
| `lib/router.test.ts`, `lib/errors.test.ts`      | Routes par hash, messages par `error_code`                        |
| `lib/api/account.test.ts`                       | Client HTTP : token, formats d'erreur FastAPI, réseau, multipart  |
| `hooks/useAction.test.ts`                       | Verrou anti double clic, messages                                 |
| `app/App.test.tsx`                              | Copie de l'e-mail, routing                                        |
| `features/landing/landing.test.tsx`             | Feedback, téléchargements, guide d'installation                   |
| `features/auth/*.test.ts(x)`                    | Connexion / inscription, session et expiration                    |
| `features/account/*.test.ts(x)`                 | Dates, statistiques, historique et sauvegarde en preset           |
| `features/metrics/metrics.test.tsx`             | Page des métriques                                                |
| `features/settings/*.test.tsx`                  | Formulaires profil / e-mail / mot de passe, couleurs, info-bulles |
| `features/community/logic.test.ts`              | Notifications, client API communauté                              |
| `features/community/presetFile.test.ts`         | Export JSON au format du plugin                                   |
| `features/community/preset/PresetPage.test.tsx` | Page preset : statut, partage, notes, commentaires, versions      |
| `features/community/sections/sections.test.tsx` | Mes presets, partagés avec moi, amis                              |
| `features/community/**/` (autres)               | Galerie, cloche, préférences de notifications                     |

Les appels réseau sont mockés (`vi.stubGlobal('fetch', …)`) : aucun test ne
touche à l'API ni à Web3Forms. Un seuil minimal de couverture est défini dans
`vite.config.ts` : si la couverture passe en dessous, la CI échoue.

## Workflow Git et CI/CD

```
feature/xxx ──push──▶ PR auto vers dev ──merge──▶ dev ──▶ PR auto dev → main ──merge──▶ main ──▶ déploiement
```

| Workflow         | Déclencheur                  | Action                                                                      |
| ---------------- | ---------------------------- | --------------------------------------------------------------------------- |
| `auto-pr.yml`    | push sur toute autre branche | Ouvre une PR vers `dev` si aucune n'existe                                  |
| `ci.yml`         | PR vers `dev` ou `main`      | Lint, format, typecheck, tests, build, audit des dépendances (non bloquant) |
| `release-pr.yml` | push sur `dev`               | Ouvre la PR de release `dev → main`                                         |
| `deploy.yml`     | push sur `main`              | Build avec `VITE_API_URL` de production, puis `rsync` de `dist/` sur le VPS |

Dependabot (`.github/dependabot.yml`) ouvre chaque semaine des PR groupées vers `dev` pour les dépendances npm, et chaque mois pour les actions GitHub.

Règles :

- On ne pousse jamais directement sur `dev` ni sur `main`.
- Seule une PR depuis `dev` peut être mergée dans `main` (la CI vérifie la branche
  d'origine).
- Messages de commit : `[ADD]`, `[FIX]`, `[UPDATE]`, `[REFACTOR]`…

Pour contribuer depuis l'extérieur de l'équipe, voir [CONTRIBUTING.md](CONTRIBUTING.md).

## Dépôts liés

- [Harmonia-App](https://github.com/Harmonia-EIP/Harmonia-App) : synthétiseur JUCE (standalone et VST3, C++17)
- [Harmonia-AI](https://github.com/Harmonia-EIP/Harmonia-AI) : pipeline de machine learning texte → preset (Python)
- [Harmonia-Backend](https://github.com/Harmonia-EIP/Harmonia-Backend) : API des comptes, des presets et de la communauté, lien avec l'IA (FastAPI)

## Contact

harmoniaeip@gmail.com
