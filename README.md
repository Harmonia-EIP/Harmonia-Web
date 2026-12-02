# Harmonia — Web

Site vitrine de **Harmonia**, un Epitech Innovation Project : un générateur de
presets de synthétiseur à partir de texte, grâce à l'IA.

Le site présente le projet, permet de télécharger le plugin (VST3) et
l'application standalone (Windows), de créer un compte pour retrouver l'historique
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

Avant de pousser, lance `npm run lint && npm run format:check && npm test && npm run build` :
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

La partie communautaire (`src/community/`) est chargée à la demande dans un
bundle séparé. Elle utilise les routes `/presets`, `/library`, `/comments`,
`/friends` et `/notifications` du backend (voir le Swagger `/docs`). Les messages
d'erreur sont choisis d'après `error_code` (`community/errors.ts`), jamais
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

**Réglages d'interface** (`components/preferences.ts`) :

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
  paramètres sont dans `paramInfo.ts`.

Les modales **Feedback**, **Connexion / inscription** et **Guide d'installation**
s'ouvrent par-dessus n'importe quelle page.

## Architecture

```
Harmonia-Web/
├── .github/workflows/        CI, PR automatiques, déploiement
└── harmonia-web/
    ├── index.html            Point d'entrée HTML (SEO, Open Graph, polices)
    ├── public/               Fichiers statiques servis tels quels (logo, visuels)
    ├── vite.config.ts
    ├── eslint.config.js
    └── src/
        ├── main.tsx          Montage React
        ├── test/setup.ts     Setup des tests (jest-dom, nettoyage)
        ├── App.tsx           Routeur par hash, session partagée, modales, boutons fixes
        ├── index.css         Styles globaux et utilitaires (.sr-only)
        ├── App.css           Styles partagés (nav, boutons, actions fixes)
        └── components/
            ├── Landing.tsx            Page d'accueil
            ├── ProjectPage.tsx        Page de présentation du projet
            ├── AccountPage.tsx        Page compte (profil, stats, onglets des sections)
            ├── HistorySection.tsx     Section History (générations, sauvegarde en preset)
            ├── SettingsPage.tsx       Page réglages (compte, couleurs du plugin, info-bulles)
            ├── PageFrame.tsx          Cadre commun des pages compte et réglages
            ├── preferences.ts         Palette du plugin (copie locale) et info-bulles
            ├── Tip.tsx, useTip.tsx    Info-bulle filtrée selon le niveau choisi
            ├── paramInfo.ts           Texte d'aide de chaque paramètre de son
            ├── AccountForms.tsx       Formulaires profil / e-mail / mot de passe
            ├── AuthModal.tsx          Modale de connexion / inscription
            ├── FeedbackModal.tsx      Modale de feedback (Web3Forms)
            ├── InstallguideModal.tsx  Guide d'installation pas à pas (VST3 / standalone)
            ├── DownloadButtons.tsx    Boutons de téléchargement (source unique des liens)
            ├── WavesCanvas.tsx        Fond animé en canvas
            ├── accountUi.tsx          Petits composants UI partagés (Field, NoticeBox, Avatar)
            ├── accountApi.ts          Client HTTP de l'API (routes, types, erreurs)
            ├── accountUtils.ts        Fonctions pures de la page compte (dates, stats, paramètres)
            ├── useAuth.ts             Session : token et profil persistés en localStorage
            ├── useAction.ts           Hook pour les actions async (chargement + message)
            ├── *.test.ts(x)           Tests Vitest
        ├── router.ts         Routeur par hash (segments + paramètres)
        └── community/        Partie communautaire (F21–F34)
            ├── api.ts                 Client typé : presets, partage, liste, notes, commentaires, amis, notifications
            ├── errors.ts              Message affiché pour chaque error_code
            ├── format.ts              Libellés (badges, statuts, notifications) et dates
            ├── session.ts             Contexte : token, profil, modérateur, connexion, toasts
            ├── useResource.ts         Chargement de données (ignore les réponses périmées)
            ├── ui.tsx                 Badges, étoiles, pagination, modales, tableaux de paramètres
            ├── Frame.tsx              Cadre des pages + navigation
            ├── NotificationBell.tsx   Cloche (pastille rafraîchie toutes les 45 s)
            ├── CommunityRoutes.tsx    Choix de la page d'après le hash
            └── pages/                 Galerie, preset, préférences ; sections du compte (mes presets, partagés, amis)
            └── *.css                  Un fichier de styles par composant
```

### Flux principaux

- **Authentification** : `useAuth` (instancié une seule fois dans `App`) garde
  `{ token, profile }` dans le `localStorage` (clé `harmonia.session`). Au
  chargement, le profil est rafraîchi via `GET /profile/me`. Si le token est
  refusé (401, 403 ou 404), l'utilisateur est déconnecté.
- **Appels API** : tout passe par `request()` dans `accountApi.ts`. Cette fonction
  ajoute le header `Bearer`, gère le JSON et les envois multipart, et transforme
  les erreurs FastAPI (`detail`, erreurs de validation Pydantic, `error_code`) en
  `ApiError` lisibles. Si une route du backend change, il suffit de modifier
  l'objet `ROUTES`.
- **Téléchargements** : les liens sont définis uniquement dans
  `DownloadButtons.tsx` (`/downloads/Harmonia.vst3.zip`,
  `/downloads/Harmonia.exe.zip`). Les archives ne sont pas dans le dépôt : elles
  sont hébergées sur le VPS.

### Conventions

- Composants et pages en `PascalCase.tsx`, hooks en `useXxx.ts`.
- CSS classique, avec un préfixe par zone : `harmonia-` (global), `hm-` (pages et
  modales), `am-` (UI du compte), `ac-` (page compte), `igm-` (guide d'installation).
- Prettier : pas de point-virgule, guillemets simples, virgules finales.

## Tests

Les tests utilisent **Vitest**, **jsdom** et **Testing Library**. Ils sont placés
à côté du code (`*.test.ts` / `*.test.tsx`) ; la configuration est dans
`vite.config.ts` et le setup dans `src/test/setup.ts`.

| Fichier                | Ce qui est testé                                                                         |
| ---------------------- | ---------------------------------------------------------------------------------------- |
| `accountUtils.test.ts` | Dates (UTC, relatif), statistiques, parsing et formatage des paramètres                  |
| `accountApi.test.ts`   | Client HTTP : token, formats d'erreur FastAPI, réseau, multipart                         |
| `hooks.test.ts`        | `useAction` (verrou anti double clic) et `useAuth` (session, expiration)                 |
| `settings.test.tsx`    | Page réglages, couleurs du plugin, niveaux d'info-bulles, aide des paramètres            |
| `ui.test.tsx`          | Formulaires feedback et connexion, boutons de téléchargement, copie de l'e-mail, routing |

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

## Dépôts liés

- [Harmonia-App](https://github.com/Harmonia-EIP/Harmonia-App) : synthétiseur JUCE (standalone et VST3, C++17)
- [Harmonia-AI](https://github.com/Harmonia-EIP/Harmonia-AI) : pipeline de machine learning texte → preset (Python)
- [Harmonia-Backend](https://github.com/Harmonia-EIP/Harmonia-Backend) : API d'authentification et des utilisateurs (FastAPI)

## Contact

harmoniaeip@gmail.com
