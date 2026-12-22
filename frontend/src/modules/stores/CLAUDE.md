# Stores module

Admin list of stores, the admin app's entry point. Public part (`index.js`): `StoresPage`, `StoresStore`.
In the UI a store's retail sector is called its **Type**; a store with no type of its own takes its chain's.

## `StoresStore.js` (`rootStore.stores`)
All the page state (see `src/state/CLAUDE.md`): stores + chains (`Loader`) with the shared retail sectors; `rows`
(each store + `chainName`, "Independent" for a store without a chain, `sectorName` of `effectiveSectorId` "No type", `address` = address1, address2,
city), `chains` (by name, for the dialog), the filter options with counts (`chainOptions`, `sectorOptions`,
`cityOptions`, `statusOptions`), filters/sort/view, `shownRows`, the open dialog and `saveStore` / `deleteStore` (API, close, reload).
Kept while the admin is on other pages (filters, sort and view survive opening a floor plan and coming back).

## `StoresPage.jsx`
- An `observer` built on `shared/ListPage.jsx`, reading and changing `rootStore.stores`; it calls `store.load()`
  on mount (every visit reloads; the last list stays shown meanwhile).
- Toolbar, all client-side: Search = contains, any case, over name, address, city and store id; Chain, Type
  (effective), City and Status (provision status; always all three, in workflow order) = multi-select `MultiFilter`s (none = all), options built from the loaded stores with
  counts, plus an "Independent" / "No type" / "No city" option (value `NONE`) when some store has none; "Clear filters" while a
  filter is set; Sort by = "Chain, then name" (default, `DEFAULT_SORT`), Name, "City, then name", "Type, then
  name", Store # (rows missing the sort key go last). Filter state is not kept in the URL.
- Two views, picked with `shared/SegmentedToggle.jsx` (icon only) next to "Add store"; not kept in the URL.
  **Cards** (default) or a **table grouped by chain** (`StoreTable.jsx`, `ListPage` `renderList`): a shaded
  group row per chain (name + store count, chevron to collapse; chains by name, the stores without a chain last, in an "Independent" group) with its stores
  below in the toolbar's sort order: Store / Store # / Type / Address / actions. Sticky header with Expand all /
  Collapse all; collapsed groups are table state (reset by switching views). Shared look: `shared/tableStyles.js`.
- Each card / row starts with a provision status dot (`ProvisionStatusDot.jsx`: red = not ready, amber = not
  published, green = published; tooltip = the status; `decorative` = no tooltip, hidden from screen readers, for
  use next to the status text). Statuses and labels: `provisionStatus.js`.
- Each card / row: floor plan (map icon, opens the floor editor via `rootStore.navigation.openFloorEditor`), edit, delete (`StoreActions.jsx`). "Add store" next to the title.
  After a save/delete the store loads again.

## Dialogs (mounted only while open)
- `StoreDialog.jsx`: add (`store = null`) or edit: Name (required), Status (provision status with its dot; a new
  store starts "Not ready"), Chain (with "No chain"), Type (first option =
  inherit: "From chain (its type)" or "No type" without a chain; a hint shows when it overrides the chain's),
  Address 1, Address 2, City. Text is trimmed, empty = null; max 200 like the backend. Same Save/error behaviour
  as `ChainDialog`. The backend gives a new store an empty "Floor 1", so its floor plan opens.
- `DeleteStoreDialog.jsx`: uses `shared/ConfirmDeleteDialog.jsx`; says its floors and plans go too.
