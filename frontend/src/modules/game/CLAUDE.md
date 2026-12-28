# Mini game (end user app)

`/?view=game`, opened by the button at the bottom of the home page (`GameTeaser.jsx`): a random published store, a popup that explains it, a shopping list of random products,
20 seconds to look at the store from above, then the user drives a cart through it, grabs the products and goes to a checkout. The clock runs from the moment the camera is down in the store.

- `GameStore.js` (`rootStore.game`): `phase` = `intro` → `look` → `shop` → `done`; `options` (`itemCount`, `lookSeconds`; meant to be chosen in the popup later), `goods` (the list), the clock, `inReach`, `grab()`, `isNearProduct` (then the cart goes slowly).
  The store's plan is in `rootStore.floorEditor` and the driving in `rootStore.walk` (`drive`), as on the floor plan page; there is no `floorPlan` here. While the page is open `walk.fixed` is
  true: the figure stands at the entrance and can't be moved.
- `shopping.js` (math): `chooseGoods` (each on another plan item; `places` = everywhere the product is, from `walk/places.js` `goalsOf`), `reachOf` (near enough, before the shelf and nothing between), `isAtCheckout`
  (types 2003, 2040). After changing its distances check on all floor plans that a cart (`Drive.fits`) can get near every product.
- `GamePage.jsx`: the page; `GameHud.jsx`: clock, number of products, the list (open while looking from above, then by its button), the grab button (also the key E).
- `GameDialog.jsx`: the popup before and after the game. Mounted in `UserApp` on every page and closed with `open`: a Fluent dialog that is removed while open leaves `#root` with `aria-hidden`.
- 3D: `GameView3D.jsx` (loaded on demand) = `FloorView3D` with `scene/GameGoods.jsx` in it: the products (`scene/goodsShapes.js`: packages with their name on them), the hand that puts them in the cart (`makeGrabbingHand` in `floorPlan3d/scene/cartShapes.js`; meanwhile `drive.busyHand` hides that hand on the handle, and nothing else can be grabbed), and the arrows over the
  checkouts when all is found. Shown only while the user is in the store, so from above one can't see where they are. They move all the time, so meanwhile the scene is drawn on every frame (not with reduced motion).
- Without 3D there is no game, only a message. Only the store's first floor is used.
