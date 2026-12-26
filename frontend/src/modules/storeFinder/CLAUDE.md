# Store finder (end user app)

Three selects (store type, chain, city), a text field (`text`: words of the store's name or address, doesn't narrow the selects) and a Find button; one or more filters, the stores found are shown as shelf labels.
New results (also from the AI chat, or on coming back from a floor plan) scroll the section into view; on a phone, where the filters fill the screen, the stores.
All filtering is on the server (`/metadata/retailSectors`, `/chains`, `/cities`, `/stores` with query params). Types and chains without stores are not offered (`withStores=true`).

- `StoreFinderStore.js` (`rootStore.storeFinder`): the filters, in order `sector` → `chain` → `city`: each narrows the
  options of the ones after it, and a change clears later selections that no longer fit. Those checks run one after
  the other in `queue`; `find()` waits for it, so clicking Find straight from a field uses the final values.
  `apply({ sector, chain, city, q })` sets them all and finds (used by the AI chat).
- `FilterStore.js`: one select: `selected`, the typed `text`, the options (`Loader`, 250 ms after the last key).
  `commitText()` on leaving the field: text that is exactly an option's name (any case) selects it, anything else clears the field.
- `FilterCombobox.jsx`: Fluent `Combobox` (`freeform`, so Fluent doesn't handle the text itself). Fluent also selects
  the highlighted option on Tab; that is ignored.

More than 25 stores found: a hint (`narrowHint`) suggests the selects that are still empty.

Stores of every provision status are shown; only `published` ones have the "Enter this store" button (`FloorPlanIcon.jsx`), which opens the floor plan page (`modules/floorPlan`).
