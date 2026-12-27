# The user's figure and the way (end user app)

A yellow figure on the store's floor plan stands for the user: at first near the entrance, dragged to where they are (as in Google Street View).
When something is found, a dotted line shows the way from it, around the furniture, to the nearest place of what was found. The same in 2D and 3D.

- `WalkStore.js` (`rootStore.walk`, user app only): `position` (per floor, kept until the store page is left), `lift` / `moveTo` / `drop` (dropped on
  furniture it goes to the nearest free floor), `way` (points in grid units; follows the figure while it is dragged). Nothing is sent to the server.
- `WalkButton.jsx`: hides / shows the figure and the way (`walk.shown`, localStorage `super.showFigure`), under the view buttons of both maps. Hidden, `position` and `way` are null.
- `walkMap.js` (pure math): the floor as squares of half a unit; `distancesTo(goals)` = how far every square is, once per search, so `wayFrom(point)` is
  quick. Steps near furniture and walls cost more: the way keeps to the middle of an aisle. A gap of less than about 75 cm (1.5 units, `BODY`) isn't a way. Floor that is cut off (behind a counter) is closed, so there is always a way.
- `places.js`: the start (inside the entrance gate, type 2029; without one the middle of the front), what one can walk through (gates, floor signs, banners;
  add such new types to `FLAT`) and where one stands for a found partition: its front, as worked out for the 3D furniture (`facing.js`).
- Drawn by `Walk2D.jsx` (a layer given to `FloorView` as a child) and `floorPlan3d/scene/Walker.jsx` + `walkShapes.js`. The figure has its size on the floor, but at least `SMALLEST_PX` (`look.js`); it can be grabbed from a little beside it and is larger while held.
- `PlayButton.jsx`: the round button on the map when there is a way: `walk.play()` starts the walk with a cart through the walker's eyes, in 3D (from the 2D map
  it opens the 3D one, without remembering that as the user's choice). While walking it is the way back: `walk.leave()`; the figure then stands where the walk started (the walk shows the way, the user is still there).
  Also left by another search, floor, flip to 2D or hiding the figure.
- `Trip.js` (pure math) = one walk (`walk.trip`; null = the map): an evened path, speed, where the cart turns to, and where to stop to see the shelf. `trip.walked` is
  written by the 3D scene on every frame and not observable. After changing its numbers check that the cart doesn't go through shelf ends: at narrow turns it brushes some.
- What was found is brought into view together with the way (`floorEditor.alsoInView`, `withPoints` in 3D); moving the figure later doesn't move the map.
- Only in 3D the figure moves its arms and legs (`floorPlan3d/scene/figureMoves.js`); in 2D it is lifted while held.
