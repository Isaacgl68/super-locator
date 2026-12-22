# Categories module

Admin list of item categories, sub-categories and products. Public part (`index.js`): `CategoriesPage`, `CategoriesStore`,
and the tree helpers + `Highlight` that the floor editor's picker shares.
Each retail sector (called **Store type** here, like the stores page's "Type") has its own category tree, even
where sectors have similar ones (the backend's `categories.sector_id`), so the page shows one type at a time.
The lists are expected to get large: **never load a whole type here**, everything is loaded level by level or searched
on the server. For the user, products (Nutella, Bamba...) are just one more level, under the sub-categories.

## `CategoriesStore.js` (`rootStore.categories`)
All the page state (see `src/state/CLAUDE.md`), kept while the admin is on other pages:
- `sectorId` (default `supermarket`), `loader` = the type's top level only (`rows`); the data records which type it is of:
  `loadedSector`, `isCurrent`.
- Open categories: `browseOpen` / `searchOpen` = category id → `Loader` of `{ children, products }`, fetched when it is
  opened (`openCategory`, `toggleCategory`) and dropped when closed; `open` = the one in use. A search has its own, emptied
  on each new text, so clearing the search gives back what was open.
- Search: `setQuery` fetches `results` 250 ms after the last key (`/categories/searchTree`: matches + the categories above
  them, max 200 of each; `truncated` shows a hint). `found` = the result to show; until the first answer the tree stays.
- `load()` refreshes the top level, all open categories and the search. A type switch closes everything.
- The open dialog (`editing`, `deleting`, `editingProduct`, `deletingProduct`) and save/delete actions; after a save the
  parent / category is opened and all reloaded. `knownCategories` = all loaded so far, for the paths in the dialogs.

## `tree.js`
`buildTree` (search result → nested nodes with `children` and `productHits`), `contentsOf(node, open)` (what to show under a
node: all of it when open, else only what the search found; `canToggle` = there is more), `countText`, `pathOf`, `byName`.

## `CategoriesPage.jsx`
- Store type dropdown next to the title (in `ListPage`'s `actions`, so it shows even when a type has no
  categories); not kept in the URL. While the old type's data is still shown after a switch, "Add category" is disabled.
- Two views of the same rows (`shared/SegmentedToggle.jsx`), both start closed: **grouped table** (default,
  `CategoryTable.jsx`: shaded top-level rows, contents indented 28px per level, columns Category / Contents (counts) /
  actions, "Collapse all" once something is open; no "Expand all", which would load everything) and **cards**
  (`CategoryCard.jsx`). Rows / cards are recursive observers that read the store; shared parts are in `CategoryContents.jsx`.
- Toolbar: Search (contains, any case, over categories, sub-categories and products; a match is bold + highlighted and
  shown under the categories above it; what is in it can be opened); Show = All / With / Without sub-categories (top
  level); Sort by = Name (default) or Most sub-categories (direct ones).
- Actions (`CategoryActions.jsx`): add (+), edit, delete. The levels are fixed, category › sub-category › product:
  + adds a sub-category in a top-level category and a product in a sub-category.

## Dialogs (mounted only while open)
- `CategoryDialog.jsx`: add (`category = null`, optional `parentId`) or edit: Store type (read-only: the backend doesn't let
  it change), Name (required, trimmed, max 200), Parent category (a dropdown of the top-level ones; disabled for a
  category with sub-categories, no "None" for one with products). The backend refuses the same with 409.
- `ProductDialog.jsx`: name and sub-category (top-level ones can't be picked; the backend refuses them).
- `CategoryPicker.jsx`: the combobox it uses: type to search on the server (max 50 hits, "Parent › Name").
- `DeleteCategoryDialog.jsx` / `DeleteProductDialog.jsx`: use `shared/ConfirmDeleteDialog.jsx`. Deleting a category makes its
  direct sub-categories top level (ON DELETE SET NULL); its products and items stay, without a category (such products
  aren't reachable in the UI).
