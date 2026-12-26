# Floor editor module

Admin floor plan editor for one store. Paths are relative to this folder. Public parts (`index.js`):
`FloorEditor`, `FloorSelect`, `FloorEditorStore`, `useFloorEditorStore`. `viewer.js` exports what the end user app shows
read-only (`modules/floorPlan`): the canvas, `ViewButtons` (mini map / zoom, also in the Toolbar), `locate`, and for the 3D map (`modules/floorPlan3d`) `FloorTooltip` and geometry helpers. There the store has
`readOnly` (so `editable` is false), and `finding` / `found` highlight what the user looks for (`model/locate.js`).

## State
- State is `FloorEditorStore` (`model/FloorEditorStore.js`), the root's `rootStore.floorEditor` sub-store (see
  `src/state/CLAUDE.md`). Components get it with `useFloorEditorStore()` (`model/index.js`) and are `observer`s.
- `FloorEditor.jsx` (prop `storeId`) calls `store.open(storeId)`: `loadStoreFloor(storeId)` plus the floor item types
  (loaded once into `rootStore.metadata`; `store.floorItemTypes` reads them there). `loadStoreFloor(storeId, floorId?)` fetches the store, keeps all its
  floors in `store.floors` and shows one (default: the first) via `loadFloorPlan`.
- Floors: a store has 1..n floors (DB + API), but the demo creates only the default "Floor 1" and the UI has no
  add-floor. `components/FloorSelect.jsx` lists `store.floorOptions` (the shown floor with its edited name);
  `AdminApp` puts it in the `AppHeader` while the floor editor is open. Picking another floor asks first if dirty.

## Layout and viewport
- Three panels in `layout/` (Toolbar, Main, Properties) below the app's `AppHeader`; `FloorEditor.scss` lays them out.
- `PropertiesPanel` is a `shared/TabbedPanel` ("Floor Details"): a Floor tab (name, size) and an Items tab split
  in two halves: `components/PlanItemList.jsx` on top (all plan items; search, type filter, sort by
  name/type/position; filter state kept in `PropertiesPanel` so it survives tab switches) and the selected item's
  fields below (empty state when nothing is selected). Selection is shared: picking a row selects the item and
  `store.revealItems` pans the canvas to it if it is off screen; selecting on the canvas switches to the Items tab and
  scrolls its row into view (unless the Partitions tab is open: it stays). A Partitions tab
  (`components/PartitionList.jsx`) edits the selected item's partitions, one card each (bordered, shadow lifts on hover; order = round badge; drop position = a line in the gap; 3 columns: drag handle | fields | delete, the side buttons centered in the card's height): drag handle (HTML5 drag and
  drop, the card is draggable only while the handle is pressed; Up/Down keys on the handle), name, relative width
  (integer 1–12, tooltip = its % of the item), delete (disabled for the last one), and below them what it holds
  (`components/PartitionContents.jsx`: removable tags + "Choose...", which opens `PartitionContentsDialog.jsx`); add at the end.
  Add a tab = one more `tabs` entry.
- `MainPanel` sizes a Konva `Stage` to the panel (`components/FloorCanvas.jsx`). 1 grid unit =
  `GRID_UNIT_SIZE` (50px, `model/constants.js`) in stage coordinates.
- Viewport lives in the store: `zoomLevel` (0.32–2 = a grid square is 16–100px on screen,
  `MIN_SQUARE_PX`/`MAX_SQUARE_PX` in `FloorEditorStore.js`; a big floor may not fit whole and is panned; with `readOnly` `minZoom` goes down to what fits the whole floor), `stagePos`,
  `viewSize`. `zoomTo(level, point)` zooms around a screen point (wheel, toolbar); two fingers zoom and pan (`components/usePinchZoom.js`
  → `store.pinch`; Konva doesn't get those touches); dragging empty space pans;
  `fitFloor()` fits the whole floor, and `autoFit` re-fits on resize until the user zooms/pans. `setFinding` (end user app) zooms to the
  rectangle around all that was found and the way to it (`alsoInView`, set by `modules/walk`) (`zoomToItems`, not closer than `FOUND_ZOOM`); `fitsFound` = autoFit is for that, not the whole floor.
- Grid: always 1 square = 1 grid unit (items line up with it), drawn as two `Shape` paths: light lines every
  unit, darker every 10 units. Don't thin the grid out when zoomed out: users rely on squares = units.
  With `readOnly` (end user app) only the darker lines are drawn.
- `components/MiniMap.jsx` (SVG, bottom-left of `MainPanel`): whole floor (no grid), items (at least
  `MIN_ITEM_PX` so they stay visible on big floors) and the visible area, half size on a phone; click/drag calls `store.centerOn`.
  Shown only while part of the floor is off screen and `store.showMiniMap` (toolbar toggle) is on.
- Floor width/height are capped at `MAX_FLOOR_SIZE` (1000, same as the backend).

## Plan items
- `components/PlanItemShape.jsx`, one Konva `Group` each. In grid units: a `width` x `height` rect with
  unrotated top-left `x`, `y`, rotated `rotation` degrees around its center (group positioned at the center,
  offset = half size). The API uses the same model (degrees; x/y may be fractional);
  `model/geometry.js` `fromApiPlanItem` still converts a legacy boolean `rotation`.
- Drag/resize/rotate snap via `snapCenter` (bounding box on grid lines, kept inside the floor). One Konva
  `Transformer` is attached to `store.selectedItemId`. `type` ids refer to `store.floorItemTypes` (colors);
  `components/TypeSelect.jsx` picks a type in the Properties panel. `components/FloorTooltip.jsx` = delayed hover tooltip
  (lists the partitions when there are several); with `readOnly` a tap or click shows it at once (touch screens have no hover), and a tap
  beside the items, pan or zoom hides it.
- Partitions (`item.partitions`, `[{ id, name, order, width, categoryIds, productIds }]`): side by side along the item's width, left to right
  in the unrotated item; `width` is relative (share = width / sum). `geometry.partitionSpans` gives the part of
  each; `PlanItemShape` draws the splits as dashed lines. Store actions `addPartition`, `updatePartition`,
  `removePartition` (keeps the last one), `movePartition` (by ±1) and `reorderPartition` (to an index); they renumber
  `order`. New ones get `new-N` ids too.
- What a partition holds: categories, sub-categories and products, each picked on its own (a sub-category and some of its
  products can both be picked). `store.catalog` (Maps by id) has the names of those in the plan and the categories above
  them, from the store response; the sector's whole tree is never loaded here.
- `PartitionContentsDialog.jsx` picks them in two lists: left the tree of the store's sector (`store.sectorId` = its
  `effectiveSectorId`; none = can't pick), loaded level by level or searched on the server like the categories page (shares
  its `CatalogTreeStore`, `contentsOf`); right the picked ones as a tree (italic = not picked itself, its ×
  removes all in it). + / × or a double-click moves a row. State: `model/CatalogPickerStore.js`, one per opening; Apply →
  `store.setPartitionContents` (stored by Save, like all edits), Cancel drops it.

## Editing and saving
- Toolbar Add (`store.addPlanItem`) adds a 2x1 item of the first type at the view center with a temporary `new-N` id
  and one partition ("Partition 1").
- Save (`store.saveFloor`) PUTs the floor + full plan item list (each with its partitions; `new-` ids left out) to `/super-api/admin/floors/:id/plan` and
  reloads from the response. `store.loadFloorPlan` records the saved state; `store.isDirty` compares against it.
