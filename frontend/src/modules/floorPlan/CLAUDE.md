# Floor plan page (end user app)

`/?storeId=1000`: a published store's floor plan, read-only, with a tree drop-down to find a category, sub-category or
product; the partitions that have it are highlighted. Opened by the "Enter this store" button of a published store in the store finder.

- `FloorPlanStore.js` (`rootStore.floorPlan`): loads the plan, holds the drop-down's tree (`categories/CatalogTreeStore.js`)
  and says in words where the picked one is (`result`). A store that isn't `published` gives an error; this is checked
  only here: the public `GET /stores/:id` answers for every store (the admin's editor uses it too).
- The canvas is the floor editor's, imported from `floorEditor/viewer.js` (not `index.js`, which has the editor). Its state
  is `rootStore.floorEditor`, in this app a `FloorEditorStore` with `readOnly`: nothing can be edited or selected.
- 2D or 3D: `FlipViewButton.jsx`, shown in the header by `UserApp` (icon and "2D" / "3D", the full text is the tooltip; `store.view`, remembered in localStorage `super.floorView`; 3D at first). 3D = `modules/floorPlan3d`,
  loaded together with the store, but not for those who chose 2D; if it can't be shown (`FailBoundary.jsx`, `store.fail3d`) the page goes back to 2D with a message. Search and chat work the same in both.
- Highlight: `floorEditor.setFinding({ type, id, name, above })` → `floorEditor.found` = `{ spots, via }`
  (`floorEditor/model/locate.js`), drawn by `PlanItemShape` and `MiniMap`; the rest is faded. The view zooms to
  all of it; clearing the search shows the whole floor again. A category is found by anything
  in it. One that no partition holds is looked for in the categories above it (`via`, said in the result line).
- The user's yellow figure and the way from it to what was found: `modules/walk`. A label in the place of the result says it can be dragged, until it was moved once. The round play button walks along it in 3D, the cart button lets the user drive around.
- `HelperShelf.jsx`: in the header (`tools` of `UserHeader`, put there by `UserApp`; a second row on a narrow screen), a small version of the home page's shelf: Shimi's button opens / closes the AI chat (open at first; it has no
  floating button here), Grandpa Gabriel's is the drop-down. What was found is said in a label over the top of the plan (`Result` in `FloorPlanPage.jsx`).
- `CatalogDropdown.jsx`: the store type's tree, level by level or searched on the server; what isn't on the shown
  floor is hidden (`store.onFloor`). Only the shown floor is searched.
- AI chat (`chat/ItemChat.jsx`): its findings are highlighted with `store.show(finding)`, which first loads a floor that has it if the shown one
  doesn't. It searches all floors, and also finds items (`type: 'item'`, found by their `planItemId`), which the drop-down doesn't have.
