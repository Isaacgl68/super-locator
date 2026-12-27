# Chains module

Admin list of retail chains (Shufersal, IKEA...). Public part (`index.js`): `ChainsPage`, `ChainsStore`.
In the UI a chain's retail sector is called its **Type**.

## `ChainsStore.js` (`rootStore.chains`)
All the page state (see `src/state/CLAUDE.md`): the chain list (`Loader`: `getChains` + the shared retail sectors),
`rows` (each chain + `sectorName`, "No type" when none), `sectors` (each + `chainCount`), filters/sort/view,
`shownRows`, the open dialog (`editing` / `deleting`) and `saveChain` / `deleteChain` (API, close the popup, reload).
Kept while the admin is on other pages, so filters, sort and view survive a visit elsewhere.

## `ChainsPage.jsx`
- An `observer` built on `shared/ListPage.jsx`, reading and changing `rootStore.chains`; it calls `store.load()`
  on mount (every visit reloads; the last list stays shown meanwhile).
- Toolbar, all client-side (25 chains, no server filtering): Name = contains, any case (`SearchBox`); Type =
  multi-select `Dropdown` (none = all; sectors with no chains disabled; shows counts); "Clear filters" button
  while a filter is set; Sort by = "Type, then name" (default, `DEFAULT_SORT`; no-type chains last) or "Name".
  Filter state is not kept in the URL.
- Two views, picked with `shared/SegmentedToggle.jsx` (icon only) next to "Add chain"; not kept in the URL.
  A plain **table** (default; `ChainTable.jsx`, `ListPage` `renderList`) or **cards** (`shared/cardStyles.js`). Table: Chain / Type / Stores
  (count, "None") / actions, in the toolbar's sort order, sticky header (shared look: `shared/tableStyles.js`).
- Each card / row: edit (pencil) and delete (trash) icon buttons (`ChainActions.jsx`); "Add chain" button next to the title (`actions`,
  so it shows even with no chains). After a save/delete the store loads again
  (store counts and type counts stay right).

## Dialogs (mounted only while open, so each open starts fresh)
- `ChainDialog.jsx`: add (`chain = null`) or edit. Name required (trimmed, max 200 like the backend), Type
  dropdown with "No type". Save is a submit button (Enter works), disabled while editing with no changes;
  the popup closes only once the server saved; errors show in the popup and keep the input.
- `DeleteChainDialog.jsx`: confirmation via `shared/ConfirmDeleteDialog.jsx` (`alert` modal, red Delete). Says what happens to the chain's stores
  (kept, without a chain). Errors show in the popup.

The backend allows duplicate chain names.
