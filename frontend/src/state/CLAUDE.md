# App state (MobX)

One global MobX store with a sub-store per module. Use it for page and domain state (loaded data, filters,
sort, view, which dialog is open, navigation) instead of React `useState`.

## Shape
- `RootStore.js`: created once in `apps/admin/main.jsx` and given to React with `RootStoreContext.Provider`.
  - Shared stores: `metadata` (`MetadataStore.js`), `navigation` (`NavigationStore.js`).
  - Module stores, each in its own module folder and exported from its `index.js`: `chains` (`ChainsStore`),
    `stores` (`StoresStore`), `categories` (`CategoriesStore`), `floorEditor` (`FloorEditorStore`).
  - Every store gets the root in its constructor (`this.root`) and reaches the others through it
    (e.g. `this.root.metadata.loadRetailSectors()`, `this.root.floorEditor.isDirty`).
- `UserRootStore.js`: the end user app's root (`metadata`, `navigation` = `UserNavigationStore.js`: `?storeId=`, `?view=game`, `storeFinder`, `chat` and `itemChat` (`ChatStore`), `speech` (`SpeechStore`), `floorPlan`, `walk`, `game` (`GameStore`), `floorEditor` = read-only), created in `apps/user/main.jsx` and given with the same
  context; separate so the user bundle doesn't include the admin modules.
- `RootStoreContext.js`: `RootStoreContext` + `useRootStore()`. A component reads its store with
  `const { chains: store } = useRootStore()` (the floor editor has `useFloorEditorStore()`) and must be wrapped in
  `observer` (mobx-react). react-konva carries the context into the `Stage`.
- In dev, `window.rootStore` is the root (for the console and browser tests).

## Pieces
- `Loader.js`: observable `data` / `error` / `loading` for one fetch. `load()` again = latest call wins (an older
  one is aborted), old data stays shown meanwhile, never throws (failure → `error`); `reset()` drops the data. The list stores wrap one.
- `MetadataStore.js`: reference data loaded once per page load and shared: `retailSectors` (+ `sectorNames` map),
  `floorItemTypes` (by id). `loadRetailSectors()` / `loadFloorItemTypes()` return the same promise on later calls;
  they are not aborted with a page's signal (another page may wait on the same request).
- `NavigationStore.js`: the admin view from the URL (`?view=`, `?storeId=`; `pushState` + `popstate`, started by
  `start()` in `main.jsx`). `confirmLeave()` (false = keep the unsaved floor plan; also asked by the header's data language switch), `go(params)`, `goToSection(id)`, `openFloorEditor(storeId)`; leaving the floor editor
  with unsaved changes asks first.

## Conventions
- Module stores use `makeAutoObservable(this, { root: false, loader: false }, { autoBind: true })`: methods are
  bound, so pass them straight as handlers (`onClick={store.openAdd}`). Async writes are generator methods
  (`*saveChain`), which become MobX flows (promises; state changes after each `yield` are actions).
- Derived data are getters (computed), not methods with arguments.
- A list page store: `load()` (the page calls it in a `useEffect` on mount, so each visit refreshes), `rows`
  (null until loaded), `shownRows` (filters + sort), `error`, filter/sort/view fields with setters, `editing` /
  `deleting` + `open*`/`closeDialogs`, and save/delete actions that call the API, close the popup and reload.
- Module state outlives the page: going to another admin page and back keeps the list, filters, sort and view.
- Still local React state: a dialog's form draft and its saving/error flags, widget state such as a table's
  collapsed groups, the floor editor's panel tab and size drafts.
