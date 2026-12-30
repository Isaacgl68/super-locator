# 3D floor map (end user app)

The store page's default view of the floor: the flip button in the header (`modules/floorPlan/FlipViewButton.jsx`) makes `FloorPlanPage.jsx` show this or the 2D canvas.
React Three Fiber 8 (for React 18) + `three`; no drei, no model files: all furniture is built in code.

- **Not loaded for those who chose 2D:** the page imports `index.js` with `lazy()`; it brings three.js (own chunk, about 200 kB gzip). `ViewButtons3D.jsx` is
  imported directly by the page and must not import three.js.
- **State** is `rootStore.floorEditor` as in 2D (`planItems`, `floorItemTypes`, `floorData`, `found`, `hover`, `viewSize`); the camera is not in a store.
  `floorPlan.view` = `'2d'` / `'3d'` (localStorage `super.floorView`), `floorPlan.scene` = what the buttons call (`{ zoomBy, turnBy, front, stats }`,
  from `CameraRig`), `floorPlan.fail3d()` = back to 2D with a message.
- `FloorView3D.jsx`: canvas + `FloorTooltip` (the 2D one). The page's React contexts don't reach the scene: give it props.
  `children({ places, quality })` = more to draw in the scene (the mini game's products, `modules/game`).

## Scene (`scene/`)
- Units: 1 = a grid unit = half a meter. Plan x → x, plan y → z, `rotation.y = -degrees`, y = up. Camera azimuth 0 = from the front = the bottom of the plan.
- `Canvas3D.jsx`: `createRoot` instead of `<Canvas>` (which reuses its canvas in StrictMode and can kill its context). three.js classes used as
  elements must be in its `extend()`; keep `ColorManagement` there, else colors are converted twice.
- Draws only on demand: call `invalidate()` after changing something outside React's props. A still map draws no frames.
- `partBatch.js`: every furniture part is an instance; one `InstancedMesh` per shape + material. `highlight(spots)` turns what wasn't found pale.
- `view.js` (pure math) + `CameraRig.jsx`: fits the whole floor or what was found, animated moves, `MapControls` limits. `state.auto` = the user hasn't moved
  the camera, so it follows the canvas size and stays fitted when turned.
- `turnOutside.js`: dragging the store moves it, dragging the empty space around it turns it (also right-drag, shift + drag, two fingers, the buttons).
- `labels.js`: names and pins, one texture + one draw call, constant size on screen; picks the names that have room on every frame.
  While the user drives also without what is hidden from the walker (`sight.js`: one box per plan item) and none over the cart; the name of a long shelf then moves to the end that is seen.
- `highlight.js`: red frames, pins and the box the camera goes to. `Picker.jsx`: hover / tap, tested against one box per plan item.
- `Walker.jsx` + `walkShapes.js`: the user's figure and the dotted way (`modules/walk`). It listens on the canvas's parent, so a press on the figure doesn't reach the map controls and the picker.
  `figureMoves.js`: it waves, takes steps (a new way) and hangs from the pointer while held. Only for a moment each, as the map draws no frames while it is still; none with reduced motion.
- `FirstPerson.jsx`: the walk along the dots (`walk/Trip.js`): glides down to the walker's eyes, pushes the cart, looks at the shelf. Meanwhile `CameraRig` (`taken`) leaves the
  camera alone and its controls are off; then it flies back up, to the view the user had chosen by hand, if there was one and the way is still the same. `flight.js` = camera poses and the way between two; `cartShapes.js` = the cart and the hands. With reduced motion (often on, on
  iPhones) there is no flight and no bobbing, but one still walks: don't jump to the shelf. A new canvas in the middle of a walk goes on from `trip.walked`. On the walk the store is in full color, without names (when the user drives: with them) and without what shows through the furniture.
  The same when the user drives (`walk/Drive.js`, its `step` is called here on every frame); `DriveControls.jsx` = the buttons on the cart's handle (HTML over the canvas, placed by
  `handleOnScreen`) and the keys W / A / S / D and arrows, by `e.code`, so also with a Hebrew keyboard.
- `Floor.jsx`: tiles, walls (one-sided, so a wall never hides the store; open at the entrance / exit gates), soft patches under the furniture.
  `Lighting.jsx`: shadows are drawn once per plan, reflections on `high` only.
- `quality.js`: `high` / `low` picked from the device (touch, cores, memory, software rendering), lowered when frames are slow: pixels first, then the
  level. Force one for tests with localStorage `super.map3dQuality` = `high` / `low`.
- `useBrokenCanvas.js`: lost graphics context or failed shader → `FloorView3D` makes a new canvas, up to 3 times, then 2D.

## Furniture (`furniture/`)
- `index.js`: plan item type id → `[builder, options]`; unknown types get `block`. `height` is also where the name, pin and frame go.
- A builder gets a `Piece` (`kit.js`): x along the width, z = depth with the front at +, y up; `box` / `tube` / `ball` / `row` add parts, `part: span.id` = belongs
  to that partition (for the highlight). `accent` = the type's 2D color. `detailed` false = fewer parts. Random only from `p.random` / `p.goods(span)`, so a store always looks the same.
- Faces in one plane flicker (z-fighting). `Piece.box` moves a face out a little when it would lie in the plane of an earlier box's, so the later box is seen;
  goods (`part`) and other shapes aren't checked: keep them at least 0.01 apart. `fitDepth` (`scene/view.js`) keeps the camera's near / far close to the store for the same reason.
- `facing.js`: the plan doesn't say which way an item faces: the front is the side with more free floor; `twoSided` ones in the open get two fronts.

## Checking a change
Look at it: `/?storeId=1000` (medium), 1001 (largest), 1014 (smallest), 1008 (pharmacy). To see all types, put one of each in `rootStore.floorEditor.planItems` from the
console. `rootStore.floorPlan.scene.stats()` = draw calls and triangles; 1001 has about 39 calls and 490k triangles on `high`, 89k on `low`.
Several test browsers with GPU at the same time can lose their graphics contexts: use one for timing.
