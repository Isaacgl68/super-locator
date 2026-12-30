# The user's figure and the way (end user app)

A yellow figure on the store's floor plan stands for the user: at first near the entrance, dragged to where they are (as in Google Street View).
When something is found, a dotted line shows the way from it, around the furniture, to the nearest place of what was found. The same in 2D and 3D.

- `WalkStore.js` (`rootStore.walk`, user app only): `position` (per floor, kept until the store page is left), `lift` / `moveTo` / `drop` (dropped on
  furniture it goes to the nearest free floor), `way` (points in grid units; follows the figure while it is dragged). Nothing is sent to the server.
- `WalkButton.jsx`: hides / shows the figure and the way (`walk.shown`, localStorage `super.showFigure`), under the view buttons of both maps. Hidden, `position` and `way` are null.
- `fixed` (set by the mini game, `modules/game`): the figure is always shown and can't be dragged. `setGuide(goals)` (its hints): the way goes to these goals, though nothing was found; the cart stops and turns to it, and its dots are larger and also seen through the cart and the furniture.
- `walkMap.js` (pure math): the floor as squares of half a unit; `distancesTo(goals)` = how far every square is, once per search, so `wayFrom(point)` is
  quick. Steps near furniture and walls cost more: the way keeps to the middle of an aisle. A gap of less than about 75 cm (1.5 units, `BODY`) isn't a way. Floor that is cut off (behind a counter) is closed, so there is always a way.
- `places.js`: the start (inside the entrance gate, type 2029; without one the middle of the front), what one can walk through (gates, floor signs, banners;
  add such new types to `FLAT`) and where one stands for a found partition: its front, as worked out for the 3D furniture (`facing.js`).
- Drawn by `Walk2D.jsx` (a layer given to `FloorView` as a child) and `floorPlan3d/scene/Walker.jsx` + `walkShapes.js`. The figure has its size on the floor, but at least `SMALLEST_PX` (`look.js`); it can be grabbed from a little beside it and is larger while held.
- `RideButtons.jsx`: the round buttons on the map. When there is a way, play: `walk.play()` starts the walk with a cart through the walker's eyes, in 3D (from the 2D map
  it opens the 3D one, without remembering that as the user's choice). While walking there is a button back: `walk.backToMap()`, to the map (2D or 3D) the ride was started from; the figure then stands where the walk has started (it only shows the way, the user is still there).
  At the shelf (`trip.isDone`) it goes back by itself after `STAY_MS` (`endTrip`): to the map, with the zoom and position the user had, or to driving, where the user was when they pressed play; until then there is a button for the same walk again: `walk.replay()`.
  Always, the cart: `walk.startDrive()`, from the figure, or from where the walk along the dots has come to. The figure goes with the cart (`placeAtCart`), so the way always starts there, and back on the map it stands where the user has driven to.
  `walk.ride` = either of them.
  Also left by another floor and by the flip to 2D. Another search doesn't leave: one stays in the walker's eyes, driving, turned to the way from there. Play then walks from there.
  The dots are counted from the shelf (`dotsAlong`), so they stay in place on the floor while the cart comes nearer.
- `Drive.js` (math + what is pressed) = the user drives the cart (`walk.drive`): `toggle` = go / stop, `press(side)` / `release` = turn, `back` / `releaseBack` = backwards while pressed (out of a corner; needs room only for the walker). "Go" while something is ahead first turns the cart by itself to the nearest free direction, if needed after going back a little (`findOut`): users got stuck in corners. `setSlow` = slowly, near the mini game's products. It turns on the spot, steers along what is
  ahead, stops when it can't, and is pulled back when turned into something. After a turn it is also pushed sideways into the aisle (`intoAisle`): users found it hard to turn into narrow ones.
  After changing its numbers let an inexact "user" turn into aisles at random in Node (it needs only `walkMap.js` and mobx; the smallest store, 1014, is the hardest): about 9 of 10 turns should work.
- `Trip.js` (math) = one walk (`walk.trip`; null = the map): an evened path, speed, where the cart turns to, and where to stop to see the shelf. `trip.walked` is
  written by the 3D scene on every frame and not observable. After changing its numbers check that the cart doesn't go through shelf ends: at narrow turns it brushes some.
- What was found is brought into view together with the way (`floorEditor.alsoInView`, `withPoints` in 3D); moving the figure later doesn't move the map.
- Only in 3D the figure moves its arms and legs (`floorPlan3d/scene/figureMoves.js`); in 2D it is lifted while held.
