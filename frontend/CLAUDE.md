# Frontend

React 18 + Vite 7, Fluent UI v9 (`@fluentui/react-components`, `@fluentui/react-icons`), MobX, `konva` + `react-konva`, Sass.

## Commands (`cd frontend`)
- `npm run dev`: Vite dev server (needs the backend on `localhost:3001`: `vite.config.js` proxies `/super-api`)
- `npm run build` / `npm run preview`
- `npm run lint`: ESLint (flat config, `eslint.config.js`). Two old errors in `MockApis.js` are expected; `npx eslint src` should be clean.

## Entry points (two apps)
Vite multi-page (`build.rollupOptions.input` in `vite.config.js`):
- `index.html` → `src/apps/user/` = end user app, the default: `/` = the store finder (`modules/storeFinder`) and a floating AI chat (`modules/chat`),
  `/?storeId=1000` = that store's read-only floor plan with a category / product search (`modules/floorPlan`) and its own AI chat.
  `main.jsx` provides a `UserRootStore` (`src/state/`), without the admin modules.
- `admin/index.html` → `src/apps/admin/` = admin app at `/admin/`.

Any `/admin...` path without a file extension gets the admin page: in dev the `adminFallback` plugin in
`vite.config.js`, on the single server the not-found handler in `backend/src/app.js`.

### Admin app (`src/apps/admin/`)
- `main.jsx` creates the `RootStore` (`src/state/`), starts its navigation and provides it. `AdminApp.jsx` shows the
  module of `rootStore.navigation.view`, read from the query string (no router library; `history.pushState` + `popstate`,
  so reload and back/forward work): `/admin/` = stores (entry point), `/admin/?view=chains` = chains,
  `/admin/?view=categories` = categories,
  `/admin/?storeId=1000` = that store's floor editor (shown under Stores). Leaving the floor editor with
  unsaved changes asks first (`rootStore.floorEditor.isDirty`).
- `NavRail.jsx`: left navigation rail (Stores, Chains, Categories); the selected section's icon is filled. Shown on the list
  pages only: the floor editor has its own left toolbar instead (one left bar per screen), and the header's back
  arrow returns to Stores.

## Code layout
- `src/state/`: the global MobX `RootStore` with a sub-store per module, `useRootStore()`; see `src/state/CLAUDE.md`.
- `src/modules/<name>/`: one folder per feature, with its MobX sub-store; each exports its public parts from `index.js`.
  - `stores`: see `src/modules/stores/CLAUDE.md`.
  - `chains`: see `src/modules/chains/CLAUDE.md`.
  - `categories`: see `src/modules/categories/CLAUDE.md`.
  - `floorEditor`: see `src/modules/floorEditor/CLAUDE.md`.
  - `storeFinder` (user app): see `src/modules/storeFinder/CLAUDE.md`.
  - `floorPlan` (user app): see `src/modules/floorPlan/CLAUDE.md`.
  - `chat` (user app): see `src/modules/chat/CLAUDE.md`.
- `src/shared/`: used by both apps.
  - `api.js`: all backend calls (see below).
  - `ConfirmDeleteDialog.jsx`: "Delete X?" popup (`name`, `message`, `onConfirm` promise), used by chains, stores and categories.
  - `SegmentedToggle.jsx`: segmented control (radio group of `ToggleButton`s; `options` `{ value, label, icon }`,
    `value`, `onChange`, `label`, `iconOnly` = icons with the label as tooltip). Used for the categories, chains and stores view switches.
  - `tableStyles.js`: `useTableStyles` (makeStyles) for the admin list tables: panel, sticky header (`head`),
    `headSplit`, shaded `group` rows, `name`/`toggle`/`spacer` (chevron cell), `text` (one line, ellipsis),
    `muted`, `empty`, `actions`. Merge with the table's own column widths.
  - `AppHeader.jsx`: top bar (`title`, optional `onBack`, `confirmLeave`, children on the right), always ending with
    `DataLangSwitch.jsx`: US / Israeli flags (SVG; Windows has no flag emojis) that switch between the English and the
    Hebrew database. Only the data changes, the UI labels stay in English.
  - `dataLang.js`: `dataLang` = `en` (default) / `he`, from localStorage `super.dataLang`, read once per page load;
    `switchDataLang(lang)` stores it and reloads the page (so no store keeps the other database's data).
  - `DemoDisclaimer.jsx`: bottom bar of both apps saying the data is demo data and may not be real or current.
  - `TabbedPanel.jsx`: floating side panel card: slate title bar, vertical rail of icon tabs on the left (selected =
    coral bar + pink background, tooltip = label, Up/Down keys), content with the tab's label as heading. Props:
    `title`, `titleIcon`, `tabs` (`{ id, label, icon, content }`), `selectedTab`, `onTabSelect`, `className`,
    `defaultCollapsed`. A button on the right of the title bar collapses it to the tab rail only (44px); clicking a
    tab expands it again.
  - `ListPage.jsx`: shows a list page (title, toolbar, card grid) with loading/error/empty states; it doesn't load:
    the page passes what its module store holds. Props: `title`, `rows` (null = still loading), `shown` (after
    filters/sort; gives the "N of M" count and "no match" text), `error`, `renderRow`, optional `toolbar` and
    `actions` (nodes; actions sit next to the title), `countLabel` (what the count calls the rows),
    `renderList(shown)` (draw the rows yourself, e.g. a table, instead of the card grid). Pages render their
    dialogs next to it (they are portals).
  - `renderApp.jsx` (mounts an app in `FluentProvider` / `webLightTheme`), `index.css` (root layout: `.app-root`, `.app-body`).
- Leftovers, unused: `src/TestComponent.jsx`, `src/test.scss`, `src/colors.scss`, `src/assets/react.svg`,
  `modules/floorEditor/components/tenp.js`; mock wiring: `vite-plugin-mock` with an empty `mock/`, `MockApis.js`,
  `data/` (the backend seed was copied from `data/`). All can be removed.

## Styling
Components use Fluent components and Griffel `makeStyles` with `tokens` (no Sass), except `MainPanel.scss`
and `FloorEditor.scss` in the floor editor. Don't add global `button`/element CSS to `shared/index.css`: it
would override Fluent styling.

## API client (`src/shared/api.js`)
Every URL starts with `API` = `/super-api`, or `/super-api/he` when `dataLang` is Hebrew: start new calls with `${API}` too.
GET helpers unwrap a `{ code, data, message }` envelope (code `0` = success) if present, else use the raw
JSON (what the backend returns). `sendJSON` (POST/PUT/PATCH) and `deleteJSON` throw with the server's
`message`. Calls: chains (list/create/update/delete), retail sectors, store finder searches (`searchRetailSectors`, `searchChains`, `searchCities`, `findStores`), AI chats (`askChat`, `askItemChat`), stores (list/get with optional `floorId` + all its `floors`/create/update/delete), floor item
types, save floor plan, categories of a sector (all / top level / sub-categories of one / search / search with products; create/update/delete; ids sent to the backend as numbers), products (of a category; create/update/delete). All functions take an optional `AbortSignal` last.

## Gotchas
- ESLint `no-unused-vars` doesn't see JSX use of a capitalised name destructured from arguments
  (`({ Icon }) => <Icon/>`); assign it to a variable first. `react-refresh/only-export-components`: a
  component file should export only components (name `observer(function Name() {...})`).
- Griffel (`makeStyles`) rejects CSS shorthands such as `border`, `borderInlineStart` with a console error: write
  the longhands (`borderInlineStartWidth/Style/Color`) or use `shorthands.border(...)`.
- Fluent `Dropdown` doesn't support `clearable` with `multiselect` (console error); in multiselect mode
  its options aren't `role="option"`, so pick them by text in browser tests.
- Vite's watcher on Windows can miss the last of several quick writes to one file (e.g. a script doing many
  replacements) and keep serving an older transform; nothing errors, the page just runs old code. After
  scripted edits, `touch` the files (or restart Vite) and check `curl localhost:5173/src/<file>` serves the change.
- Browser check: run Vite on a spare port (`npx vite --port 5299 --strictPort`) with the backend up, then
  drive it with `playwright-cli run-code "<async page => {...}>"`.
