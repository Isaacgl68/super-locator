# Floor editor module

Admin floor plan editor for one store. Paths are relative to this folder. Public parts (`index.js`):
`FloorEditor`, `FloorSelect`, `FloorEditorStore`, `useFloorEditorStore`.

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
  `store.revealItem` pans the canvas to it if it is off screen; selecting on the canvas switches to the Items tab and
  scrolls its row into view. Add a tab = one more `tabs` entry.
- `MainPanel` sizes a Konva `Stage` to the panel (`components/FloorCanvas.jsx`). 1 grid unit =
  `GRID_UNIT_SIZE` (50px, `model/constants.js`) in stage coordinates.
- Viewport lives in the store: `zoomLevel` (0.32–2 = a grid square is 16–100px on screen,
  `MIN_SQUARE_PX`/`MAX_SQUARE_PX` in `FloorEditorStore.js`; a big floor may not fit whole and is panned), `stagePos`,
  `viewSize`. `zoomTo(level, point)` zooms around a screen point (wheel, toolbar); dragging empty space pans;
  `fitFloor()` fits, and `autoFit` re-fits on resize until the user zooms/pans.
- Grid: always 1 square = 1 grid unit (items line up with it), drawn as two `Shape` paths: light lines every
  unit, darker every 10 units. Don't thin the grid out when zoomed out: users rely on squares = units.
- `components/MiniMap.jsx` (SVG, bottom-right of `MainPanel`): whole floor (no grid), items (at least
  `MIN_ITEM_PX` so they stay visible on big floors) and the visible area; click/drag calls `store.centerOn`.
  Shown only while part of the floor is off screen and `store.showMiniMap` (toolbar toggle) is on.
- Floor width/height are capped at `MAX_FLOOR_SIZE` (1000, same as the backend).

## Plan items
- `components/PlanItemShape.jsx`, one Konva `Group` each. In grid units: a `width` x `height` rect with
  unrotated top-left `x`, `y`, rotated `rotation` degrees around its center (group positioned at the center,
  offset = half size). The API uses the same model (degrees; x/y may be fractional);
  `model/geometry.js` `fromApiPlanItem` still converts a legacy boolean `rotation`.
- Drag/resize/rotate snap via `snapCenter` (bounding box on grid lines, kept inside the floor). One Konva
  `Transformer` is attached to `store.selectedItemId`. `type` ids refer to `store.floorItemTypes` (colors);
  `components/TypeSelect.jsx` picks a type in the Properties panel. `components/FloorTooltip.jsx` = delayed hover tooltip.

## Editing and saving
- Toolbar Add (`store.addPlanItem`) adds a 2x1 item of the first type at the view center with a temporary `new-N` id.
- Save (`store.saveFloor`) PUTs the floor + full plan item list to `/super-api/admin/floors/:id/plan` and
  reloads from the response. `store.loadFloorPlan` records the saved state; `store.isDirty` compares against it.
