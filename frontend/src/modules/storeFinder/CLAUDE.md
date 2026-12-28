# Store finder (end user app)

`StoreSearchPanel.jsx`: Grandpa Gabriel's popup (`HelperPanel`, like the AI chat's; `isOpen`, `open`, `close`), the only place with the search fields: three selects (store type, chain, city), a text field (`text`: words of the store's name or address, doesn't narrow the selects) and a Find button; one or more filters. `search()` closes it when
stores are found; if none, or on an error, it stays open and says so.
`StoreFinder.jsx`: on the page under the hero: Shimi, and after a search the stores as shelf labels, with a "Change the search" button that opens the popup.
New results (also from the AI chat, or on coming back from a floor plan) scroll the section into view.
All filtering is on the server (`/metadata/retailSectors`, `/chains`, `/cities`, `/stores` with query params). Types and chains without stores are not offered (`withStores=true`).

- `StoreFinderStore.js` (`rootStore.storeFinder`): the filters, in order `sector` → `chain` → `city`: each narrows the
  options of the ones after it, and a change clears later selections that no longer fit. Those checks run one after
  the other in `queue`; `find()` waits for it, so clicking Find straight from a field uses the final values.
  It returns whether there are stores.
  `apply({ sector, chain, city, q })` sets them all and finds (used by the AI chat).
- `FilterStore.js`: one select: `selected`, the typed `text`, the options (`Loader`, 250 ms after the last key).
  `commitText()` on leaving the field: text that is exactly an option's name (any case) selects it, anything else clears the field.
- `FilterCombobox.jsx`: Fluent `Combobox` (`freeform`, so Fluent doesn't handle the text itself). Fluent also selects
  the highlighted option on Tab; that is ignored.

More than 25 stores found: a hint (`narrowHint`) suggests the selects that are still empty.

Stores of every provision status are shown; only `published` ones have the "Enter this store" button (`FloorPlanIcon.jsx`), which opens the floor plan page (`modules/floorPlan`); a click anywhere on their label does too.
