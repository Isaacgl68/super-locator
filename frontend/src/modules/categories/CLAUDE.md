# Categories module

Admin list of item categories and sub-categories. Public part (`index.js`): `CategoriesPage`, `CategoriesStore`.
Each retail sector (called **Store type** here, like the stores page's "Type") has its own category tree, even
where sectors have similar ones (the backend's `categories.sector_id`), so the page shows one type at a time.

## `CategoriesStore.js` (`rootStore.categories`)
All the page state (see `src/state/CLAUDE.md`): the selected store type `sectorId` (default `supermarket`,
`DEFAULT_SECTOR`; `setSectorId` loads that type), the `Loader` (`getCategories(sectorId)` flat + the shared retail
sectors; the data records which type it is of: `loadedSector`, `isCurrent`), `categories` (flat, for the dialogs),
`rows` (`buildTree`: the top-level categories), search/Show/sort/view, `shownRows`, the open dialog
(`editing` = `{ category, parentId }`, `deleting`) and `saveCategory` (a new one goes in `loadedSector`) /
`deleteCategory`. Kept while the admin is on other pages.

## `CategoriesPage.jsx`
- Store type dropdown next to the title (in `ListPage`'s `actions`, so it shows even when a type has no
  categories); not kept in the URL. The page is an `observer` reading `rootStore.categories` and calls
  `store.load()` on mount. The rows are the top-level categories.
  While the old type's data is still shown after a switch (`!isCurrent`), "Add category" is disabled.
- Two views of the same rows, picked with a segmented toggle (`shared/SegmentedToggle.jsx`, icon only) next to the
  store type; not kept in the URL. **Grouped table** (default, `CategoryTable.jsx`, given to `ListPage` as
  `renderList`): a shaded group row per top-level category with a chevron to collapse it, its sub-categories
  indented below (any depth, 28px per level); columns Category / Sub-categories (count) / actions; the header sticks
  while the page scrolls and has Expand all / Collapse all. Collapsed groups are table state (empty = all open),
  kept across reloads and filters (reset by switching to cards and back); styles shared via `shared/tableStyles.js`; while searching everything is open. **Cards**: one card per top-level category
  with its sub-categories as an indented list.
- Toolbar, all client-side: Search = contains, any case, over categories and sub-categories (`filterTree`:
  a match keeps everything below it, a sub-category match keeps its parents; the match is highlighted);
  Show = All / With / Without sub-categories (top level); "Clear filters"; Sort by = Name (default) or Most
  sub-categories. The count is of top-level categories (`ListPage` `countLabel`).
- Each category (group row, table row, card header or card list row): add sub-category, edit, delete
  (`CategoryActions.jsx`); search matches are highlighted by `Highlight.jsx`. After a save/delete the store
  loads again.

## `tree.js`
`buildTree` (flat → nodes with `children` + `total` = all descendants, counted before filtering), `filterTree`,
`subtreeIds` (a category and everything under it), `pathOf` ("Dairy › Milk"), `byName`.

## Dialogs (mounted only while open)
- `CategoryDialog.jsx`: add (`category = null`, optional `parentId` for "Add sub-category") or edit: Store type
  (read-only: a new category gets the selected type, the backend doesn't let it change), Name (required, trimmed,
  max 200), Parent category ("None (top level)" or any category of the type by full path, minus the category
  itself and its sub-categories, since the backend refuses a loop with 409). Same Save/error behaviour as `ChainDialog`.
- `DeleteCategoryDialog.jsx`: uses `shared/ConfirmDeleteDialog.jsx`; says its direct sub-categories become top
  level (the backend's ON DELETE SET NULL) and its items stay, without a category.
