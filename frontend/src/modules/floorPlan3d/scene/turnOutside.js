import { Box3, MOUSE, Raycaster, TOUCH, Vector2, Vector3 } from 'three';

const WALLS = 5.6; // their height: a press on a wall is on the store too

// A round arrow with a white edge, so it shows on every background
const ARROW = 'M19 6v5h-5M18.5 11A7.5 7.5 0 1 0 19.5 15';
const TURN_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${ARROW}" stroke="white" stroke-width="5"/><path d="${ARROW}" stroke="#16291c" stroke-width="2.2"/></svg>`,
)}") 13 13, grab`;

/**
 * Dragging the store moves it; dragging the empty space around it turns it (mouse or one finger). The mouse cursor says which.
 * Call it before `controls.connect`: it has to choose before the controls see the press.
 * @returns {() => void} stops it
 */
export default function turnOutside(controls, camera, el, floor) {
  const store = new Box3(new Vector3(0, 0, 0), new Vector3(floor.width, WALLS, floor.height));
  const raycaster = new Raycaster();
  const point = new Vector2();
  const isOutside = (e) => {
    const r = el.getBoundingClientRect();
    point.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    raycaster.setFromCamera(point, camera);
    return !raycaster.ray.intersectsBox(store);
  };

  const onDown = (e) => {
    if (!e.isPrimary || !controls.enabled) return; // a second finger: zoom and turn, as always
    const outside = isOutside(e);
    controls.mouseButtons.LEFT = outside ? MOUSE.ROTATE : MOUSE.PAN;
    controls.touches.ONE = outside ? TOUCH.ROTATE : TOUCH.PAN;
    if (!outside) el.style.cursor = 'grabbing';
  };
  const onMove = (e) => {
    if (!controls.enabled) el.style.cursor = '';
    else if (e.pointerType === 'mouse' && !e.buttons) el.style.cursor = isOutside(e) ? TURN_CURSOR : 'grab';
  };
  const listeners = { pointerdown: onDown, pointermove: onMove, pointerup: (e) => onMove(e) };
  Object.entries(listeners).forEach(([type, fn]) => el.addEventListener(type, fn, { capture: true }));
  return () => Object.entries(listeners).forEach(([type, fn]) => el.removeEventListener(type, fn, { capture: true }));
}
