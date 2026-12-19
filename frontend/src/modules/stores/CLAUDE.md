# Stores module

Admin list of stores, the admin app's entry point. Public part (`index.js`): `StoresPage`.
In the UI a store's retail sector is called its **Type**; a store with no type of its own takes its chain's.

## `StoresPage.jsx`
- Built on `shared/ListPage.jsx`. `load` fetches stores + chains + retail sectors and adds `chainName`
  ("No chain"), `sectorName` (of `effectiveSectorId`, "No type") and `address` (address1, address2, city) to each store.
- Toolbar, all client-side: Search = contains, any case, over name, address, city and store id; Chain, Type
  (effective) and City = multi-select `MultiFilter`s (none = all), options built from the loaded stores with
  counts, plus a "No chain/type/city" option (value `NONE`) when some store has none; "Clear filters" while a
  filter is set; Sort by = "Chain, then name" (default, `DEFAULT_SORT`), Name, "City, then name", "Type, then
  name", Store # (rows missing the sort key go last). Filter state is not kept in the URL.
- Each card: floor plan (map icon, opens the floor editor), edit, delete. "Add store" next to the title.
  After a save/delete it bumps `reloadKey` so `ListPage` loads again.

## Dialogs (mounted only while open)
- `StoreDialog.jsx`: add (`store = null`) or edit: Name (required), Chain (with "No chain"), Type (first option =
  inherit: "From chain (its type)" or "No type" without a chain; a hint shows when it overrides the chain's),
  Address 1, Address 2, City. Text is trimmed, empty = null; max 200 like the backend. Same Save/error behaviour
  as `ChainDialog`. The backend gives a new store an empty "Floor 1", so its floor plan opens.
- `DeleteStoreDialog.jsx`: uses `shared/ConfirmDeleteDialog.jsx`; says its floors and plans go too.
