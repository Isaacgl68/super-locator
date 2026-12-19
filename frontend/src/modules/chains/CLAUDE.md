# Chains module

Admin list of retail chains (Shufersal, IKEA...). Public part (`index.js`): `ChainsPage`.
In the UI a chain's retail sector is called its **Type**.

## `ChainsPage.jsx`
- Built on `shared/ListPage.jsx`. `load` fetches chains + retail sectors and adds `sectorName` to each chain
  ("No type" when none) and `chainCount` to each sector.
- Toolbar, all client-side (25 chains, no server filtering): Name = contains, any case (`SearchBox`); Type =
  multi-select `Dropdown` (none = all; sectors with no chains disabled; shows counts); "Clear filters" button
  while a filter is set; Sort by = "Type, then name" (default, `DEFAULT_SORT`; no-type chains last) or "Name".
  Filter state is not kept in the URL.
- Each card: edit (pencil) and delete (trash) icon buttons; "Add chain" button next to the title (`actions`,
  so it shows even with no chains). After a save/delete it bumps `reloadKey` so `ListPage` loads again
  (store counts and type counts stay right).

## Dialogs (mounted only while open, so each open starts fresh)
- `ChainDialog.jsx`: add (`chain = null`) or edit. Name required (trimmed, max 200 like the backend), Type
  dropdown with "No type". Save is a submit button (Enter works), disabled while editing with no changes;
  the popup closes only once the server saved; errors show in the popup and keep the input.
- `DeleteChainDialog.jsx`: confirmation via `shared/ConfirmDeleteDialog.jsx` (`alert` modal, red Delete). Says what happens to the chain's stores
  (kept, without a chain). Errors show in the popup.

The backend allows duplicate chain names.
