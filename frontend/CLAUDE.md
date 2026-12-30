# Frontend

React 18 + Vite 7, Fluent UI v9 (`@fluentui/react-components`, `@fluentui/react-icons`), MobX, `konva` + `react-konva`, `three` + `@react-three/fiber` 8 (3D map, loaded on demand), i18next + `react-i18next`, Sass.

## Commands (`cd frontend`)
- `npm run dev`: Vite dev server (needs the backend on `localhost:3001`: `vite.config.js` proxies `/super-api`)
- `npm run build` / `npm run preview`
- `npm run lint`: ESLint (flat config, `eslint.config.js`). Two old errors in `MockApis.js` are expected; `npx eslint src` should be clean.

## Entry points (two apps)
Vite multi-page (`build.rollupOptions.input` in `vite.config.js`):
- `index.html` → `src/apps/user/` = end user app, the default: `/` = home page (`HomePage.jsx`): the hero (`modules/home`), the store finder (`modules/storeFinder`), an AI chat (`modules/chat`) and the button of the mini game,
  `/?storeId=1000` = that store's read-only floor plan with a category / product search (`modules/floorPlan`) and its own AI chat, `/?view=game` = the mini game (`modules/game`).
  `main.jsx` provides a `UserRootStore` (`src/state/`), without the admin modules, and loads the fonts and theme. `UserHeader.jsx` = its top bar, on the store page one low bar with the page's `tools` in it, to leave the height to the map (on the home page inside the scrolled part: on a phone it scrolls away, else it is sticky).
- `admin/index.html` → `src/apps/admin/` = admin app at `/admin/`.

Any `/admin...` path without a file extension gets the admin page: in dev the `adminFallback` plugin in
`vite.config.js`, on the single server the not-found handler in `backend/src/app.js`.

### Admin app (`src/apps/admin/`)
- `main.jsx` creates the `RootStore` (`src/state/`), starts its navigation and provides it. `AdminApp.jsx` shows the
  module of `rootStore.navigation.view`, read from the query string (no router library; `history.pushState` + `popstate`,
  so reload and back/forward work): `/admin/` = stores (entry point), `/admin/?view=chains` = chains,
  `/admin/?view=categories` = categories,
  `/admin/?storeId=1000` = that store's floor editor (under Stores). Leaving the floor editor with
  unsaved changes asks first (`rootStore.floorEditor.isDirty`).
- `NavRail.jsx`: the dark sidebar of the list pages, full height: `Wordmark.jsx`, the sections (Stores, Chains, Categories; the selected
  one's icon is filled), a link to the user app (`/`, new tab) and the data language; up to 1100px wide only a rail with the labels under the icons. There is no top bar there.
- `EditorHeader.jsx`: the dark top bar of the floor editor, which has its own left toolbar instead of the sidebar (one left bar per
  screen): back to Stores, the store's name and number, `FloorSelect`, the link to the user app (new tab, so unsaved changes stay; not on a phone), the data language.
- The dark parts are in a nested `FluentProvider` with `adminFrameTheme`, so any Fluent control in them has the right colors.

## Code layout
- `src/state/`: the global MobX `RootStore` with a sub-store per module, `useRootStore()`; see `src/state/CLAUDE.md`.
- `src/modules/<name>/`: one folder per feature, with its MobX sub-store; each exports its public parts from `index.js`.
  - `stores`: see `src/modules/stores/CLAUDE.md`.
  - `chains`: see `src/modules/chains/CLAUDE.md`.
  - `categories`: see `src/modules/categories/CLAUDE.md`.
  - `floorEditor`: see `src/modules/floorEditor/CLAUDE.md`.
  - `home` (user app): `HomeHero.jsx`, what the app does in one sentence (the headline), the three steps (find a store, choose it, find a product; keep these texts short and clear, visitors were confused by longer ones) and on a shelf the two who find a store, each with a button: Bar Code (opens the AI chat) and Grandpa Gabriel (opens the popup with the store search); the figures and the whole labels are clickable too. `HomePage.jsx` keeps one of the two popups open at a time. Shimi, who works inside a store, stands under the hero, over the stores found. A shine passes over Bar Code's button on load and every 8 seconds (`calling`), not while a popup is open, on hover / focus, or with reduced motion.
  - `storeFinder` (user app): see `src/modules/storeFinder/CLAUDE.md`.
  - `floorPlan` (user app): see `src/modules/floorPlan/CLAUDE.md`.
  - `floorPlan3d` (user app): see `src/modules/floorPlan3d/CLAUDE.md`.
  - `walk` (user app): see `src/modules/walk/CLAUDE.md`.
  - `game` (user app): see `src/modules/game/CLAUDE.md`.
  - `chat` (user app): see `src/modules/chat/CLAUDE.md`.
- `src/shared/`: used by both apps.
  - `api.js`: all backend calls (see below).
  - `ConfirmDeleteDialog.jsx`: "Delete X?" popup (`name`, `message`, `onConfirm` promise), used by chains, stores and categories.
  - `SegmentedToggle.jsx`: segmented control (radio group of `ToggleButton`s; `options` `{ value, label, icon }`,
    `value`, `onChange`, `label`, `iconOnly` = icons with the label as tooltip, `quiet` = the selected one is shaded, not brand colored). Used for the categories, chains and stores view switches.
  - `ListPage.jsx`: frame of the three admin lists: title + count + actions, one row of filters, and under them the rows, which scroll (table from
    edge to edge, or cards).
  - `ToolbarDropdown.jsx`: compact dropdown for that row, with no label above it: its text says what it is ("All chains", "Sort: Name").
  - `cardStyles.js`: `useCardStyles` for the admin list cards: flat outlined sheet (`card`, `head`, `name`, `actions`, `muted`, `foot`).
  - `tableStyles.js`: `useTableStyles` (makeStyles) for the admin list tables: from edge to edge, sticky header (`head`),
    `headSplit`, shaded `group` rows, `name`/`toggle`/`spacer` (chevron cell), `text` (one line, ellipsis),
    `muted`, `empty`, `actions` (gray until pointed at). Merge with the table's own column widths.
  - `HelperPanel.jsx`: frame of the user app's floating popups (AI chats, store search): bottom corner, header with the character, `actions`, close button; fills the part above an on-screen keyboard.
  - `shineStyles.js`: `useShineStyles().shine`, a shine that passes over a button from time to time to draw attention (Bar Code's on the home page, Shimi's in a store, the play button on the map).
  - `adminTheme.js`: the admin app's Fluent themes: `adminTheme` and `adminFrameTheme` (see Styling).
  - `userTheme.js`: the user app's Fluent theme and `DISPLAY_FONT`; `characters/`: its drawings (see Styling).
  - `DataLangSwitch.jsx` (`UserHeader.jsx`, the admin sidebar and `EditorHeader.jsx`): US / Israeli flags (SVG; Windows has no flag emojis), or EN / HE with
    `asText` (admin), that switch between the English and the
    Hebrew database. The user app's own texts change too, the admin app's stay in English.
  - `dataLang.js`: `dataLang` = `en` / `he`, from localStorage `super.dataLang` (not set yet: `he` in the user app, `en` in the admin app), read once per page load;
    A link can set it: `/?lang=en` (or `he`, also with `storeId`) stores it and is then removed from the address.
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
  - `renderApp.jsx` (mounts an app in `FluentProvider`; theme = 2nd argument, default `webLightTheme`), `index.css` (root layout: `.app-root`, `.app-body`),
    `visibleArea.js` (keeps `#root` over the visible part of the page: phone browser bars, on-screen keyboard; `html[data-keyboard]` while one is open). Don't use `100vh`.
- Leftovers, unused: `src/TestComponent.jsx`, `src/test.scss`, `src/colors.scss`, `src/assets/react.svg`,
  `modules/floorEditor/components/tenp.js`; mock wiring: `vite-plugin-mock` with an empty `mock/`, `MockApis.js`,
  `data/` (the backend seed was copied from `data/`). All can be removed.

## Texts (`src/i18n/`)
- No static text in the user app's components or stores: every text (also `aria-label`, tooltips, placeholders) is a key in
  `locales/en.json` and `locales/he.json`, grouped by module. Add each key to both. Components: `useTranslation()`; stores: `i18n.t()`
  in getters / actions, not at module load (`initI18n` runs later).
- `main.jsx` calls `initI18n(lang)` first: the user app with `dataLang`, the admin app with `en`. The admin's own texts are still plain
  English, but the parts it shares with the user app (header, disclaimer, the floor view: canvas tooltip, mini map, zoom, floor select) use keys.
- Hebrew wording by the gender of the chat's character: i18next context (`thinking_bar` = Bar Code, female; plain `thinking` = Shimi and English).
- Counts: i18next plurals (`_one` / `_other`; Hebrew also `_two` / `_many`). A data name inside a text: `<Trans>` with `Name.jsx`.
- Hebrew is right to left (`dir` on `<html>` and `FluentProvider`). Griffel mirrors `left` / `right` by itself (`/* @noflip */` stops it);
  directional icons (back arrow, tree chevron) are picked by `i18n.dir()`. The Konva canvas stays `ltr`.
- Messages of the server are English and shown as they are after "Could not load: ", except in the AI chat (`ChatStore.js` words them by status).

## Styling
The user app has its own look, a supermarket shelf: price-tag yellow header and hero, pickle green shelf edges and buttons, white shelf labels.
`shared/userTheme.js` = Fluent theme (green brand, Assistant font) and `DISPLAY_FONT` (Karantina: headlines, names, labels); both fonts are npm
packages (`@fontsource`), no request to Google. Drawing colours: `C` in `shared/characters/palette.js`. The characters are SVG components, one role each:
`BarCode` = the chat that finds a store, `Shimi` = the chat in a store, `Gabriel` = the search without AI (his button on the home page, floor plan drop-down).

The admin app is a sober back office, on purpose not like the user app: no characters, flags or display font. White sheets on cool grays, a
dark slate frame, one drafting blue for actions and selection (`shared/adminTheme.js`; the status colors are separate), IBM Plex Sans (Latin; its
Hebrew sibling for the Hebrew data; loaded in `apps/admin/main.jsx`), flat outlines instead of shadows. Take colors from `tokens`, not hex values.

Griffel doesn't keep the order of different media queries: write ranges that don't overlap.

Components use Fluent components and Griffel `makeStyles` with `tokens` (no Sass), except `MainPanel.scss`
and `FloorEditor.scss` in the floor editor. Don't add global `button`/element CSS to `shared/index.css`: it
would override Fluent styling.

## API client (`src/shared/api.js`)
Every URL starts with `API` = `/super-api`, or `/super-api/he` when `dataLang` is Hebrew: start new calls with `${API}` too.
GET helpers unwrap a `{ code, data, message }` envelope (code `0` = success) if present, else use the raw
JSON (what the backend returns). `sendJSON` (POST/PUT/PATCH) and `deleteJSON` throw with the server's
`message`. Calls: chains (list/create/update/delete), retail sectors, store finder searches (`searchRetailSectors`, `searchChains`, `searchCities`, `findStores`), AI chats (`askChat`, `askItemChat`), text to speech (`getSpeechMode`, `speak` = a stream of samples), stores (list/get with optional `floorId` + all its `floors`/create/update/delete), floor item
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
